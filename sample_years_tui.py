#!/usr/bin/env python3
"""Browse the sample-year comparison (tests/test_sample_years.py) without flooding the terminal.

    ./sample_years_tui.py        or        ./ordotools.sh samples

The checks run in a child process, so saving a file under ordotools/ or data/ (or the checker
itself) reruns them against the code on disk, failing years first; a changed YAML file
rebuilds the database first. Every run is compared with the previous one (remembered between
sessions in .sample_years_last.json), so fixes and regressions show as soon as a year is
re-checked.

Years view:    ↑/↓ j/k year · n/p next/prev failing · space/b scroll · f failing only
Patterns view: ↑/↓ j/k pattern · ←/→ h/l occurrence · space/b scroll · enter open occurrence
Anywhere:      r years/patterns · R rerun everything · q quit
"""
import curses
import json
import os
import re
import signal
import subprocess
import sys
import time
import traceback
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SAMPLE_DIR = ROOT / "tests" / "sample_years"
STATE_FILE = ROOT / ".sample_years_last.json"
CHECKER = ROOT / "tests" / "test_sample_years.py"
# Not the .sqlite3 file: merely building a calendar touches it. YAML edits rebuild it.
WATCH = {ROOT / "ordotools": {".py"}, ROOT / "data": {".yaml", ".yml"}}
POLL = 0.5  # seconds between looks at the files; a rerun starts one quiet poll after the last save
LIST_W = 24


# ------------------------------------------------------------------ worker (child process)

def worker(years, rebuild):
    """Check the given years, printing one JSON line each. Runs in a fresh interpreter, so it
    always sees the code on disk as it is now."""
    out = os.fdopen(os.dup(1), "w")
    os.dup2(2, 1)  # whatever ordotools prints goes to stderr (discarded), not into our protocol

    def emit(**kw):
        out.write(json.dumps(kw) + "\n")
        out.flush()

    try:
        if rebuild:
            import build_database
            build_database.build_from_yaml(str(ROOT / "data"))
        from tests.test_sample_years import YEAR_TIMEOUT, _timeout, compare_year, load_sample
    except BaseException:
        emit(fatal=traceback.format_exc())
        return
    signal.signal(signal.SIGALRM, _timeout)
    for year in years:
        path = SAMPLE_DIR / f"{year}.txt"
        signal.alarm(YEAR_TIMEOUT)
        try:
            rows, error = compare_year(path), None
        except Exception:
            rows, error = [], traceback.format_exc()
            try:  # module-level state; a crashed or timed-out build leaves leftovers
                from ordotools.tools.rank import transferred_feasts
                transferred_feasts.clear()
            except Exception:
                pass
        finally:
            signal.alarm(0)
        emit(year=year, days=len(load_sample(path)), rows=rows, error=error)


class Runner:
    """The child process for one run. read() never blocks."""

    def __init__(self):
        self.proc, self.buf, self.eof = None, b"", True

    def start(self, years, rebuild):
        self.stop()
        cmd = [sys.executable, str(Path(__file__).resolve()), "--worker"]
        self.proc = subprocess.Popen(cmd + (["--rebuild"] if rebuild else []) + years, cwd=ROOT,
                                     stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        os.set_blocking(self.proc.stdout.fileno(), False)
        self.buf, self.eof = b"", False

    def stop(self):
        if self.proc:
            if self.proc.poll() is None:
                self.proc.kill()
            self.proc.wait()
            self.proc.stdout.close()
        self.proc = None

    def read(self):
        """Messages that have arrived since the last call."""
        while self.proc and not self.eof:
            try:
                chunk = os.read(self.proc.stdout.fileno(), 1 << 16)
            except BlockingIOError:
                break
            self.eof = not chunk
            self.buf += chunk
        *lines, self.buf = self.buf.split(b"\n")
        return [json.loads(line) for line in lines if line.strip()]


def snapshot():
    """mtime of every watched file."""
    found = {}
    if CHECKER.exists():
        found[str(CHECKER)] = CHECKER.stat().st_mtime_ns
    for top, exts in WATCH.items():
        for dirpath, dirs, files in os.walk(top):
            dirs[:] = [d for d in dirs if d != "__pycache__" and not d.startswith(".")]
            for f in files:
                if not f.startswith(".") and os.path.splitext(f)[1] in exts:
                    path = os.path.join(dirpath, f)
                    try:
                        found[path] = os.stat(path).st_mtime_ns
                    except OSError:
                        pass
    return found


# ------------------------------------------------------------------ comparing runs

def describe(date, ours, expected):
    if ours is None:
        return [f"{date}  missing from ordotools  (expected: {expected})"]
    if expected is None:
        return [f"{date}  not in sample  (ordotools: {ours})"]
    return [f"{date}  ordotools: {ours!r}", f"         expected:  {expected!r}"]


def by_date(result):
    return {d: (o, e) for d, o, e in result["rows"]}


MONTHS = "Januarii Februarii Martii Aprilis Maii Junii Julii Augusti Septembris Octobris Novembris Decembris"
NUMERAL = re.compile(r"\b(?:[IVXL]+|(?i:prima|secunda|tertia|quarta|quinta|sexta|septima))\b\.?")
WEEK_OF_MONTH = re.compile(rf"\s+#\s*(?:{MONTHS.replace(' ', '|')})$")  # the samples' "III. Novembris"


def shape(name):
    """A name with its numbers blanked out, so the same mistake in different weeks groups together."""
    if name is None:
        return "(nothing)"
    return WEEK_OF_MONTH.sub("", re.sub(r"\s+", " ", NUMERAL.sub("#", name)).strip())


def group_patterns(results, only=None):
    groups = defaultdict(list)
    for year, r in results.items():
        if only is None or year in only:
            for d, o, e in r["rows"]:
                groups[(shape(o), shape(e))].append((year, d, o, e))
    return groups


# ------------------------------------------------------------------ drawing

def put(scr, y, x, text, attr=0):
    """addstr clipped to the screen; curses raises when writing past the edge."""
    h, w = scr.getmaxyx()
    if 0 <= y < h and x < w:
        try:
            scr.addnstr(y, x, text, w - x - 1, attr)
        except curses.error:
            pass


def main(scr):
    curses.curs_set(0)
    curses.use_default_colors()
    for i, color in enumerate((curses.COLOR_GREEN, curses.COLOR_YELLOW, curses.COLOR_RED), 1):
        curses.init_pair(i, color, -1)
    ok, warn, bad = (curses.color_pair(i) for i in (1, 2, 3))
    style = {"ok": ok, "fail": warn, "crash": bad | curses.A_BOLD, "pending": curses.A_DIM}
    scr.timeout(100)

    years = [p.stem for p in sorted(SAMPLE_DIR.glob("*.txt"))]
    try:
        prev = json.loads(STATE_FILE.read_text())  # baseline: the previous run's result per year
    except (OSError, ValueError):
        prev = {}
    results = {}  # year -> {"days": n, "rows": [[mm-dd, ours, expected]], "error": traceback}
    runner = Runner()
    run = dict(n=0, pending=[], started=0.0, took=None, why="", fatal=None)
    watched, dirty, next_poll = snapshot(), None, time.time() + POLL
    sel, scroll, fails_only, mode = years[0], 0, False, "years"
    psel, pocc = 0, 0  # patterns view: selected pattern, highlighted occurrence
    focus = None  # (year, mm-dd) opened from the patterns view, highlighted in the year view

    def save():
        try:
            STATE_FILE.write_text(json.dumps({**prev, **results}))
        except OSError:
            pass

    def status(year):
        if year not in results:
            return "pending"
        r = results[year]
        return "crash" if r["error"] else "fail" if r["rows"] else "ok"

    def failing(year):
        r = results.get(year) or prev.get(year)
        return bool(r and (r["error"] or r["rows"]))

    def start_run(why, rebuild=False):
        nonlocal prev
        if results:
            prev = {**prev, **results}
        order = sorted(years, key=lambda y: (not failing(y), y))  # failing years first
        run.update(n=run["n"] + 1, pending=order, started=time.time(), took=None, why=why, fatal=None)
        runner.start(order, rebuild)

    def diff(year):
        """(fixed, broken, changed) dates against the previous run, or None without a baseline."""
        cur, old = results.get(year), prev.get(year)
        if not cur or not old or cur["error"] or old["error"]:
            return None
        a, b = by_date(old), by_date(cur)
        return ([d for d in a if d not in b], [d for d in b if d not in a],
                [d for d in b if d in a and a[d] != b[d]])

    def detail_lines(year):
        lines = []
        if run["fatal"]:
            lines += [("checker failed to start; showing the last results it produced", bad | curses.A_BOLD)]
            lines += [(l, bad) for l in run["fatal"].splitlines()] + [("", 0)]
        if year not in results:
            return lines + [("waiting…", curses.A_DIM)]
        r = results[year]
        if r["error"]:
            return lines + [(f"{year}: CRASHED", bad | curses.A_BOLD), ("", 0)] + [(l, bad) for l in r["error"].splitlines()]
        rows, d = r["rows"], diff(year)
        fixed, broken, changed = d or ([], [], [])
        old = by_date(prev[year]) if d else {}
        if rows:
            lines.append((f"{year}: {len(rows)} of {r['days']} days differ", warn | curses.A_BOLD))
        else:
            lines.append((f"{year}: all {r['days']} days match", ok | curses.A_BOLD))
        if fixed:
            lines += [("", 0), (f"fixed since the previous run ({len(fixed)}):", ok | curses.A_BOLD)]
            lines += [("    " + describe(f, *old[f])[0], ok) for f in fixed]
        if rows:
            lines.append(("", 0))
        for date, ours, expected in rows:
            mark, attr = ("NEW ", bad) if date in broken else ("CHG ", warn) if date in changed else ("    ", 0)
            first, *rest = describe(date, ours, expected)
            lines.append((mark + first, attr))
            lines += [("    " + l, curses.A_DIM) for l in rest]
            if date in changed:
                lines.append((f"             was:  {old[date][0]!r}", curses.A_DIM))
        return lines

    while True:
        # -------- collect results, watch files
        for msg in runner.read():
            if "fatal" in msg:
                run["fatal"] = msg["fatal"]
            else:
                results[msg["year"]] = {k: msg[k] for k in ("days", "rows", "error")}
                if msg["year"] in run["pending"]:
                    run["pending"].remove(msg["year"])
        if runner.proc and runner.eof:
            code = runner.proc.wait()
            runner.stop()
            if run["pending"] and not run["fatal"]:
                run["fatal"] = f"checker process exited (code {code}) with {len(run['pending'])} years left"
            run["took"] = time.time() - run["started"]
            if not run["pending"]:
                save()
        now = time.time()
        if run["n"] == 0:
            start_run("start")
        elif now >= next_poll:
            next_poll = now + POLL
            snap = snapshot()
            if snap != watched:
                changed = [p for p in snap.keys() | watched.keys() if snap.get(p) != watched.get(p)]
                dirty = (dirty or set()) | set(changed)
                watched = snap
            elif dirty:
                names = sorted(os.path.relpath(p, ROOT) for p in dirty)
                start_run(names[0] + (f" +{len(names) - 1}" if len(names) > 1 else "") + " changed",
                          rebuild=any(p.endswith((".yaml", ".yml")) for p in dirty))
                dirty = None

        # -------- header
        h, w = scr.getmaxyx()
        scr.erase()
        done = [y for y in years if y in results]
        counts = {s: sum(status(y) == s for y in done) for s in ("ok", "fail", "crash")}
        total_days = sum(results[y]["days"] for y in done)
        bad_days = sum(len(results[y]["rows"]) for y in done)

        head = f" ordotools sample years   {len(done)}/{len(years)} checked   "
        put(scr, 0, 0, head, curses.A_BOLD)
        x = len(head)
        for label, key in (("clean", "ok"), ("mismatched", "fail"), ("crashed", "crash")):
            text = f"{counts[key]} {label}   "
            put(scr, 0, x, text, style[key])
            x += len(text)
        # Bars are reversed spaces and lines are ACS, never runs of █ or ─: old ncurses (macOS
        # system lib) corrupts multibyte chars when it compresses runs with REP (e.g. in Ghostty).
        for i, y in enumerate(years):
            if y == sel and mode == "years":
                put(scr, 1, 1 + i, " ", curses.A_REVERSE)  # plain white cell marks the selection
            elif y in results:
                put(scr, 1, 1 + i, " ", style[status(y)] | curses.A_REVERSE)
            else:
                put(scr, 1, 1 + i, ".", curses.A_DIM)
        if total_days:
            label = f" {total_days - bad_days}/{total_days} days match ({100 * (1 - bad_days / total_days):.1f}%)"
            bar_w = max(10, w - len(label) - 3)
            good = round(bar_w * (1 - bad_days / total_days))
            put(scr, 2, 1, " " * good, ok | curses.A_REVERSE)
            put(scr, 2, 1 + good, " " * (bar_w - good), bad | curses.A_REVERSE)
            put(scr, 2, 2 + bar_w, label)

        # run status, then fixed/broken totals against the previous run
        if run["fatal"]:
            text, attr = f" run {run['n']}: CHECKER FAILED ({run['why']})", bad | curses.A_BOLD
        elif run["took"] is None:
            text, attr = f" run {run['n']}: checking {len(years) - len(run['pending'])}/{len(years)}  ({run['why']})", curses.A_BOLD
        else:
            ago = int(now - run["started"] - run["took"])
            text, attr = (f" run {run['n']}: {run['why']}, took {run['took']:.1f}s, {ago}s ago · watching for changes",
                          curses.A_DIM)
        put(scr, 3, 0, text, attr)
        diffs = [d for d in map(diff, done) if d]
        if diffs:
            x = len(text) + 3
            for n, label, attr in ((sum(len(d[0]) for d in diffs), "fixed", ok), (sum(len(d[1]) for d in diffs), "broken", bad),
                                   (sum(len(d[2]) for d in diffs), "changed", warn)):
                t = f"{n} {label}  "
                put(scr, 3, x, t, attr | (curses.A_BOLD if n else curses.A_DIM))
                x += len(t)
            put(scr, 3, x, "vs previous run", curses.A_DIM)
        scr.hline(4, 0, curses.ACS_HLINE | curses.A_DIM, w)
        body_top, body_h = 5, max(1, h - 6)

        if mode == "years":
            # -------- left: year list; right: details for the selected year
            vis = [y for y in years if not fails_only or status(y) in ("fail", "crash", "pending")]
            if sel not in vis and vis:
                sel = vis[0]
            idx = vis.index(sel) if sel in vis else 0
            top = min(max(0, idx - body_h // 2), max(0, len(vis) - body_h))
            for row, y in enumerate(vis[top:top + body_h]):
                n = len(results[y]["rows"]) if status(y) == "fail" else ""
                tag = {"ok": "ok", "crash": "CRASH", "pending": "…"}.get(status(y), n)
                stale = y in run["pending"] and y in results
                attr = style[status(y)] | (curses.A_REVERSE if y == sel else 0) | (curses.A_DIM if stale else 0)
                put(scr, body_top + row, 0, f" {y}  {tag!s:>6} ".ljust(LIST_W - 1), attr)
                d = diff(y)
                if d and (d[0] or d[1]):
                    t, a = (f"+{len(d[1])}", bad) if d[1] else (f"-{len(d[0])}", ok)
                    put(scr, body_top + row, 16, t, a | curses.A_BOLD | (curses.A_REVERSE if y == sel else 0))
            if not vis:
                put(scr, body_top, 1, "no failing years", ok)
            scr.vline(body_top, LIST_W - 1, curses.ACS_VLINE | curses.A_DIM, body_h)
            lines = detail_lines(sel)
            scroll = min(scroll, max(0, len(lines) - body_h))
            for row, (text, attr) in enumerate(lines[scroll:scroll + body_h]):
                if focus and focus[0] == sel and text[4:].startswith(focus[1]):
                    attr |= curses.A_REVERSE
                put(scr, body_top + row, LIST_W + 1, text, attr)
            keys = " q quit  r patterns  R rerun  ↑↓/jk year  n/p next/prev failing  space/b scroll  f failing only"
        else:
            # -------- top: mistakes ranked by how many days they cost; bottom: where they happen
            groups = group_patterns(results)
            old_groups = group_patterns(prev, only=results.keys())
            ranked = sorted(groups.items(), key=lambda kv: (-len(kv[1]), kv[0]))
            psel = min(psel, max(0, len(ranked) - 1))
            list_h = max(3, min(len(ranked) + 1, body_h // 2))
            put(scr, body_top, 0, f" days    Δ  ordotools  |  sample        ({len(ranked)} patterns, {bad_days} days)",
                curses.A_DIM)
            top = min(max(0, psel - (list_h - 1) // 2), max(0, len(ranked) - (list_h - 1)))
            for row, ((ours, theirs), occ) in enumerate(ranked[top:top + list_h - 1]):
                i, y = top + row, body_top + 1 + row
                rev = curses.A_REVERSE if i == psel else 0
                put(scr, y, 0, f" {len(occ):>4}       {ours}  |  {theirs}".ljust(w), rev)
                delta = len(occ) - len(old_groups.get((ours, theirs), occ))
                if delta:
                    put(scr, y, 6, f"{delta:+5d}", (bad if delta > 0 else ok) | curses.A_BOLD | rev)
            if not ranked:
                put(scr, body_top + 1, 1, "no mismatches", ok | curses.A_BOLD)
            # fixed patterns: in the previous run, gone now
            gone = [k for k in old_groups if k not in groups]
            occ_top = body_top + list_h + 1
            scr.hline(occ_top - 1, 0, curses.ACS_HLINE | curses.A_DIM, w)
            occ_h = max(1, h - 1 - occ_top)
            if ranked:
                (ours, theirs), occ = ranked[psel]
                pocc = min(pocc, len(occ) - 1)
                put(scr, occ_top, 0, f" {len(occ)} days in {len({o[0] for o in occ})} years"
                    + (f"   ·   {len(gone)} pattern(s) fixed entirely since the previous run" if gone else ""),
                    curses.A_BOLD)
                otop = min(max(0, pocc - (occ_h - 1) // 2), max(0, len(occ) - (occ_h - 1)))
                for row, (y, d, o, e) in enumerate(occ[otop:otop + occ_h - 1]):
                    i = otop + row
                    put(scr, occ_top + 1 + row, 0, f" {y} {d}  {o or '(nothing)'}  |  {e or '(nothing)'}".ljust(w),
                        curses.A_REVERSE if i == pocc else 0)
            keys = " q quit  r years  R rerun  ↑↓/jk pattern  ←→/hl occurrence  space/b page  enter open in year view"

        put(scr, h - 1, 0, keys.ljust(w), curses.A_REVERSE | (curses.A_BOLD if fails_only else 0))
        scr.refresh()

        # -------- keys
        key = scr.getch()
        page = max(1, body_h - 2)
        if key == ord("q"):
            runner.stop()
            save()
            return results
        elif key == ord("r") or (key == 27 and mode == "patterns"):
            mode = "patterns" if mode == "years" else "years"
        elif key == ord("R"):
            start_run("manual rerun")
        elif mode == "years":
            vis = [y for y in years if not fails_only or status(y) in ("fail", "crash", "pending")]
            idx = vis.index(sel) if sel in vis else 0
            fails = [y for y in vis if status(y) in ("fail", "crash")]
            if key in (curses.KEY_DOWN, ord("j")) and idx + 1 < len(vis):
                sel, scroll = vis[idx + 1], 0
            elif key in (curses.KEY_UP, ord("k")) and idx > 0:
                sel, scroll = vis[idx - 1], 0
            elif key == ord("n") and fails:
                sel, scroll = next((y for y in fails if y > sel), fails[0]), 0
            elif key == ord("p") and fails:
                sel, scroll = next((y for y in reversed(fails) if y < sel), fails[-1]), 0
            elif key in (curses.KEY_NPAGE, ord(" ")):
                scroll += page
            elif key in (curses.KEY_PPAGE, ord("b")):
                scroll = max(0, scroll - page)
            elif key == ord("f"):
                fails_only = not fails_only
        else:
            n_occ = len(ranked[psel][1]) if ranked else 0
            if key in (curses.KEY_DOWN, ord("j")):
                psel, pocc = min(psel + 1, max(0, len(ranked) - 1)), 0
            elif key in (curses.KEY_UP, ord("k")):
                psel, pocc = max(0, psel - 1), 0
            elif key in (curses.KEY_RIGHT, ord("l")):
                pocc = min(pocc + 1, max(0, n_occ - 1))
            elif key in (curses.KEY_LEFT, ord("h")):
                pocc = max(0, pocc - 1)
            elif key in (curses.KEY_NPAGE, ord(" ")):
                pocc = min(pocc + page, max(0, n_occ - 1))
            elif key in (curses.KEY_PPAGE, ord("b")):
                pocc = max(0, pocc - page)
            elif key in (curses.KEY_ENTER, 10, 13) and ranked:
                year, date = ranked[psel][1][pocc][:2]
                sel, mode, fails_only, focus = year, "years", False, (year, date)
                lines = detail_lines(year)
                scroll = next((i for i, (t, _) in enumerate(lines) if t[4:].startswith(date)), 0)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--worker"]:
        args = sys.argv[2:]
        rebuild = args[:1] == ["--rebuild"]
        worker(args[1:] if rebuild else args, rebuild)
        sys.exit(0)
    try:
        results = curses.wrapper(main)
    except KeyboardInterrupt:
        results = None
    if results:  # leave a one-line summary in the scrollback
        crashed = [y for y, r in results.items() if r["error"]]
        failed = [y for y, r in results.items() if r["rows"] and not r["error"]]
        print(f"{len(results)} years checked: {len(results) - len(crashed) - len(failed)} clean, "
              f"{len(failed)} mismatched, {len(crashed)} crashed"
              + (f" ({', '.join(crashed)})" if crashed else ""))
