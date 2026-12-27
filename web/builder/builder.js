/* Seminary Calendar Builder.
 *
 * The engine's days (years/<calendar>-<year>.json, written by build_years.py from master) are
 * drawn as the seminary's calendar sheet, in the style of the four seminary PDFs. Every change
 * a person makes is kept in a separate layer of edits (E below) and drawn on top, so a new build
 * from master never loses an edit and "Revert to the engine's day" always works.
 *
 * Provisional answers to the open questions (DUBIA.md, D1-D11) live in config.json; the code
 * reads them from there and names the question wherever one is applied.
 *
 * Storage: the shared database of web/shared/runtime.js (on the server when the page is served by
 * web/server/server.py, otherwise in this browser), plus Export / Import of the edits as a JSON file.
 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS_EDITS = 'ordotools.seminary-builder.edits.v1', LS_UI = 'ordotools.seminary-builder.ui.v1';
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } };

  /* ---------- dates (strings 'YYYY-MM-DD', computed in UTC) ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) };
  const fmt = dt => dt.toISOString().slice(0, 10);
  const add = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d) };
  const dow = s => parse(s).getUTCDay();
  const yearOf = s => +s.slice(0, 4), md = s => s.slice(5);
  const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  function span(a, b) { if (a > b) [a, b] = [b, a]; const out = []; for (let d = a; d <= b; d = add(d, 1)) out.push(d); return out }
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return iso(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
  }
  const TODAY = (() => { const n = new Date(); return iso(n.getFullYear(), n.getMonth() + 1, n.getDate()) })();
  const MONTHS_LA = ['IANUARIUS', 'FEBRUARIUS', 'MARTIUS', 'APRILIS', 'MAIUS', 'IUNIUS', 'IULIUS', 'AUGUSTUS', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WD_LA = ['Dominica', 'Feria II', 'Feria III', 'Feria IV', 'Feria V', 'Feria VI', 'Sabbatum'];
  const WD_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  /* Open questions (web/builder/DUBIA.md): a field ruled by a provisional answer carries a small
     "provisional" tag whose tooltip quotes the answer in use, instead of a bare D-code. */
  let DUBIA = {};
  const prov = code => { const t = `Provisional answer (${code} in DUBIA.md): ${DUBIA[code] || 'see DUBIA.md'}`; return `<span class="prov" tabindex="0" role="note" aria-label="${esc('provisional. ' + t)}" data-tip="${esc(t)}">provisional</span>` };
  async function loadDubia() {
    try {
      const t = await (await fetch('DUBIA.md')).text();
      for (const line of t.split('\n')) { const m = line.match(/^\|\s*(D\d+)\s*\|[^|]*\|([^|]*)\|/); if (m) DUBIA[m[1]] = m[2].replace(/`/g, '').trim() }
    } catch (e) {}
  }
  /* Motion (.agents/ui-motion.yml: Preset A + M6, T4, L2, E3). Keyboard-started actions get no
     animation, and reduced motion gets none (review-animations: frequency and accessibility). */
  let viaPointer = false, panelWas = null;   // panelWas: null until the first render (the first paint is unveiled by the header's own reveal)
  document.addEventListener('pointerdown', () => { viaPointer = true }, true);
  document.addEventListener('keydown', () => { viaPointer = false }, true);
  const calm = () => !viaPointer || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const nice = s => `${+s.slice(8)} ${MONTHS_EN[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;

  /* ---------- settings and engine data ---------- */
  let CFG = null, FONTS = null;
  const YEARS = {};
  async function loadYear(y) {
    if (YEARS[y] !== undefined) return YEARS[y];
    if (y < CFG.first_year || y > CFG.last_year) return (YEARS[y] = null);
    try {
      const r = await fetch(`years/${CFG.calendar.base}-${y}.json`);
      YEARS[y] = r.ok ? await r.json() : null;
    } catch (e) { YEARS[y] = null }
    return YEARS[y];
  }
  const eng = d => (YEARS[yearOf(d)] && YEARS[yearOf(d)].days[d]) || null;

  /* ---------- the layer of edits ---------- */
  const blank = () => ({ v: 1, days: {}, periods: [], birthdays: [], octaves: [], rules: [], observances: [], styles: [], settings: {} });
  const PART_KEYS = ['periods', 'birthdays', 'octaves', 'rules', 'observances', 'styles', 'settings'];
  const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let E = blank();

  /* ---------- storage ----------
     Each edited day is its own document (builder-days/<date>) and each list, and the settings, one
     document (builder-parts/<key>, as {value}). A save writes only the days and parts that changed,
     so two people or two tabs editing different days never overwrite each other, and changes made
     elsewhere arrive live. P is what the database holds, as this page last read or wrote it.
     Two people adding to the same list (birthdays, periods) at the same moment: the later save wins. */
  let DB = null, MODE = 'local', P = blank(), pending = 0, missed = false, repaint = null;
  const chain = {};   // the writes to one document go out one after the other (the server is threaded)
  function changes(a, b) {
    const days = [...new Set([...Object.keys(a.days), ...Object.keys(b.days)])].filter(d => !same(a.days[d], b.days[d]));
    return { days, parts: PART_KEYS.filter(k => !same(a[k], b[k])) };
  }
  function pick(x, ch) {   // the changed days and parts of x; null = no edit on that day
    const o = { days: {}, parts: {} };
    for (const d of ch.days) o.days[d] = x.days[d] ? clone(x.days[d]) : null;
    for (const k of ch.parts) o.parts[k] = clone(x[k]);
    return o;
  }
  function apply(x, part) {
    for (const [d, v] of Object.entries(part.days)) if (v) x.days[d] = clone(v); else delete x.days[d];
    for (const [k, v] of Object.entries(part.parts)) x[k] = clone(v);
  }
  function write(path, data) {
    const go = () => data === null ? DB.doc(path).delete() : DB.doc(path).set(data);
    const p = (chain[path] || Promise.resolve()).catch(() => {}).then(go);
    chain[path] = p; return p;
  }
  async function save() {   // true when everything reached the database
    if (!DB) { const ok = lsSet(LS_EDITS, E); if (!ok) toast('Not saved: this browser blocks storage. Use Export to keep a copy.'); return ok }
    const ch = changes(P, E);
    if (!ch.days.length && !ch.parts.length) return true;
    const writes = ch.days.map(d => write('builder-days/' + d, E.days[d] || null))
      .concat(ch.parts.map(k => write('builder-parts/' + k, { value: E[k] })));
    apply(P, pick(E, ch));
    pending++;
    let ok = true;
    try { await Promise.all(writes) }
    catch (e) {
      ok = false;
      toast('Not saved: ' + (e.code === 'not_writer' || e.code === 'not_signed_in' ? 'only editors can change the calendar' : (e.message || 'the database refused it')) + '. The page now shows what is saved; use Export to keep a copy of your own.');
    }
    finally { if (!--pending) { missed = false; refresh() } }   // after the last write (or a failed one): show what the database holds
    return ok;
  }
  // while a panel field holds unsaved typing, a change from elsewhere waits, so the panel is not redrawn under it
  const typing = () => { const a = document.activeElement; return !!DIRTY || !!(a && $('panel').contains(a) && a.matches('input:not([type=checkbox]):not([type=radio]),textarea') && a.value !== a.defaultValue) };
  let FLASH = new Set();   // E3: days to mark once after the next drawing
  function fromDB(key, value, force) {   // a change made elsewhere (or the echo of our own)
    if (!force && (pending || typing())) { missed = true; return }
    const cur = key === 'days' ? P.days : P[key];
    if (same(cur, value)) return;
    if (key === 'days') for (const d of new Set([...Object.keys(cur), ...Object.keys(value)])) if (!same(cur[d], value[d])) FLASH.add(d);
    if (key === 'days') { P.days = clone(value); E.days = clone(value) } else { P[key] = clone(value); E[key] = clone(value) }
    tidyParts(E);
    clearTimeout(repaint); repaint = setTimeout(render, 60);
  }
  async function load() {
    const sn = await DB.collection('builder-days').get(), days = {}, parts = {};
    sn.docs.forEach(x => { days[x.id] = x.data() });
    for (const k of PART_KEYS) { const d = await DB.doc('builder-parts/' + k).get(); if (d.exists) parts[k] = d.data().value }
    return { days, parts };
  }
  async function refresh() {
    if (typing()) { missed = true; return }
    try { const { days, parts } = await load(); fromDB('days', days, true); for (const k of PART_KEYS) fromDB(k, k in parts ? parts[k] : blank()[k], true) }
    catch (e) { missed = true }
  }
  async function openStore() {
    try { MODE = await ordo.mode(); DB = await ordo.use('db') } catch (e) { DB = null }
    let got = null;
    if (DB) { try { got = await load() } catch (e) { DB = null; toast('The shared calendar could not be read (' + (e.message || e.code || 'error') + '); edits are kept in this browser only for now.') } }
    if (!DB) { E = Object.assign(blank(), lsGet(LS_EDITS) || {}); tidyParts(E); return }   // no database: this browser only, as before
    Object.assign(E, blank(), got.parts, { days: got.days }); tidyParts(E); P = clone(E);
    // edits this browser kept before the shared database: moved in once when the database is empty,
    // the old copy kept as a backup; otherwise left where they are and named
    const old = lsGet(LS_EDITS);
    if (old && !same(Object.assign(blank(), old), blank())) {
      if (!Object.keys(got.days).length && !Object.keys(got.parts).length) {
        Object.assign(E, blank(), old); tidyParts(E);
        if (await save()) {
          if (lsSet(LS_EDITS + '.backup', old)) { try { localStorage.removeItem(LS_EDITS) } catch (e) {} }
          toast('The edits kept in this browser were moved to the ' + (MODE === 'server' ? 'shared calendar' : 'calendar database'));
        }
      } else toast('This browser also holds older edits that were not merged into the shared calendar (kept under ' + LS_EDITS + ').');
    }
    window.addEventListener('focusout', () => setTimeout(() => { if (missed && !pending && !typing()) { missed = false; refresh() } }));
    DB.collection('builder-days').onSnapshot(sn2 => { const ds = {}; sn2.docs.forEach(x => { ds[x.id] = x.data() }); fromDB('days', ds) }, () => {});
    for (const k of PART_KEYS) DB.doc('builder-parts/' + k).onSnapshot(d => fromDB(k, d.exists ? d.data().value : blank()[k]), () => {});
  }
  function tidyParts(x) { for (const k of PART_KEYS) if (k === 'settings' ? !x.settings || typeof x.settings !== 'object' || Array.isArray(x.settings) : !Array.isArray(x[k])) x[k] = blank()[k] }
  const UNDO = [], REDO = [];
  function commit(label, fn) {
    const before = clone(E);
    fn(E); tidy();
    const ch = changes(before, E);
    if (ch.days.length > 1) ch.days.forEach(d => FLASH.add(d));
    if (ch.days.length || ch.parts.length) { UNDO.push({ before: pick(before, ch), after: pick(E, ch) }); if (UNDO.length > 200) UNDO.shift(); REDO.length = 0 }
    save(); render(); if (label) toast(label);
  }
  function cleanStyle(x) { if (!x) return undefined; for (const k of Object.keys(x)) { const v = x[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { for (const j of Object.keys(v)) if (v[j] === undefined || v[j] === '' || v[j] === null) delete v[j]; if (!Object.keys(v).length) delete x[k] } else if (v === undefined || v === '') delete x[k] } return Object.keys(x).length ? x : undefined }
  function tidy() { tidyParts(E); if (E.settings.dayStyle) { E.settings.dayStyle = cleanStyle(E.settings.dayStyle); if (!E.settings.dayStyle) delete E.settings.dayStyle } for (const o of Object.values(E.days)) if (o.style) o.style = cleanStyle(o.style); for (const [d, o] of Object.entries(E.days)) { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === null || o[k] === '') delete o[k]; if (!Object.keys(o).length) delete E.days[d] } }
  /* Undo and redo touch only the days and parts that step changed. A day or list someone else has
     changed since is left as it is, and the toast says so. */
  function step(from, to, done) {
    const keep = { days: {}, parts: {} }; let skipped = 0;
    for (const [d, v] of Object.entries(to.days)) if (same(E.days[d] || null, from.days[d])) keep.days[d] = v; else skipped++;
    for (const [k, v] of Object.entries(to.parts)) if (same(E[k], from.parts[k])) keep.parts[k] = v; else skipped++;
    apply(E, keep); save(); render();
    toast(done + (skipped ? ` (${skipped} ${skipped === 1 ? 'day or list was' : 'days or lists were'} changed since by someone else and kept as they are)` : ''));
  }
  function undo() { if (!UNDO.length) return; const s = UNDO.pop(); REDO.push(s); step(s.after, s.before, 'Undone') }
  function redo() { if (!REDO.length) return; const s = REDO.pop(); UNDO.push(s); step(s.before, s.after, 'Redone') }
  const ov = d => E.days[d] || (E.days[d] = {});
  const uid = () => Math.random().toString(36).slice(2, 9);
  const setting = (k, dflt) => (E.settings && E.settings[k] !== undefined ? E.settings[k] : dflt);

  /* ---------- rules: rank style, fasting, holy days, class days ---------- */
  function rankKey(r) {
    r = r || '';
    if (/\bII cl\b/.test(r)) return '2';
    if (/\bI cl\b/.test(r)) return '1';
    if (/^dm\b/.test(r)) return 'dm';
    if (/^sd\b/.test(r)) return 'sd';
    if (/^d\b/.test(r)) return 'd';
    if (/^s\b/.test(r)) return 's';
    if (/^v\b/.test(r)) return 'v';
    return 'feria';
  }
  const rankLabel = r => r || '';   // D6: "mtv" and the rest shown exactly as the engine gives them
  const seasons = {};
  function seasonOf(y) {
    if (seasons[y]) return seasons[y];
    const E0 = easter(y), s = {};
    s.easter = E0; s.ash = add(E0, -46); s.holySat = add(E0, -1);
    s.ascension = add(E0, 39); s.pentecost = add(E0, 49); s.corpus = add(E0, 60);
    const l1 = add(E0, -42), pe = s.pentecost;
    const sep14 = iso(y, 9, 14), wsep = add(sep14, ((3 - dow(sep14) + 7) % 7) || 7);
    const dec25 = iso(y, 12, 25), adv1 = add(dec25, -(dow(dec25) || 7) - 21), adv3 = add(adv1, 14);
    s.ember = {};
    for (const w of [add(l1, 3), add(pe, 3), wsep, add(adv3, 3)]) { s.ember[w] = 'wednesday'; s.ember[add(w, 2)] = 'friday'; s.ember[add(w, 3)] = 'saturday' }
    s.vigils = new Set(CFG.fasting.vigil_fast.map(v => v === 'pentecost-1' ? add(pe, -1) : `${y}-${v}`));
    return (seasons[y] = s);
  }
  function holyDay(d) {
    const s = seasonOf(yearOf(d)), o = E.days[d];
    if (o && o.holyday !== undefined) return o.holyday;
    if (dow(d) === 0) return true;
    if (CFG.holy_days.fixed.includes(md(d))) return true;
    const mv = { ascension: s.ascension, 'corpus-christi': s.corpus };
    return CFG.holy_days.movable.some(k => mv[k] === d);
  }
  const ABST = { none: 0, partial: 1, full: 2 };
  function fastRule(d) {   // D11: the 1917 Code until the engine marks fasts (to-do R8)
    const F = CFG.fasting, s = seasonOf(yearOf(d)), w = dow(d), sunday = w === 0;
    const lent = d >= s.ash && d <= s.holySat, ember = s.ember[d], vigil = s.vigils.has(d);
    const e = eng(d);
    let fast = !sunday && ((F.lent_fast && lent) || (F.ember_fast && !!ember) || vigil);
    let ab = 0;
    if (!sunday) {
      if (F.friday_abstinence && w === 5) ab = 2;
      if (lent && (d === s.ash || (w === 5 && F.lent_abstinence.includes('Fridays')) || (w === 6 && F.lent_abstinence.includes('Saturdays')))) ab = 2;
      if (ember) ab = Math.max(ab, ABST[F.ember_abstinence[ember]] || 0);
      if (vigil) ab = 2;
      if (F.holy_day_lifts_friday && !lent && holyDay(d)) { ab = 0; fast = vigil ? false : fast }
    }
    if (e && e.fast) fast = true;            // the engine wins once it marks them
    if (e && e.abstinence) ab = Math.max(ab, 2);
    return { fast, ab };
  }
  const NOCLASS = new Set(['vacation', 'free', 'retreat', 'study', 'exams']);
  const periodsOn = d => E.periods.filter(p => d >= p.start && d <= p.end);
  function classDay(d) {
    const o = E.days[d];
    if (o && o.classday) return o.classday === 'class';
    if (periodsOn(d).some(p => NOCLASS.has(p.kind))) return false;
    for (const r of E.rules) if (r.weekday === dow(d) && d >= r.from && d <= r.to) return r.set === 'class';
    if (holyDay(d)) return false;
    return setting('classWeekdays', CFG.class_weekdays.days).includes(dow(d));
  }
  const acadCache = {};
  function acadStartOf(d) { const st = setting('academicStart', CFG.academic_year_start), y = yearOf(d); return `${d.slice(5) >= st ? y : y - 1}-${st}` }
  function classCount(d) {
    const st = acadStartOf(d), key = st + JSON.stringify([E.periods, E.rules, E.days, E.settings]).length;
    let c = acadCache[st];
    if (!c || c.key !== key) {
      const end = add(`${yearOf(st) + 1}-${st.slice(5)}`, -1), idx = {}; let n = 0;
      for (let x = st; x <= end; x = add(x, 1)) if (classDay(x)) idx[x] = ++n;
      c = acadCache[st] = { key, idx, total: n };
    }
    return { n: c.idx[d] || 0, total: c.total, upTo: dd => { let m = 0; for (const [k, v] of Object.entries(c.idx)) if (k <= dd && v > m) m = v; return m } };
  }

  /* ---------- the day as drawn: engine day + edits ---------- */
  function incomingMap() { const m = {}; for (const [d, o] of Object.entries(E.days)) if (o.transferTo) (m[o.transferTo] = m[o.transferTo] || []).push(d); return m }
  let INCOMING = {};
  function dayView(d) {
    const e = eng(d), o = E.days[d] || {};
    const v = { date: d, eng: e, edited: !!E.days[d], name: e ? e.name : '', rank: e ? e.rank : '', color: e ? e.color : 'white', comms: e ? e.comms.slice() : [], mass: e ? Object.assign({}, e.mass) : {}, notes: [] };
    if (o.name !== undefined) v.name = o.name;
    if (o.rank !== undefined) v.rank = o.rank;
    if (o.color !== undefined) v.color = o.color;
    if (o.comms) v.comms = o.comms.slice();
    for (const k of ['gloria', 'credo', 'preface', 'common']) if (o[k] !== undefined) v.mass[k] = o[k];
    if (o.transferTo) { v.notes.push('Feast transferred to ' + nice(o.transferTo)); v.comms.unshift(v.name); v.transferredOut = v.name; v.name = 'De ea'; v.rank = 'feria' }
    for (const from of INCOMING[d] || []) {
      const fv = E.days[from], fe = eng(from), nm = fv.name ?? (fe ? fe.name : ''), rk = fv.rank ?? (fe ? fe.rank : '');
      if (v.name && v.name !== 'De ea') v.comms.unshift(v.name);
      v.name = nm; v.rank = rk; v.color = fv.color ?? (fe ? fe.color : v.color); v.notes.push('Transferred from ' + nice(from));
    }
    v.suppressed = !!o.suppress;
    for (const oc of E.octaves) if (d > oc.start && d <= oc.end) {
      const k = Math.round((parse(d) - parse(oc.start)) / 864e5) + 1;
      v.comms.push(d === oc.end && k === 8 ? `In Octava ${oc.name}` : `De ${['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][k] || k} die infra Oct. ${oc.name}`);
    }
    v.rk = rankKey(v.rank);
    const rs = CFG.rank_style[v.rk] || CFG.rank_style.other;
    v.ink = o.ink || (v.color === 'pink' ? 'rose' : rs.ink);
    v.case = rs.case;
    v.stars = o.stars !== undefined ? o.stars : (CFG.stars[v.rk] || 0);
    const fr = fastRule(d);
    v.fast = o.fast !== undefined ? o.fast : fr.fast;
    v.ab = o.abstinence !== undefined ? ABST[o.abstinence] : fr.ab;
    v.holyday = holyDay(d);
    v.cls = classDay(d);
    v.periods = periodsOn(d);
    const mdd = md(d), leapFix = !isLeap(yearOf(d)) && mdd === '02-28';
    v.birthdays = E.birthdays.filter(b => b.md === mdd || (leapFix && b.md === '02-29'));
    if (o.note) v.notes.push(o.note);
    for (const ob of E.observances) if ((ob.date === d) || (ob.weekday !== undefined && ob.weekday === dow(d) && d >= ob.from && d <= ob.to)) v.notes.push(ob.text);
    return v;
  }

  /* ---------- icons ---------- */
  const FISH = boxed => `<svg class="fish" viewBox="0 0 28 22" aria-hidden="true">${boxed ? '<rect x="1" y="1" width="26" height="20" fill="none" stroke="#000" stroke-width="1.6"/>' : ''}<path d="M5 11c3-4 8-5 12-3l4-3v12l-4-3c-4 2-9 1-12-3z" fill="#000"/><circle cx="9" cy="10" r="1" fill="#fff"/></svg>`;
  const MITRE = '<svg class="mitre" viewBox="0 0 20 22" aria-hidden="true"><path d="M3 20V8l7-6 7 6v12z" fill="none" stroke="#000" stroke-width="1.6"/><path d="M10 2v18M6 12h8" stroke="#000" stroke-width="1.4"/></svg>';
  const CAKE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.2 1.6 1.4 2.8 0 4-1.4-1.2-1.2-2.4 0-4z" fill="#d4402c"/><rect x="11.2" y="6" width="1.6" height="4" fill="#b08a2e"/><rect x="4" y="10" width="16" height="5" rx="1.5" fill="#f6c6d4" stroke="#7a3b4b" stroke-width="1"/><rect x="3" y="15" width="18" height="6" rx="1.5" fill="#f9e3b5" stroke="#7a5a1b" stroke-width="1"/><path d="M4 12.5c2 1.5 4 1.5 5.3 0 1.3 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0" fill="none" stroke="#fff" stroke-width="1.2"/></svg>';
  const starStr = n => n > 0 ? '✯'.repeat(n) : '';

  /* ---------- view state ---------- */
  const UI = Object.assign({ view: 'grid', month: TODAY.slice(0, 7), panel: true, open: { sel: true, feast: true, design: true } }, lsGet(LS_UI) || {});
  const saveUI = () => lsSet(LS_UI, UI);
  let SEL = new Set(), ANCHOR = null, FOCUS = null, CLIP = null;
  const selList = () => [...SEL].sort();

  /* ---------- drawing ---------- */
  function monthDays(ym) { const [y, m] = ym.split('-').map(Number); const first = iso(y, m, 1), last = add(iso(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1), -1); return { y, m, first, last } }
  async function render() {
    INCOMING = incomingMap();
    const { y, m, first, last } = monthDays(UI.month);
    await Promise.all([loadYear(y - 1), loadYear(y), loadYear(y + 1)]);
    $('month-pick').value = UI.month;
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === UI.view)));
    if (UI.panel && panelWas === false) { const ins = calm(); requestAnimationFrame(() => Atelier.unveil($('panel'), { instant: ins, items: '.ptabs [role=tab], details > summary' })) } panelWas = UI.panel;
    $('layout').classList.toggle('closed', !UI.panel); $('panel-toggle').setAttribute('aria-expanded', String(UI.panel));
    $('undo').disabled = !UNDO.length; $('redo').disabled = !REDO.length;
    const Y = YEARS[y];
    $('status').textContent = Y ? `Engine calendar: ${CFG.calendar.base} (provisional base calendar, see DUBIA.md D1) · built from master at ${Y.commit} · ${plural(Object.keys(E.days).length, 'edited day')}, ${plural(E.periods.length, 'period')}, ${plural(E.birthdays.length, 'birthday')} · ${!DB ? 'saved in this browser only' : MODE === 'server' ? 'shared: saved on the server for everyone' : 'saved in this browser (start web/server/server.py to share)'}`
      : `No engine data for ${y}: the builder has ${CFG.first_year}–${CFG.last_year}.`;
    $('page').className = 'page ds-' + (UI.view === 'grid' ? design().id : 'seminary');
    $('page').classList.toggle('month', UI.view === 'grid');
    $('page').style.setProperty('--weeks', Math.ceil((dow(first) + +last.slice(8)) / 7));
    $('page').innerHTML = UI.view === 'grid' ? gridHTML(y, m, first, last) : UI.view === 'year' ? yearHTML(y) : listHTML(first, last);
    $('page').classList.toggle('no-bd', !setting('printBirthdays', CFG.print.include_birthdays));
    document.querySelectorAll('.bd').forEach(b => b.classList.toggle('noprint', !setting('printBirthdays', CFG.print.include_birthdays)));
    $('foot').textContent = 'Right-click a day, a selection or a weekday heading for every option, or use the edit panel. Shift-click selects a range and Ctrl- or Cmd-click adds single days, in any month (the selection is kept when you change month); dragging selects across days; on a keyboard use the arrows and Shift+F10. Gold corner = edited day. Provisional rules are marked with their question (D1–D11) in DUBIA.md.';
    applyFonts();
    renderPanel();
    renderSelBar();
    if (FLASH.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const d of FLASH) { const el = document.querySelector(`.day[data-date="${d}"], .list tr[data-date="${d}"], .yd[data-go="${d}"]`); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash') } } }
    FLASH = new Set();
    const dock = $('dock'); if (dock) { dock.hidden = UI.panel; const n = SEL.size; dock.querySelector('span').textContent = n ? `Edit panel · ${n} day${n > 1 ? 's' : ''}` : 'Edit panel' }
  }
  /* ---------- date box style: per day, on top of a default for every day ----------
     style = { box: {font, size, lh, ls, pad, align, valign, bg, border, borderW, height},
               feast: {color, size, weight, italic, case, font}, comms: {color, size, italic},
               rank: {color, size}, num: {color, size, pos}, notes: {color, size},
               hide: {icons, stars, rank, comms, deea, notes, birthdays, count}, order: [...] } */
  const PARTS = ['feast', 'comms', 'notes', 'birthdays'];
  function merge2(a, b) { const o = JSON.parse(JSON.stringify(a || {})); for (const [k, v] of Object.entries(b || {})) o[k] = (v && typeof v === 'object' && !Array.isArray(v)) ? Object.assign({}, o[k] || {}, v) : v; return o }
  const styleOf = d => merge2(setting('dayStyle', {}), (E.days[d] || {}).style);
  const fontCss = label => { if (!FONTS || !label) return ''; const f = [...FONTS.body, ...FONTS.heading, ...FONTS.ui].find(x => x.label === label); if (f) ensureFont(f.family); return f ? f.css : '' };
  const st = obj => Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}:${v}`).join(';');
  const pct = v => (v ? +v / 100 : undefined);
  function caseCss(c) { return c === 'upper' ? { 'text-transform': 'uppercase', 'font-variant': 'normal' } : c === 'smallcaps' ? { 'text-transform': 'none', 'font-variant': 'small-caps' } : c === 'none' ? { 'text-transform': 'none', 'font-variant': 'normal' } : {} }
  function cellHTML(d, inMonth) {
    const v = dayView(d), c = classCount(d), S = styleOf(d), B = S.box || {}, F = S.feast || {}, C = S.comms || {}, R = S.rank || {}, N = S.num || {}, O = S.notes || {}, H = S.hide || {};
    const kcls = v.ink === 'rose' ? 'rose' : v.rk === '1' ? 'k1' : v.rk === '2' ? 'k2' : v.rk === 'dm' ? 'kdm' : '';
    const rankInk = (v.ink !== (CFG.rank_style[v.rk] || CFG.rank_style.other).ink && v.ink !== 'rose') ? (CFG.palette.ink[v.ink] || v.ink) : '';
    const icons = (H.icons ? '' : (v.holyday ? '<span class="cross" title="Sunday or holy day of obligation">✠</span>' : '')
      + (v.stars && !H.stars ? `<span class="stars" title="${v.stars} star${v.stars > 1 ? 's' : ''} (D7)">${starStr(v.stars)}</span>` : '')
      + (v.ab === 2 ? `<span title="Abstinence">${FISH(true)}</span>` : v.ab === 1 ? `<span title="Partial abstinence (D5)">${FISH(false)}</span>` : '')
      + (v.fast ? `<span title="Day of fast">${MITRE}</span>` : ''));
    const cls = ['day', inMonth ? '' : 'out', v.fast ? 'fast' : '', SEL.has(d) ? 'sel' : '', FOCUS === d ? 'focus' : '', v.edited ? 'edited' : '', d === TODAY ? 'today' : '', design().vest ? vestClass(v.color) : ''].filter(Boolean).join(' ');
    const boxStyle = st({ '--ds': pct(B.size), '--fs': pct(F.size), '--cs': pct(C.size), '--rs': pct(R.size), '--ns': pct(N.size), '--os': pct(O.size),
      '--lh': B.lh, '--ls': B.ls !== undefined && B.ls !== '' ? B.ls + 'px' : undefined, '--box-font': fontCss(B.font) || undefined,
      padding: B.pad !== undefined && B.pad !== '' ? B.pad + 'px' : undefined, background: B.bg, 'min-height': B.height ? B.height + 'px' : undefined,
      outline: B.border ? `${B.borderW || 2}px solid ${B.border}` : undefined, 'outline-offset': B.border ? `-${B.borderW || 2}px` : undefined });
    const ftStyle = st(Object.assign({ color: F.color || rankInk || undefined, 'font-weight': F.weight === 'bold' ? 700 : F.weight === 'normal' ? 400 : undefined, 'font-style': F.italic ? 'italic' : undefined, 'font-family': fontCss(F.font) || undefined }, caseCss(F.case)));
    const rkStyle = st({ color: R.color });
    const cmStyle = st({ color: C.color, 'font-style': C.italic === false ? 'normal' : undefined });
    const obStyle = st({ color: O.color });
    const comms = H.comms ? '' : v.comms.filter(x => x && x !== v.name && !(H.deea && x === 'De ea')).map(x => `<div class="cm${/Vigil/.test(x) ? ' vig' : ''}"${cmStyle ? ` style="${esc(cmStyle)}"` : ''}>${esc(x)}</div>`).join('');
    const bds = H.birthdays ? '' : v.birthdays.map(b => `<div class="bd" title="${esc(b.name)}, born ${b.yob}: turns ${yearOf(d) - b.yob}"${obStyle ? ` style="${esc(obStyle)}"` : ''}>${CAKE}<span>${esc(b.name)} ${b.yob}</span></div>`).join('');
    const notes = H.notes ? '' : v.notes.map(n => `<div class="obs"${obStyle ? ` style="${esc(obStyle)}"` : ''}>${esc(n)}</div>`).join('');
    const feast = (v.eng || v.name) ? `<div class="ft ${kcls}${v.suppressed ? ' sup' : ''}"${ftStyle ? ` style="${esc(ftStyle)}"` : ''}>${esc(v.name)}${H.rank ? '' : ` <span class="rk"${rkStyle ? ` style="${esc(rkStyle)}"` : ''}>${esc(rankLabel(v.rank))}</span>`}</div>` : '<div class="ft" style="color:#999">—</div>';
    const parts = { feast, comms, notes, birthdays: bds };
    const order = (Array.isArray(S.order) && S.order.length === PARTS.length ? S.order : PARTS);
    let cnt = '';
    if (inMonth && v.cls && !H.count) {
      // each class day shows its number; the last class day of the week shows the running total, as in the PDFs
      let lastOfWeek = true;
      for (let k = 1; k <= 6 - dow(d); k++) if (classDay(add(d, k))) { lastOfWeek = false; break }
      cnt = lastOfWeek ? `<span class="cnt">${c.n}/${c.total} (${Math.round(100 * c.n / Math.max(1, c.total))}%)</span>` : `<span class="cnt">${c.n}</span>`;
    }
    return `<div class="${cls}" data-date="${d}" tabindex="${d === (FOCUS && FOCUS.slice(0, 7) === UI.month ? FOCUS : UI.month + '-01') ? 0 : -1}" role="gridcell" aria-selected="${SEL.has(d)}" aria-label="${esc(nice(d) + ': ' + (v.name || 'no data'))}"${boxStyle ? ` style="${esc(boxStyle)}"` : ''}>`
      + `<div class="dn${N.pos ? ' pos-' + N.pos : ''}"><span class="n"${N.color ? ` style="color:${esc(N.color)}"` : ''}>${+d.slice(8)}</span><span class="icons">${icons}</span></div>`
      + `<div class="dc${B.valign ? ' v-' + B.valign : ''}${B.align ? ' al-' + B.align : ''}"${B.align ? ` style="text-align:${B.align}"` : ''}>${order.map(k => parts[k] || '').join('')}</div>`
      + cnt + '</div>';
  }
  function stripHTML(week, m) {
    const cells = []; let i = 0;
    while (i < 7) {
      const d = week[i], p = periodsOn(d)[0];
      let j = i + 1;
      if (p) while (j < 7 && periodsOn(week[j])[0] === p) j++;
      if (p) {
        const B = CFG.palette.bands[p.kind] || CFG.palette.bands.other, fill = p.fill || B.fill, ink = p.ink || B.ink;
        const label = p.label || B.label;
        cells.push(`<td colspan="${j - i}"><span class="band" style="background:${esc(fill)};color:${esc(ink)};${B.bold ? 'font-weight:700;' : ''}${B.caps ? 'text-transform:uppercase;' : ''}" title="${esc(label)}: ${nice(p.start)} to ${nice(p.end)}">${esc(label)}</span></td>`);
      } else cells.push('<td></td>');
      i = j;
    }
    return `<tr class="strip">${cells.join('')}</tr>`;
  }
  /* the design the sheet is drawn in (designs.js); shared, printed and exported with the edits */
  const design = () => Designs.get(setting('design', 'seminary'));
  const WD_KAL = ['Dominica', 'Feria ij', 'Feria iij', 'Feria iv', 'Feria v', 'Feria vj', 'Sabbatum'];
  /* Book of Hours: the initial stands in its painted field, and the heading says the month's days as the old kalendars do */
  const hoursTitle = (m, y) => { const n = MONTHS_LA[m - 1], days = new Date(y, m, 0).getDate();
    return `<div class="vine" aria-hidden="true">${window.HOURS_BORDER || ''}</div><h2 class="mtitle" aria-label="${n} ${y}"><span class="ini" aria-hidden="true">${n.charAt(0)}</span><span class="mt" aria-hidden="true">${n.slice(1).toLowerCase()} <span class="yr">${y}</span><small>habet dies ${({ 28: 'xxviij', 29: 'xxix', 30: 'xxx', 31: 'xxxj' })[days]}</small></span></h2>` };
  const VEST_LA = [['white', 'albus'], ['red', 'ruber'], ['green', 'viridis'], ['purple', 'violaceus'], ['pink', 'rosaceus'], ['black', 'niger']];
  const vestClass = c => 'vc-' + ({ violet: 'purple', rose: 'pink', gold: 'white' }[c] || (VEST_LA.some(x => x[0] === c) ? c : 'white'));
  const properMonth = m => MONTHS_LA[m - 1].charAt(0) + MONTHS_LA[m - 1].slice(1).toLowerCase();
  const monthTitle = (m, y) => design().id === 'hours' ? hoursTitle(m, y) : design().id === 'seminary'
    ? `<h2 class="mtitle" aria-label="${MONTHS_LA[m - 1]} ${y}"><span class="nw">${MONTHS_LA[m - 1].split('').join(' ')}</span> <span class="nw">${String(y).split('').join(' ')}</span></h2>`
    : design().romanYear ? `<h2 class="mtitle" aria-label="${MONTHS_LA[m - 1]} ${y}"><span aria-hidden="true">${properMonth(m)}</span><span class="yr" aria-hidden="true">${Designs.romanYear(y)}</span></h2>`
    : (design().id === 'altar' ? '<div class="altar-frame" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M10 3q4 2 8 0q-2 5-2 9q4 0 9-2q-2 4 0 8q-5-2-9-2q0 4 2 9q-4-2-8 0q2-5 2-9q-4 0-9 2q2-4 0-8q5 2 9 2q0-4-2-9z"/></svg></div>' : '')
      + `<h2 class="mtitle">${design().id === 'almanack' || design().caps ? MONTHS_LA[m - 1] : properMonth(m)} <span class="yr">${y}</span></h2>` + (design().staff ? Designs.STAFF : '');
  function registerHTML(y, m, first, last) {
    return monthTitle(m, y) + `<div class="kal" role="grid" aria-label="${MONTHS_EN[m - 1]} ${y}">` + span(first, last).map(d => {
      const p = periodsOn(d)[0], B = p && (CFG.palette.bands[p.kind] || CFG.palette.bands.other), starts = p && (d === p.start || d === first), r = Designs.roman(d);
      const band = p ? `<span class="kp" style="background:${esc(p.fill || B.fill)};color:${esc(p.ink || B.ink)}" title="${esc((p.label || B.label) + ': ' + nice(p.start) + ' to ' + nice(p.end))}">${starts ? esc(p.label || B.label) : '&nbsp;'}</span>` : '';
      return `<div class="kr${dow(d) === 0 ? ' dom' : ''}" role="row"><span class="kl" role="gridcell" title="Dominical letter">${Designs.letter(d)}</span><span class="kd${/^(Kal|Non|Idib)/.test(r) ? ' kr-red' : ''}" role="gridcell" title="Roman date">${r}</span><span class="kw" role="gridcell">${WD_KAL[dow(d)]}</span>${cellHTML(d, true).replace(/<\/div>$/, band + '</div>')}</div>`;
    }).join('') + '</div>';
  }
  function gridHTML(y, m, first, last) {
    if (design().register) return registerHTML(y, m, first, last);
    let start = add(first, -dow(first)); const weeks = [];
    while (start <= last) { weeks.push(Array.from({ length: 7 }, (_, k) => add(start, k))); start = add(start, 7) }
    return monthTitle(m, y)
      + `<table class="cal" role="grid" aria-label="${MONTHS_EN[m - 1]} ${y}"><thead><tr>${WD_LA.map((w, i) => `<th scope="col" data-wd="${i}" tabindex="0" title="Click to select every ${WD_EN[i]} of the month; right-click for more">${w}</th>`).join('')}</tr></thead><tbody>`
      + weeks.map(w => `<tr class="days">${w.map(d => `<td role="none">${cellHTML(d, d.slice(0, 7) === UI.month)}</td>`).join('')}</tr>${stripHTML(w, m)}`).join('')
      + '</tbody></table>'
      + (design().vest ? `<p class="vkey"><b>Color paramentorum</b>${VEST_LA.map(([c, la]) => `<span title="${c}"><i class="vc-${c}"></i>${la}</span>`).join('')}</p>` : '');
  }
  /* The year at a glance: twelve small months, each day tinted by its period and marked by its
     vestment colour, fast and holy day; a month title opens that month, a day opens it selected. */
  const VEST = { white: '#e9e2cf', red: '#b3192b', green: '#2f6b3f', purple: '#5b3a86', violet: '#5b3a86', pink: '#d48aa3', rose: '#d48aa3', black: '#1a1715', gold: '#a8822a' };
  function yearHTML(y) {
    if (!YEARS[y]) return `<p class="hint">No engine data for ${y}.</p>`;
    const kinds = new Set();
    const months = MONTHS_LA.map((ml, i) => {
      const { first, last } = monthDays(`${y}-${pad(i + 1)}`), lead = dow(first), cells = [];
      for (let k = 0; k < lead; k++) cells.push('<span class="yd blank"></span>');
      for (const d of span(first, last)) {
        const v = dayView(d), p = periodsOn(d)[0]; if (p) kinds.add(p.kind);
        const band = p ? (p.fill || CFG.palette.bands[p.kind].fill) : '';
        cells.push(`<span class="yd${v.holyday ? ' hd' : ''}${v.fast ? ' fd' : ''}${E.days[d] ? ' ed' : ''}${d === TODAY ? ' today' : ''}" data-go="${d}" title="${esc(nice(d) + ': ' + v.name + (p ? ' · ' + (p.label || CFG.palette.bands[p.kind].label) : ''))}"${band ? ` style="background:${esc(band)}"` : ''}>${+d.slice(8)}<i style="background:${VEST[v.color] || '#ccc'}"></i></span>`);
      }
      const marks = span(first, last).map(d => { const v = dayView(d), f = [v.holyday ? 'holy day' : '', v.fast ? 'fast' : '', E.days[d] ? 'edited' : ''].filter(Boolean); return f.length ? `${+d.slice(8)} ${v.name} (${f.join(', ')})` : '' }).filter(Boolean);
      return `<section class="ym"><p class="sr-only">${esc(marks.length ? 'Marked days: ' + marks.join('; ') : 'No marked days')}</p><h3><button type="button" class="linkish" data-month="${y}-${pad(i + 1)}">${ml.charAt(0) + ml.slice(1).toLowerCase()}</button></h3><div class="yg" aria-hidden="true">${['D', 'F2', 'F3', 'F4', 'F5', 'F6', 'S'].map(w => `<span class="yw">${w}</span>`).join('')}${cells.join('')}</div></section>`;
    }).join('');
    const legend = [...kinds].map(k => `<span><i style="background:${esc(CFG.palette.bands[k].fill)}"></i>${esc(CFG.palette.bands[k].label)}</span>`).join('')
      + '<span><i class="lg-fd"></i>fast</span><span><b>12</b> Sunday or holy day</span><span><i class="lg-ed"></i>edited</span><span>bar: vestment colour</span>';
    return `<h2 class="mtitle" aria-label="${y}"><span class="nw">${String(y).split('').join(' ')}</span></h2><div class="year">${months}</div><p class="ylegend">${legend}</p>`;
  }
  function listHTML(first, last) {
    const rows = span(first, last).filter(d => !UI.editedOnly || E.days[d]).map(d => {
      const v = dayView(d);
      const flags = [v.holyday ? '✠' : '', v.fast ? 'fast' : '', v.ab === 2 ? 'abstinence' : v.ab === 1 ? 'partial abstinence' : '', v.cls ? 'class ' + classCount(d).n : '', ...v.periods.map(p => p.label || CFG.palette.bands[p.kind].label)].filter(Boolean).join(' · ');
      return `<tr class="${SEL.has(d) ? 'sel' : ''} ${v.fast ? 'fast' : ''}${d === TODAY ? ' today' : ''}" data-date="${d}"><td>${WD_EN[dow(d)].slice(0, 3)} ${+d.slice(8)}</td><td><span class="swatch" style="background:${esc({ white: '#fff', red: '#c00', green: '#1a7a1a', purple: '#5b2a86', pink: '#e89ab5', black: '#111', gold: '#c9a227' }[v.color] || '#ccc')}" title="${esc(v.color)} vestments"></span>${esc(v.name)}${v.edited ? ' <small style="color:#a07a10">(edited)</small>' : ''}</td><td>${esc(rankLabel(v.rank))}${v.stars ? ' ' + starStr(v.stars) : ''}</td><td><i>${esc(v.comms.filter(x => x !== v.name).join('; '))}</i></td><td>${esc(flags)}</td><td>${esc([...v.notes, ...v.birthdays.map(b => `🎂 ${b.name} ${b.yob}`)].join('; '))}</td></tr>`;
    }).join('');
    return `<h2 class="mtitle" aria-label="${MONTHS_LA[+first.slice(5, 7) - 1]} ${first.slice(0, 4)}"><span class="nw">${MONTHS_LA[+first.slice(5, 7) - 1].split('').join(' ')}</span> <span class="nw">${first.slice(0, 4).split('').join(' ')}</span></h2><label class="row only-ed"><input type="checkbox" id="only-ed"${UI.editedOnly ? ' checked' : ''}> Edited days only</label><table class="list"><thead><tr><th>Day</th><th>Feast</th><th>Rank</th><th>Commemorations</th><th>Fast, class, period</th><th>Notes and birthdays</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  /* ---------- selection ---------- */
  // contiguous runs of the selection, e.g. [[a, b], [c, c]]; used for periods and the summary
  function runs(ds) { const out = []; for (const d of ds) { const last = out[out.length - 1]; if (last && add(last[1], 1) === d) last[1] = d; else out.push([d, d]) } return out }
  const MON_SHORT = m => MONTHS_EN[m - 1].slice(0, 3);
  function selMonths(ds) { const m = new Map(); for (const d of ds) { const k = d.slice(0, 7); m.set(k, (m.get(k) || 0) + 1) } return m }
  function selSummary(ds) {
    if (!ds.length) return 'Nothing selected';
    const r = runs(ds), m = selMonths(ds);
    const what = r.length === 1 ? (ds.length === 1 ? nice(ds[0]) : `${nice(r[0][0])} to ${nice(r[0][1])}`) : `${r.length} separate ${r.length === ds.length ? 'dates' : 'stretches'}`;
    return `${ds.length} day${ds.length > 1 ? 's' : ''} · ${what}${m.size > 1 ? ` · across ${m.size} months` : ''}`;
  }
  function renderSelBar() {
    const bar = $('selbar'); if (!bar) return;
    const ds = selList();
    if (ds.length < 2) { bar.hidden = true; return }
    const m = selMonths(ds);
    bar.hidden = false;
    bar.innerHTML = `<span><b>${esc(selSummary(ds))}</b></span><span class="months">${[...m].map(([k, n]) => `<button type="button" class="mchip${k === UI.month ? ' on' : ''}" data-month="${k}" title="Show ${MONTHS_EN[+k.slice(5) - 1]} ${k.slice(0, 4)}">${MON_SHORT(+k.slice(5))} ${k.slice(0, 4)} <small>${n}</small></button>`).join('')}</span><span class="sp"></span><button type="button" class="mini" data-selact="menu">Options…</button><button type="button" class="mini" data-selact="clear">Clear selection</button>`;
  }
  function setSel(dates, anchor) { flush(); SEL = new Set(dates); if (anchor !== undefined) ANCHOR = anchor; paintSel(); renderPanel(); renderSelBar() }
  function paintSel() {
    renderSelBar();
    document.querySelectorAll('[data-date]').forEach(el => { const on = SEL.has(el.dataset.date); el.classList.toggle('sel', on); el.setAttribute('aria-selected', String(on)); el.classList.toggle('focus', el.dataset.date === FOCUS && el.classList.contains('day')); if (el.classList.contains('day')) el.tabIndex = el.dataset.date === FOCUS ? 0 : -1 });
    if (!document.querySelector('.day[tabindex="0"]')) { const f = document.querySelector('.day:not(.out)'); if (f) f.tabIndex = 0 }
  }
  function focusDay(d, { keepSel } = {}) {
    flush();
    if (d.slice(0, 7) !== UI.month) { UI.month = d.slice(0, 7); saveUI(); render().then(() => focusDay(d, { keepSel })); return }
    FOCUS = d; if (!keepSel) { SEL = new Set([d]); ANCHOR = d }
    paintSel(); renderPanel();
    const el = document.querySelector(`.day[data-date="${d}"], tr[data-date="${d}"]`); if (el) el.focus({ preventScroll: false });
  }
  let drag = null, press = null;
  function dayFrom(t) { const el = t.closest && t.closest('[data-date]'); return el ? el.dataset.date : null }
  $('page').addEventListener('pointerdown', ev => {
    flush();
    const d = dayFrom(ev.target); if (!d || ev.button > 0) return;
    if (ev.pointerType === 'touch') { press = setTimeout(() => { press = null; if (!SEL.has(d)) setSel([d], d); FOCUS = d; paintSel(); const r = ev.target.closest('[data-date]').getBoundingClientRect(); openMenuFor('day', r.left + 20, r.top + 20) }, 550); return }
    FOCUS = d;
    const multi = ev.ctrlKey || ev.metaKey;
    // Shift: a range from the last day clicked (in any month); Ctrl/Cmd+Shift: add that range;
    // Ctrl/Cmd: add or remove one day. The selection is kept when you change month.
    if (ev.shiftKey && ANCHOR) setSel(multi ? [...SEL, ...span(ANCHOR, d)] : span(ANCHOR, d));
    else if (multi) { const s = new Set(SEL); s.has(d) ? s.delete(d) : s.add(d); setSel([...s], d) }
    else { setSel([d], d); drag = { from: d } }
    const el = ev.target.closest('[data-date]'); el && el.focus({ preventScroll: true });
  });
  $('page').addEventListener('pointerover', ev => { if (!drag) return; const d = dayFrom(ev.target); if (d && d !== drag.last) { drag.last = d; SEL = new Set(span(drag.from, d)); paintSel() } });
  window.addEventListener('pointerup', () => { if (press) { clearTimeout(press); press = null } if (drag) { drag = null; renderPanel() } });
  $('page').addEventListener('pointermove', () => { if (press) { clearTimeout(press); press = null } });
  $('page').addEventListener('click', ev => {
    const th = ev.target.closest('th[data-wd]'); if (!th) return;
    const wd = +th.dataset.wd, { first, last } = monthDays(UI.month);
    setSel(span(first, last).filter(d => dow(d) === wd), null);
  });
  $('page').addEventListener('contextmenu', ev => {
    const th = ev.target.closest('th[data-wd]');
    if (th) { ev.preventDefault(); openMenuFor('weekday', ev.clientX, ev.clientY, +th.dataset.wd); return }
    const d = dayFrom(ev.target); if (!d) return;
    ev.preventDefault();
    if (ev.ctrlKey && ev.button === 0) return;   // macOS: Ctrl+click is the multi-select click above, not a right-click
    if (!SEL.has(d)) setSel([d], d); FOCUS = d; paintSel();
    openMenuFor(SEL.size > 1 ? 'multi' : 'day', ev.clientX, ev.clientY);
  });
  $('page').addEventListener('dblclick', ev => { const d = dayFrom(ev.target); if (d) openPanel('feast') });
  $('page').addEventListener('keydown', ev => {
    const th = ev.target.closest && ev.target.closest('th[data-wd]');
    if (th && (ev.key === 'ContextMenu' || (ev.shiftKey && ev.key === 'F10'))) { ev.preventDefault(); const r = th.getBoundingClientRect(); openMenuFor('weekday', r.left + 10, r.bottom, +th.dataset.wd); return }
    if (th && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); th.click(); return }
    const d = dayFrom(ev.target); if (!d) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: design().register ? -1 : -7, ArrowDown: design().register ? 1 : 7 }[ev.key];   // a register has one day to a line
    if (step) {
      ev.preventDefault(); const n = add(d, UI.view === 'list' ? Math.sign(step) : step);
      if (ev.shiftKey) { FOCUS = n; setSel((ev.ctrlKey || ev.metaKey) ? [...SEL, ...span(ANCHOR || d, n)] : span(ANCHOR || d, n)); focusDay(n, { keepSel: true }) }
      else if (ev.ctrlKey || ev.metaKey) focusDay(n, { keepSel: true });   // move without changing the selection, then Space adds the day
      else focusDay(n);
      return;
    }
    if (ev.key === ' ') { ev.preventDefault(); const s2 = new Set(SEL); s2.has(d) ? s2.delete(d) : s2.add(d); FOCUS = d; setSel([...s2], d); return }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { ev.preventDefault(); const { first, last } = monthDays(UI.month); setSel(ev.shiftKey ? [...SEL, ...span(first, last)] : span(first, last), first); return }
    if (ev.key === 'ContextMenu' || (ev.shiftKey && ev.key === 'F10')) { ev.preventDefault(); const r = ev.target.getBoundingClientRect(); if (!SEL.has(d)) setSel([d], d); openMenuFor(SEL.size > 1 ? 'multi' : 'day', r.left + 16, r.top + 24); return }
    if (ev.key === 'Enter') { ev.preventDefault(); UI.panel = true; saveUI(); render() }
    if (ev.key === 'Escape') { setSel([], null) }
  });

  /* ---------- context menus ---------- */
  const menu = $('menu');
  let menuReturn = null;
  const PALETTE_INKS = () => Object.entries(CFG.palette.ink);
  const VESTMENTS = ['white', 'red', 'green', 'purple', 'pink', 'black', 'gold'];
  const VEST_HEX = { white: '#ffffff', red: '#cc0000', green: '#1a7a1a', purple: '#5b2a86', pink: '#e89ab5', black: '#111111', gold: '#c9a227' };
  const RANKS = ['d I cl', 'd II cl', 'dm', 'd', 'sd', 's', 'v', 'feria', 'sd I cl', 'sd II cl', 'd I cl cum Oct communi', 'd II cl cum Oct simplici'];
  function forSel(label, fn) { const ds = selList(); commit(label, E => ds.forEach(d => fn(ov(d), d))) }
  function itemsDay() {
    const d = FOCUS, v = dayView(d), o = E.days[d] || {};
    return [
      { head: `${nice(d)} · ${WD_EN[dow(d)]}`, sub: `${v.name || 'no engine data'} · ${rankLabel(v.rank)} · ${v.color}`, sw: VEST_HEX[v.color] },
      { label: 'Feast of the day', sub: [
        { label: 'Change rank…', act: () => ask({ title: 'Rank', fields: [{ name: 'rank', label: 'Rank (as in the Ordo, e.g. d II cl)', value: v.rank, list: RANKS }] }).then(r => r && forSel('Rank changed', o => { o.rank = r.rank })) },
        { label: 'Text colour', sub: PALETTE_INKS().map(([k, hex]) => ({ label: k, sw: hex, act: () => forSel('Text colour set', o => { o.ink = k }) })).concat([{ label: 'As the rank gives it', act: () => forSel('Text colour reset', o => { delete o.ink }) }]) },
        { label: 'Vestment colour', sub: VESTMENTS.map(c => ({ label: c, sw: VEST_HEX[c], act: () => forSel('Vestment colour set', o => { o.color = c }) })) },
        { label: 'Rename…', act: () => ask({ title: 'Rename the feast', fields: [{ name: 'name', label: 'Name', value: v.name, required: true }] }).then(r => r && forSel('Renamed', o => { o.name = r.name })) },
        { label: 'Replace with another feast…', act: () => pickFeast(d) },
        { label: 'Transfer to a date…', act: () => ask({ title: 'Transfer ' + v.name, fields: [{ name: 'to', label: 'Transfer to', type: 'date', value: add(d, 1), required: true }] }).then(r => r && r.to !== d && commit('Transferred to ' + nice(r.to), E => { ov(d).transferTo = r.to })) },
        o.transferTo ? { label: 'Undo the transfer', act: () => commit('Transfer removed', E => { delete ov(d).transferTo }) } : null,
        { label: o.suppress ? 'Restore the feast' : 'Suppress', act: () => forSel(o.suppress ? 'Restored' : 'Suppressed', o2 => { o2.suppress = o.suppress ? undefined : true }) },
      ].filter(Boolean) },
      { label: 'Commemorations', sub: [
        { label: 'Add…', act: () => ask({ title: 'Add a commemoration', fields: [{ name: 'c', label: 'Commemoration', required: true }] }).then(r => r && forSel('Commemoration added', (o2, dd) => { const b = dayView(dd); o2.comms = (o2.comms || b.comms.filter(x => !/infra Oct\.|In Octava /.test(x))).concat(r.c) })) },
        ...(v.comms.length ? [{ label: 'Remove', sub: v.comms.map((c, i) => ({ label: c, act: () => commit('Commemoration removed', E => { const o2 = ov(d); o2.comms = (o2.comms || eng(d)?.comms || []).filter((_, j) => j !== i) }) })) }] : []),
        { label: 'Reorder in the panel', act: () => openPanel('comms') },
      ] },
      { label: 'Octave', sub: [
        { label: 'Begin an octave here…', act: () => ask({ title: 'Octave beginning ' + nice(d), fields: [{ name: 'name', label: 'Octave of', value: v.name, required: true }, { name: 'days', label: 'Days (the feast included)', type: 'number', value: 8, min: 2, max: 8 }] }).then(r => r && commit('Octave added', E => E.octaves.push({ id: uid(), start: d, end: add(d, (+r.days || 8) - 1), name: r.name }))) },
        ...E.octaves.filter(oc => d >= oc.start && d <= oc.end).flatMap(oc => [
          { label: `End “${oc.name}” here`, act: () => commit('Octave shortened', E => { E.octaves.find(x => x.id === oc.id).end = d }) },
          { label: `Show its days`, act: () => setSel(span(oc.start, oc.end), oc.start) },
          { label: `Remove “${oc.name}”`, act: () => commit('Octave removed', E => { E.octaves = E.octaves.filter(x => x.id !== oc.id) }) }]),
      ] },
      { label: 'Mass', sub: [
        { label: (v.mass.gloria ? '✓ ' : '') + 'Gloria', act: () => forSel('Gloria set', o2 => { o2.gloria = !v.mass.gloria }) },
        { label: (v.mass.credo ? '✓ ' : '') + 'Credo', act: () => forSel('Credo set', o2 => { o2.credo = !v.mass.credo }) },
        { label: 'Preface…', act: () => ask({ title: 'Preface', fields: [{ name: 'p', label: 'Preface', value: v.mass.preface || '' }] }).then(r => r && forSel('Preface set', o2 => { o2.preface = r.p })) },
        { label: 'From a Common…', act: () => ask({ title: 'Mass from a Common', fields: [{ name: 'c', label: 'Common (e.g. Os justi)', value: v.mass.common || '' }] }).then(r => r && forSel('Common set', o2 => { o2.common = r.c })) },
      ] },
      { label: 'Add', sub: [
        { label: 'Proper feast…', act: () => ask({ title: 'Proper feast on ' + nice(d), fields: [{ name: 'name', label: 'Name', required: true }, { name: 'rank', label: 'Rank', value: 'd II cl', list: RANKS }, { name: 'color', label: 'Vestment colour', type: 'select', options: VESTMENTS, value: 'white' }, { name: 'keep', label: 'The day’s feast becomes', type: 'select', options: ['a commemoration', 'nothing (suppressed)'] }] }).then(r => r && commit('Proper feast added', E => { const o2 = ov(d), b = eng(d); if (r.keep === 'a commemoration' && b) o2.comms = [b.name, ...(o2.comms || b.comms)]; o2.name = r.name; o2.rank = r.rank; o2.color = r.color })) },
        { label: 'House observance…', act: () => ask({ title: 'House observance on ' + nice(d), fields: [{ name: 't', label: 'Observance (e.g. Seminaristæ redeunt)', required: true }] }).then(r => r && commit('Observance added', E => E.observances.push({ id: uid(), date: d, text: r.t }))) },
        { label: 'Seminarian’s birthday…', act: () => birthdayDialog(d) },
        { label: 'Note…', act: () => ask({ title: 'Note on ' + nice(d), fields: [{ name: 'n', label: 'Note', type: 'textarea', value: o.note || '' }] }).then(r => r && commit('Note saved', E => { ov(d).note = r.n })) },
      ] },
      { label: 'Day', sub: [
        { label: (v.fast ? '✓ ' : '') + 'Day of fast', act: () => forSel('Fast set', o2 => { o2.fast = !v.fast }) },
        { label: 'Abstinence', sub: [['none', 'None'], ['partial', 'Partial (unboxed fish)'], ['full', 'Full (boxed fish)']].map(([k, l]) => ({ label: (v.ab === ABST[k] ? '✓ ' : '') + l, act: () => forSel('Abstinence set', o2 => { o2.abstinence = k }) })) },
        { label: (v.holyday ? '✓ ' : '') + 'Holy day of obligation', act: () => forSel('Holy day set', o2 => { o2.holyday = !v.holyday }) },
        { label: 'Class day', act: () => forSel('Class day', o2 => { o2.classday = 'class' }) },
        { label: 'Free day (no class)', act: () => forSel('Free day', o2 => { o2.classday = 'free' }) },
        { label: 'Stars', sub: [0, 1, 2, 3].map(n => ({ label: (v.stars === n ? '✓ ' : '') + (n ? starStr(n) : 'None'), act: () => forSel('Stars set', o2 => { o2.stars = n }) })) },
        { label: 'Reset fast, abstinence and class to the rules', act: () => forSel('Reset to the rules', o2 => { delete o2.fast; delete o2.abstinence; delete o2.holyday; delete o2.classday; delete o2.stars }) },
      ] },
      styleMenu(),
      { label: 'Why this feast?', act: () => why(d) },
      'sep',
      { label: 'Copy', act: () => { CLIP = Object.assign({}, E.days[d] || {}, { name: v.name, rank: v.rank, color: v.color }); delete CLIP.transferTo; toast('Copied ' + v.name) } },
      { label: 'Paste', disabled: !CLIP, act: () => forSel('Pasted', o2 => Object.assign(o2, JSON.parse(JSON.stringify(CLIP)))) },
      { label: 'Revert to the engine’s day', disabled: !E.days[d], act: () => commit('Reverted to the engine', E => { delete E.days[d] }) },
      { label: 'Open in the edit panel', act: () => openPanel('feast') },
    ];
  }
  function itemsMulti() {
    const ds = selList(), a = ds[0], b = ds[ds.length - 1];
    return [
      { head: `${ds.length} days selected`, sub: selSummary(ds).split(' · ').slice(1).join(' · ') },
      { label: 'Set for all', sub: [
        { label: 'Text colour', sub: PALETTE_INKS().map(([k, hex]) => ({ label: k, sw: hex, act: () => forSel('Text colour set', o => { o.ink = k }) })) },
        { label: 'Vestment colour', sub: VESTMENTS.map(c => ({ label: c, sw: VEST_HEX[c], act: () => forSel('Vestment colour set', o => { o.color = c }) })) },
        { label: 'Rank…', act: () => ask({ title: 'Rank for ' + ds.length + ' days', fields: [{ name: 'rank', label: 'Rank', list: RANKS, required: true }] }).then(r => r && forSel('Rank set', o => { o.rank = r.rank })) },
        { label: 'Add a commemoration…', act: () => ask({ title: 'Commemoration on ' + ds.length + ' days', fields: [{ name: 'c', label: 'Commemoration', required: true }] }).then(r => r && forSel('Commemoration added', (o, d) => { o.comms = (o.comms || (eng(d)?.comms || [])).concat(r.c) })) },
        { label: 'Day of fast', act: () => forSel('Fast set', o => { o.fast = true }) },
        { label: 'Class days', act: () => forSel('Class days', o => { o.classday = 'class' }) },
        { label: 'Free days (no class)', act: () => forSel('Free days', o => { o.classday = 'free' }) },
      ] },
      { label: 'Mark as a period', sub: Object.entries(CFG.palette.bands).map(([k, B]) => ({ label: k === 'other' ? 'Other…' : `${k[0].toUpperCase() + k.slice(1)} (“${B.label}”)`, sw: B.fill, act: () => runs(ds).length > 1 ? addPeriods(k, runs(ds)) : addPeriod(k, a, b) })) },
      styleMenu(),
      { label: 'Weekday rule within the selection…', act: () => ask({ title: `Weekday rule, ${nice(a)} to ${nice(b)}`, fields: [{ name: 'wd', label: 'Every', type: 'select', options: WD_EN, value: 'Thursday' }, { name: 'set', label: 'is', type: 'select', options: ['a free day (no class)', 'a class day'] }] }).then(r => r && commit('Weekday rule added', E => E.rules.push({ id: uid(), weekday: WD_EN.indexOf(r.wd), from: a, to: b, set: r.set.startsWith('a class') ? 'class' : 'free' }))) },
      'sep',
      { label: 'Paste to all', disabled: !CLIP, act: () => forSel('Pasted', o => Object.assign(o, JSON.parse(JSON.stringify(CLIP)))) },
      { label: 'Move edits…', act: () => ask({ title: 'Move the edits of ' + ds.length + ' days', fields: [{ name: 'to', label: 'New first day', type: 'date', value: a, required: true }] }).then(r => r && commit('Edits moved', E => { const off = Math.round((parse(r.to) - parse(a)) / 864e5), moved = {}; ds.forEach(d => { if (E.days[d]) { moved[add(d, off)] = E.days[d]; delete E.days[d] } }); Object.assign(E.days, moved) })) },
      { label: 'Clear edits', act: () => commit('Edits cleared', E => ds.forEach(d => delete E.days[d])) },
      { label: 'Open in the edit panel', act: () => openPanel('sel') },
    ];
  }
  function itemsWeekday(wd) {
    const { first, last } = monthDays(UI.month), st = acadStartOf(first), end = add(`${yearOf(st) + 1}-${st.slice(5)}`, -1);
    return [
      { head: `${WD_EN[wd]} (${WD_LA[wd]})` },
      { label: 'Select every ' + WD_EN[wd], sub: [
        { label: 'In this month', act: () => setSel(span(first, last).filter(d => dow(d) === wd), null) },
        { label: 'In this academic year', act: () => setSel(span(st, end).filter(d => dow(d) === wd), null) },
        { label: 'In a date range…', act: () => ask({ title: 'Every ' + WD_EN[wd], fields: [{ name: 'a', label: 'From', type: 'date', value: first, required: true }, { name: 'b', label: 'To', type: 'date', value: last, required: true }] }).then(r => r && setSel(span(r.a, r.b).filter(d => dow(d) === wd), null)) },
      ] },
      { label: 'Add a recurring observance…', act: () => ask({ title: 'Every ' + WD_EN[wd], fields: [{ name: 't', label: 'Observance', required: true }, { name: 'a', label: 'From', type: 'date', value: st }, { name: 'b', label: 'To', type: 'date', value: end }] }).then(r => r && commit('Recurring observance added', E => E.observances.push({ id: uid(), weekday: wd, from: r.a, to: r.b, text: r.t }))) },
      { label: 'Make it a free day…', act: () => ask({ title: 'Every ' + WD_EN[wd] + ' free', fields: [{ name: 'a', label: 'From', type: 'date', value: st }, { name: 'b', label: 'To', type: 'date', value: end }] }).then(r => r && commit('Weekday rule added', E => E.rules.push({ id: uid(), weekday: wd, from: r.a, to: r.b, set: 'free' }))) },
      { label: 'Open in the edit panel', act: () => openPanel('periods') },
    ];
  }
  function addPeriods(kind, rs) {   // a separate selection: one period for each stretch of days
    const B = CFG.palette.bands[kind], fields = [{ name: 'label', label: `Label (${rs.length} periods, one per stretch of days)`, value: B.label }];
    if (kind === 'other') fields.push({ name: 'fill', label: 'Band colour', type: 'color', value: '#eeeeee' });
    ask({ title: 'Periods', fields }).then(r => r && commit(`${rs.length} periods added`, E => rs.forEach(([a, b]) => E.periods.push({ id: uid(), kind, label: r.label, start: a, end: b, fill: r.fill }))));
  }
  function addPeriod(kind, a, b) {
    const B = CFG.palette.bands[kind];
    const fields = [{ name: 'label', label: 'Label', value: B.label }, { name: 'a', label: 'From', type: 'date', value: a }, { name: 'b', label: 'To', type: 'date', value: b }];
    if (kind === 'other') fields.push({ name: 'fill', label: 'Band colour', type: 'color', value: '#eeeeee' });
    ask({ title: 'Period', fields }).then(r => r && commit('Period added', E => E.periods.push({ id: uid(), kind, label: r.label, start: r.a <= r.b ? r.a : r.b, end: r.a <= r.b ? r.b : r.a, fill: r.fill })));
  }
  function buildMenu(items) {
    const ul = document.createElement('ul'); ul.setAttribute('role', 'menu');
    for (const it of items) {
      if (!it) continue;
      if (it === 'sep') { const li = document.createElement('li'); li.innerHTML = '<hr>'; li.setAttribute('role', 'separator'); ul.appendChild(li); continue }
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'mi'; b.setAttribute('role', 'menuitem'); b.tabIndex = -1;
      b.innerHTML = `<span>${it.sw ? `<span class="sw" style="background:${esc(it.sw)}"></span> ` : ''}${esc(it.label)}</span>${it.sub ? '<span class="arr">▸</span>' : ''}`;
      if (it.disabled) b.disabled = true;
      li.appendChild(b);
      if (it.sub) {
        b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', 'false');
        const s = buildMenu(it.sub); s.className = 'sub'; li.appendChild(s);
        const open = () => { [...li.parentElement.children].forEach(x => x !== li && x.classList.remove('open')); li.classList.add('open'); b.setAttribute('aria-expanded', 'true'); const r = s.getBoundingClientRect(); s.classList.toggle('left', r.right > innerWidth - 4) };
        li.addEventListener('mouseenter', open);
        b.addEventListener('click', () => { open(); const f = s.querySelector('.mi:not(:disabled)'); f && f.focus() });
        b._open = open;
      } else b.addEventListener('click', () => { closeMenu(); it.act && it.act() });
      ul.appendChild(li);
    }
    return ul;
  }
  function openMenuFor(kind, x, y, wd) {
    menu.getAnimations().forEach(a => a.cancel());   // interrupt-ui: a reopen starts from rest, never mid-animation
    menuReturn = document.activeElement;
    const items = kind === 'day' ? itemsDay() : kind === 'multi' ? itemsMulti() : itemsWeekday(wd);
    const head = items[0] && items[0].head ? items.shift() : null;
    menu.innerHTML = head ? `<div class="mh"><b>${head.sw ? `<span class="sw" style="background:${esc(head.sw)}"></span> ` : ''}${esc(head.head)}</b>${head.sub ? `<span>${esc(head.sub)}</span>` : ''}</div>` : '';
    menu.appendChild(buildMenu(items));
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    if (!calm()) {   // T4: grow from the point clicked; closing snaps
      menu.style.transformOrigin = `${x - parseFloat(menu.style.left)}px ${y - parseFloat(menu.style.top)}px`;
      menu.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    const f = menu.querySelector('.mi:not(:disabled)'); f && f.focus();
  }
  function closeMenu() { if (menu.hidden) return; menu.getAnimations().forEach(a => a.cancel()); menu.hidden = true; menu.innerHTML = ''; if (menuReturn && menuReturn.focus) menuReturn.focus({ preventScroll: true }) }
  document.addEventListener('pointerdown', ev => { if (!menu.hidden && !menu.contains(ev.target)) closeMenu() }, true);
  window.addEventListener('blur', closeMenu); window.addEventListener('resize', closeMenu);
  document.addEventListener('scroll', closeMenu, true);
  menu.addEventListener('keydown', ev => {
    const cur = document.activeElement; if (!cur || !cur.classList.contains('mi')) return;
    const level = [...cur.closest('ul').children].map(li => li.querySelector(':scope > .mi')).filter(b => b && !b.disabled);
    const i = level.indexOf(cur);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); level[(i + 1) % level.length].focus() }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); level[(i - 1 + level.length) % level.length].focus() }
    else if (ev.key === 'ArrowRight' && cur._open) { ev.preventDefault(); cur._open(); const f = cur.parentElement.querySelector('.sub .mi:not(:disabled)'); f && f.focus() }
    else if (ev.key === 'ArrowLeft' || (ev.key === 'Escape' && cur.closest('.sub'))) { const sub = cur.closest('.sub'); if (sub) { ev.preventDefault(); ev.stopPropagation(); const li = sub.parentElement; li.classList.remove('open'); li.querySelector('.mi').focus() } else if (ev.key === 'Escape') closeMenu() }
    else if (ev.key === 'Escape') { ev.preventDefault(); closeMenu() }
    else if (ev.key === 'Tab') { ev.preventDefault(); closeMenu() }
  });

  /* ---------- dialogs (closable: ×, Esc, Cancel, a click outside) ---------- */
  const dlg = $('dialog'), scrim = $('scrim');
  let dlgClose = null;
  function openDialog(title, bodyHTML, onReady) {
    const ret = document.activeElement;
    return new Promise(res => {
      dlg.innerHTML = `<div class="dh"><h2 id="dlg-title">${esc(title)}</h2><button type="button" class="x" aria-label="Close">×</button></div>${bodyHTML}`;
      dlg.hidden = false; scrim.hidden = false;
      const done = val => { dlg.hidden = true; scrim.hidden = true; dlg.innerHTML = ''; dlgClose = null; if (ret && ret.focus) ret.focus({ preventScroll: true }); res(val) };
      dlgClose = () => done(null);
      dlg.querySelector('.x').addEventListener('click', () => done(null));
      onReady && onReady(done);
    });
  }
  scrim.addEventListener('click', () => dlgClose && dlgClose());
  /* Ctrl/Cmd+K: go to a feast, a date or a command (web/shared/palette.js) */
  async function paletteItems() {
    await Promise.all(Array.from({ length: CFG.last_year - CFG.first_year + 1 }, (_, i) => loadYear(CFG.first_year + i)));
    const go = d => () => { UI.month = d.slice(0, 7); if (UI.view === 'year') UI.view = 'grid'; saveUI(); render().then(() => { setSel([d], d); focusDay(d) }) };
    const cmd = (label, hint, run) => ({ kind: 'Command', label, hint, run, top: true });
    const out = [cmd('Month view', 'The calendar sheet', () => { UI.view = 'grid'; saveUI(); render() }), cmd('List view', 'Every day as a row', () => { UI.view = 'list'; saveUI(); render() }),
      ...Designs.LIST.map(d => cmd('Design: ' + d.name, d.note, () => { UI.view = 'grid'; saveUI(); setDesign(d.id) })),
      cmd('Year view', 'Twelve months at a glance', () => { UI.view = 'year'; saveUI(); render() }), cmd('Today', nice(TODAY), go(TODAY)),
      cmd('Edited days only', 'The list filtered to the days with edits', () => { UI.view = 'list'; UI.editedOnly = true; saveUI(); render() }),
      cmd('Print or save as PDF', '11 × 17 sheet', () => $('print').click()), cmd('Keyboard shortcuts', 'All keys', () => showKeys()),
      cmd('Export edits', 'A JSON file of every edit', () => { UI.ptab = 'cal'; openPanel('settings') }), cmd('Open the Master IDE', 'The engine\'s code', () => { location.href = '../ide/' })];
    for (const y of Object.keys(YEARS)) if (YEARS[y]) for (const d of Object.keys(YEARS[y].days)) {
      const v = dayView(d), sunday = dow(d) === 0;
      if (v.name && !/^(De ea|Feria)/.test(v.name)) out.push({ kind: E.days[d] ? 'Edited' : 'Feast', label: v.name, hint: `${WD_EN[dow(d)]} ${nice(d)} · ${v.rank} · ${d}`, run: go(d), boost: sunday ? .2 : 0 });
    }
    return out;
  }
  function openPalette(instant) {
    OrdoPalette.open({ instant: instant === true, items: paletteItems, placeholder: 'Go to a feast (e.g. "Joseph 2027"), a date, or a command…', empty: 'Nothing matches. Try part of a feast name, a weekday or a year.', foot: 'dates too: 2027-03-19' });
  }
  function showKeys() {
    const K = [['Click', 'Select a day'], ['Shift-click', 'Select a range from the last day clicked, in any month'], ['Ctrl/Cmd-click', 'Add or remove one day'], ['Ctrl/Cmd+Shift-click', 'Add a range'],
      ['Arrows', 'Move between days'], ['Shift+arrows', 'Extend the selection'], ['Ctrl/Cmd+arrows', 'Move without selecting'], ['Space', 'Add or remove the day'], ['Ctrl/Cmd+A', 'Select the month'],
      ['Ctrl/Cmd+K', 'Go to a feast, a date or a command'], ['Shift+F10 or the menu key', 'Open the day menu'], ['Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z', 'Undo, redo'], ['Esc', 'Clear the selection, close a menu'], ['?', 'This list']];
    openDialog('Keys', `<dl class="keys">${K.map(([k, v]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(v)}</dd>`).join('')}</dl>`, () => dlg.querySelector('.x').focus());
  }
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && dlgClose) { ev.preventDefault(); dlgClose(); return }
    // Ctrl/Cmd+K works everywhere, the palette's own field included (it toggles)
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k') { ev.preventDefault(); OrdoPalette.isOpen() ? OrdoPalette.close() : openPalette(true); return }
    if (dlgClose || !menu.hidden) return;
    if (ev.target.matches && ev.target.matches('input, textarea, select')) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo() }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo() }
    if (ev.key === '?' && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); showKeys() }
  });
  function ask({ title, fields, submit = 'Save', validate }) {
    const inp = f => {
      const id = 'f-' + f.name, req = f.required ? ' required' : '';
      if (f.type === 'select') return `<select id="${id}" name="${f.name}">${f.options.map(o => `<option${o === f.value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      if (f.type === 'textarea') return `<textarea id="${id}" name="${f.name}" rows="3"${req}>${esc(f.value)}</textarea>`;
      const list = f.list ? ` list="${id}-l"` : '', dl = f.list ? `<datalist id="${id}-l">${f.list.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : '';
      return `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}"${f.min !== undefined ? ` min="${f.min}"` : ''}${f.max !== undefined ? ` max="${f.max}"` : ''}${list}${req} autocomplete="off">${dl}`;
    };
    const body = `<form novalidate>${fields.map(f => `<label for="f-${f.name}">${esc(f.label)}${inp(f)}</label>`).join('')}<p class="err" aria-live="polite"></p><div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button type="submit" class="btn pri">${esc(submit)}</button></div></form>`;
    return openDialog(title, body, done => {
      const form = dlg.querySelector('form'), err = form.querySelector('.err');
      form.querySelector('[data-cancel]').addEventListener('click', () => done(null));
      form.addEventListener('submit', ev => {
        ev.preventDefault();
        const val = {}; for (const f of fields) val[f.name] = form.elements[f.name].value.trim();
        const miss = fields.find(f => f.required && !val[f.name]);
        if (miss) { err.textContent = miss.label + ' is required.'; form.elements[miss.name].focus(); return }
        const bad = validate && validate(val); if (bad) { err.textContent = bad; return }
        done(val);
      });
      const f = form.querySelector('input, select, textarea'); f && (f.focus(), f.select && f.select());
    });
  }
  function birthdayDialog(d, existing) {
    const yNow = new Date().getFullYear();
    ask({ title: existing ? 'Edit birthday' : 'Add a seminarian’s birthday', submit: existing ? 'Save' : 'Add birthday',
      fields: [{ name: 'name', label: 'Name', value: existing ? existing.name : '', required: true },
        { name: 'yob', label: 'Year of birth', type: 'number', value: existing ? existing.yob : '', min: 1900, max: yNow, required: true },
        { name: 'date', label: 'Birthday', type: 'date', value: existing ? `${yearOf(d)}-${existing.md}` : d, required: true }],
      validate: v => !/^\d{4}$/.test(v.yob) || +v.yob < 1900 || +v.yob > yNow ? `Year of birth must be four digits, from 1900 to ${yNow}.` : null })
      .then(r => r && commit(existing ? 'Birthday saved' : `Birthday added: ${r.name}`, E => {
        const rec = { name: r.name, yob: +r.yob, md: r.date.slice(5) };
        if (existing) Object.assign(E.birthdays.find(b => b.id === existing.id), rec); else E.birthdays.push(Object.assign({ id: uid() }, rec));
      }));
  }
  function why(d) {
    const e = eng(d), v = dayView(d), o = E.days[d];
    const row = (k, x) => x ? `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>` : '';
    const body = `<div style="padding:0 16px 16px"><dl class="info">`
      + (e ? row('The engine gives', `${e.name} · ${e.rank} · ${e.color} vestments`) + row('Engine commemorations', e.comms.join('; ')) + row('Mass', [e.mass.introit && 'Introit ' + e.mass.introit, e.mass.gloria ? 'Gloria' : 'no Gloria', e.mass.credo ? 'Credo' : 'no Credo', e.mass.preface && 'Preface ' + e.mass.preface].filter(Boolean).join(' · ')) + row('Octave day', e.octave_day ? String(e.octave_day) : '') : row('The engine gives', 'nothing for this year'))
      + row('Edits on this day', o ? Object.entries(o).map(([k, x]) => k + ': ' + (Array.isArray(x) ? x.join('; ') : x)).join(' · ') : 'none')
      + row('Drawn as', `${v.name} · ${v.rank}${v.stars ? ' · ' + starStr(v.stars) : ''}`)
      + row('Rules applied', [v.holyday && 'Sunday or holy day of obligation (D1)', v.fast && 'fast (D11)', v.ab && (v.ab === 2 ? 'abstinence' : 'partial abstinence (D5)'), v.cls ? 'class day ' + classCount(d).n + ' (D10)' : 'no class'].filter(Boolean).join(' · '))
      + `</dl><p class="hint" style="font-size:12px;color:var(--muted)">How the engine weighed occurrence, concurrence and transfers is not exposed by build() yet; this shows its result and every edit on top of it.</p>`
      + `<p class="hint" style="margin:10px 0 4px">Where the engine decides, in the Master IDE:</p><ul class="code-links">${[['build()', 'ordotools/tools/main.py:LiturgicalCalendar.build'], ['rank()', 'ordotools/tools/rank.py:rank'], ['transfer()', 'ordotools/tools/rank.py:transfer'], ['add_commemorations()', 'ordotools/tools/commemorations.py:add_commemorations']].map(([l, s]) => `<li><a href="../ide/#sym=${encodeURIComponent(s)}" target="ordotools-ide">${l}</a></li>`).join('')}<li><a href="../ide/#ordo=${d}" target="ordotools-ide">This day in the IDE's Ordo</a></li></ul>`
      + `<div class="acts" style="display:flex;justify-content:flex-end"><button type="button" class="btn" data-ok>Close</button></div></div>`;
    openDialog('Why this feast? · ' + nice(d), body, done => dlg.querySelector('[data-ok]').addEventListener('click', () => done(null)));
  }
  function pickFeast(d) {
    const seen = new Map();
    for (const Y of Object.values(YEARS)) if (Y) for (const [dd, e] of Object.entries(Y.days)) if (!seen.has(e.name)) seen.set(e.name, { name: e.name, rank: e.rank, color: e.color, md: dd.slice(5) });
    const all = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
    const body = `<form style="padding:4px 16px 16px;display:grid;gap:8px"><label>Search the engine’s feasts<input type="search" id="pk-q" autocomplete="off"></label><div class="opts" id="pk-list" role="listbox"></div><div class="acts"><button type="button" class="btn" data-cancel>Cancel</button></div></form>`;
    openDialog('Replace the feast of ' + nice(d), body, done => {
      const q = $('pk-q'), list = $('pk-list');
      const draw = () => { const t = q.value.toLowerCase(); list.innerHTML = all.filter(f => f.name.toLowerCase().includes(t)).slice(0, 80).map((f, i) => `<button type="button" data-i="${all.indexOf(f)}">${esc(f.name)} <small>${esc(f.rank)} · ${esc(f.color)} · ${esc(f.md)}</small></button>`).join('') || '<p class="hint">No feast matches.</p>' };
      q.addEventListener('input', draw); draw(); q.focus();
      list.addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; const f = all[+b.dataset.i]; done(null); commit('Feast replaced', E => { const o = ov(d); o.name = f.name; o.rank = f.rank; o.color = f.color }) });
      dlg.querySelector('[data-cancel]').addEventListener('click', () => done(null));
    });
  }


  /* ---------- fonts (font styles from Tempus et Relativitas: fonts.json) ----------
     Heading = month title and weekday headings; Body = the calendar sheet; UI = toolbar, menus and panel.
     Kept in the edits' settings, so an exported calendar keeps its fonts. Google Fonts load only when chosen. */
  const loadedFonts = {};
  function ensureFont(family) {
    if (!FONTS || !family || loadedFonts[family] || !FONTS.google_fonts[family]) return;
    loadedFonts[family] = true;
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + FONTS.google_fonts[family] + '&display=swap';
    document.head.appendChild(l);
  }
  /* A design's fonts are on the page only while it is drawn: the seminary sheet's own font list names some of
     them as fallbacks, and must not change because another design was looked at. */
  const designLinks = {};
  function designFonts(list) {
    if (!FONTS) return;
    for (const f of list) if (!designLinks[f] && FONTS.google_fonts[f]) {
      const l = designLinks[f] = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=' + FONTS.google_fonts[f] + '&display=swap'; document.head.append(l);
    }
    for (const [f, l] of Object.entries(designLinks)) l.disabled = !list.includes(f);
  }
  const fontSel = () => Object.assign({ heading: '', body: '', ui: '' }, setting('fonts', {}));
  function pairingOf(f) {
    if (!FONTS || (!f.heading && !f.body && !f.ui)) return 'default';
    const p = FONTS.pairings.find(p => p.display === f.heading && p.body === f.body && p.ui === f.ui);
    return p ? p.id : 'custom';
  }
  function applyFonts() {
    if (!FONTS) return;
    const f = fontSel(), root = document.documentElement.style;
    designFonts(design().fonts);
    // a design brings its own fonts; one chosen under Fonts is set on the sheet too, so it wins over them
    const sheet = $('page').style;
    const set = (list, label, vars) => {
      const it = label ? list.find(x => x.label === label) : null;
      if (it) { ensureFont(it.family); vars.forEach(v => { root.setProperty(v, it.css); if (v !== '--ui') sheet.setProperty(v, it.css) }) } else vars.forEach(v => { root.removeProperty(v); sheet.removeProperty(v) });
    };
    set(FONTS.heading, f.heading, ['--title', '--th']);
    set(FONTS.body, f.body, ['--serif']);
    set(FONTS.ui, f.ui, ['--ui']);
  }
  function fontsSection() {
    if (!FONTS) return sec('fonts', 'Fonts', '', '<p class="hint">fonts.json could not be loaded.</p>');
    const f = fontSel(), pid = pairingOf(f), groups = [];
    for (const p of FONTS.pairings) { let g = groups.find(x => x.name === p.group); if (!g) groups.push(g = { name: p.group, items: [] }); g.items.push(p) }
    const pairOpts = groups.map(g => `<optgroup label="${esc(g.name)}">${g.items.map(p => `<option value="${p.id}"${p.id === pid ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>`).join('') + (pid === 'custom' ? '<option value="custom" selected>Custom selection</option>' : '');
    const one = (id, label, list, cur) => `<label class="f">${label}<select id="${id}"><option value="">Builder default</option>${list.map(x => `<option${x.label === cur ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>`;
    const note = pid === 'custom' ? 'Your own combination.' : (FONTS.pairings.find(p => p.id === pid) || {}).note || '';
    const name = pid === 'default' ? 'Default' : pid === 'custom' ? 'Custom' : (FONTS.pairings.find(p => p.id === pid) || {}).name.split(' (')[0];
    return sec('fonts', 'Fonts', name, `<label class="f">Curated font pairing<select id="pt-pair">${pairOpts}</select></label><p class="fnote">${esc(note)}</p>${one('pt-head', 'Heading (month title, weekday headings)', FONTS.heading, f.heading)}${one('pt-body', 'Body (the calendar sheet)', FONTS.body, f.body)}${one('pt-ui', 'UI (toolbar, menus, panel)', FONTS.ui, f.ui)}<p class="hint">Font styles from the Tempus et Relativitas reading site; its colour schemes are not used. Fonts other than the default load from Google Fonts when chosen.</p>`);
  }
  function designSection() {
    const cur = design().id;
    return sec('design', 'Design', design().name, `<div class="dz" role="radiogroup" aria-label="Design of the calendar sheet">${Designs.LIST.map(d => `<label title="${esc(d.note)}"><input type="radio" name="dz" value="${d.id}"${d.id === cur ? ' checked' : ''}>${d.mini}<span>${esc(d.name)}</span></label>`).join('')}</div><p class="fnote">${esc(design().note)}</p>${UI.view !== 'grid' ? '<p class="hint">Designs show in Month view, and in print.</p>' : ''}`);
  }
  function setDesign(id) {
    const at = document.activeElement && document.activeElement.name === 'dz';
    Atelier.sand($('page'), () => { commit('Design: ' + Designs.get(id).name, E => { if (id === 'seminary') delete E.settings.design; else E.settings.design = id }); return render() }, { instant: calm() });
    if (at) setTimeout(() => { const r = document.querySelector('.dz input:checked'); r && r.focus({ preventScroll: true }) }, 60);
  }
  function setFonts(f, label) { commit(label, E => { E.settings.fonts = f; if (!f.heading && !f.body && !f.ui) delete E.settings.fonts }) }


  /* ---------- date box style panel ---------- */
  let CLIPSTYLE = null;
  const styleTarget = () => UI.styleTarget === 'all' ? 'all' : 'sel';
  function styleDates() { const ds = selList(); return ds.length ? ds : (FOCUS ? [FOCUS] : []) }
  function levelStyle() { if (styleTarget() === 'all') return setting('dayStyle', {}) || {}; const d = FOCUS && SEL.has(FOCUS) ? FOCUS : styleDates()[0]; return (d && E.days[d] && E.days[d].style) || {} }
  function setStyle(path, val, label) {
    const [g, k] = path.split('.');
    const apply = obj => { if (k === undefined) { if (val === undefined) delete obj[g]; else obj[g] = val; return obj } obj[g] = obj[g] || {}; if (val === undefined || val === '') delete obj[g][k]; else obj[g][k] = val; return obj };
    if (styleTarget() === 'all') commit(label || 'Default style changed', E => { E.settings.dayStyle = apply(E.settings.dayStyle || {}) });
    else { const ds = styleDates(); if (!ds.length) { toast('Select a day first'); return } commit(label || (ds.length > 1 ? `Style set on ${ds.length} days` : 'Style set'), E => ds.forEach(d => { const o = ov(d); o.style = apply(o.style || {}) })) }
  }
  function replaceStyle(style, label) {
    if (styleTarget() === 'all') commit(label, E => { E.settings.dayStyle = style ? JSON.parse(JSON.stringify(style)) : undefined });
    else { const ds = styleDates(); commit(label, E => ds.forEach(d => { const o = ov(d); o.style = style ? JSON.parse(JSON.stringify(style)) : undefined })) }
  }
  function styleSection() {
    const L = levelStyle(), g = (a, b) => (L[a] || {})[b], tgt = styleTarget(), ds = styleDates();
    const fontsList = FONTS ? FONTS.body.concat(FONTS.heading.filter(h => !FONTS.body.some(b => b.family === h.family))) : [];
    const fontSel = (path, cur) => `<label class="f">Font<select data-sp="${path}"><option value="">${tgt === 'all' ? 'As the calendar' : 'As the default'}</option>${fontsList.map(f => `<option${f.label === cur ? ' selected' : ''}>${esc(f.label)}</option>`).join('')}</select></label>`;
    const rng = (path, label, min, max, step, cur, unit, auto) => `<label class="rng"><span>${label}</span><output>${cur !== undefined && cur !== '' ? cur + unit : auto}</output><input type="range" data-sp="${path}" data-unit="${unit}" data-auto="${esc(auto)}" min="${min}" max="${max}" step="${step}" value="${cur !== undefined && cur !== '' ? cur : (auto === 'auto' ? min : auto.replace(/[^\d.\-]/g, ''))}"></label>`;
    const clr = (path, label, cur) => `<div class="clr"><span style="min-width:74px">${label}</span><input type="color" data-sp="${path}" value="${esc(cur || '#000000')}" aria-label="${esc(label)} colour">${PALETTE_INKS().map(([k, hex]) => `<button type="button" class="chip" data-sp="${path}" data-v="${hex}" style="background:${hex}" title="${k}" aria-label="${k}"></button>`).join('')}<button type="button" class="mini" data-sp="${path}" data-v="" title="Back to the default">${cur ? 'Clear' : 'Auto'}</button></div>`;
    const seg = (path, opts, cur) => `<div class="seg2" role="group">${opts.map(([v, l]) => `<button type="button" data-sp="${path}" data-v="${v}" aria-pressed="${(cur || '') === v}">${l}</button>`).join('')}</div>`;
    const H = L.hide || {}, show = (k, l) => `<label><input type="checkbox" data-hide="${k}"${H[k] ? '' : ' checked'}>${l}</label>`;
    const order = Array.isArray(L.order) && L.order.length === PARTS.length ? L.order : PARTS, oname = { feast: 'Feast', comms: 'Commemorations', notes: 'Notes and observances', birthdays: 'Birthdays' };
    const body = `<div class="tgt">${seg('_target', [['sel', 'Selected days'], ['all', 'Every day (default)']], tgt)}<p class="hint" style="margin-top:4px">${tgt === 'all' ? 'Sets the default for every date box; a day’s own style wins over it.' : ds.length ? `Changes apply to ${ds.length > 1 ? ds.length + ' selected days' : nice(ds[0])}. Shown: ${ds.length > 1 ? 'the focused day’s own style' : 'its own style'}; empty means the default.` : 'Select one or more days.'}</p></div>`
      + `<p class="sty-h">Box</p>${fontSel('box.font', g('box', 'font'))}<div class="sty-grid">${rng('box.size', 'Text size', 60, 180, 5, g('box', 'size'), '%', '100%')}${rng('box.lh', 'Line spacing', 0.9, 2, 0.05, g('box', 'lh'), '', 'auto')}${rng('box.ls', 'Letter spacing', -1, 3, 0.1, g('box', 'ls'), 'px', 'auto')}${rng('box.pad', 'Padding', 0, 16, 1, g('box', 'pad'), 'px', 'auto')}${rng('box.height', 'Minimum height', 60, 300, 5, g('box', 'height'), 'px', 'auto')}${rng('box.borderW', 'Border width', 1, 5, 1, g('box', 'borderW'), 'px', '2px')}</div>`
      + `<div class="row"><span class="hint">Align</span>${seg('box.align', [['', 'Auto'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['justify', 'Justify']], g('box', 'align'))}</div><div class="row"><span class="hint">Vertical</span>${seg('box.valign', [['', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], g('box', 'valign'))}</div>`
      + clr('box.bg', 'Background', g('box', 'bg')) + clr('box.border', 'Border', g('box', 'border'))
      + `<p class="sty-h">Feast name</p>${clr('feast.color', 'Colour', g('feast', 'color'))}<div class="sty-grid">${rng('feast.size', 'Size', 60, 200, 5, g('feast', 'size'), '%', '100%')}<label class="f">Case<select data-sp="feast.case">${[['', 'As the rank gives it'], ['none', 'As written'], ['upper', 'CAPITALS'], ['smallcaps', 'Small capitals']].map(([v, l]) => `<option value="${v}"${(g('feast', 'case') || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><div class="row">${seg('feast.weight', [['', 'Auto'], ['normal', 'Regular'], ['bold', 'Bold']], g('feast', 'weight'))}<label class="row" style="font-size:12.5px"><input type="checkbox" data-sp="feast.italic"${g('feast', 'italic') ? ' checked' : ''}> Italic</label></div>${fontSel('feast.font', g('feast', 'font'))}`
      + `<p class="sty-h">Commemorations</p>${clr('comms.color', 'Colour', g('comms', 'color'))}<div class="sty-grid">${rng('comms.size', 'Size', 60, 200, 5, g('comms', 'size'), '%', '100%')}<label class="row" style="font-size:12.5px;align-self:end"><input type="checkbox" data-sp="comms.italic"${g('comms', 'italic') === false ? '' : ' checked'}> Italic</label></div>`
      + `<p class="sty-h">Rank</p>${clr('rank.color', 'Colour', g('rank', 'color'))}${rng('rank.size', 'Size', 60, 200, 5, g('rank', 'size'), '%', '100%')}`
      + `<p class="sty-h">Day number</p>${clr('num.color', 'Colour', g('num', 'color'))}<div class="sty-grid">${rng('num.size', 'Size', 60, 250, 5, g('num', 'size'), '%', '100%')}<div class="f" style="font-size:12px;color:var(--muted)">Position${seg('num.pos', [['', 'Left'], ['center', 'Centre'], ['right', 'Right']], g('num', 'pos'))}</div></div>`
      + `<p class="sty-h">Notes and birthdays</p>${clr('notes.color', 'Colour', g('notes', 'color'))}${rng('notes.size', 'Size', 60, 200, 5, g('notes', 'size'), '%', '100%')}`
      + `<p class="sty-h">Show in the box</p><div class="checks">${show('icons', 'Icons')}${show('stars', 'Stars')}${show('rank', 'Rank')}${show('comms', 'Commemorations')}${show('deea', '“De ea” lines')}${show('notes', 'Notes')}${show('birthdays', 'Birthdays')}${show('count', 'Class count')}</div>`
      + `<p class="sty-h">Order of the lines</p><ul class="items">${order.map((k, i) => `<li><span>${oname[k]}</span><span class="row"><button type="button" class="mini" data-ord="${i}" data-dir="-1"${i ? '' : ' disabled'} aria-label="Move up">↑</button><button type="button" class="mini" data-ord="${i}" data-dir="1"${i < order.length - 1 ? '' : ' disabled'} aria-label="Move down">↓</button></span></li>`).join('')}</ul>`
      + `<p class="sty-h">Styles</p><div class="row"><button type="button" class="mini" data-do="sty-copy">Copy style</button><button type="button" class="mini" data-do="sty-paste"${CLIPSTYLE ? '' : ' disabled'}>Paste style</button><button type="button" class="mini" data-do="sty-save">Save as a preset</button><button type="button" class="mini" data-do="sty-reset">Reset${tgt === 'all' ? ' the default' : ''}</button></div>`
      + `<ul class="items">${E.styles.map(p => `<li><span>${esc(p.name)}</span><span class="row"><button type="button" class="mini" data-do="sty-apply" data-id="${p.id}">Apply</button><button type="button" class="mini" data-do="sty-del" data-id="${p.id}">Delete</button></span></li>`).join('') || '<li><span>No presets yet. Style a day, then “Save as a preset”.</span></li>'}</ul>`;
    return sec('style', 'Date box style', tgt === 'all' ? 'every day' : ds.length ? `${ds.length} day${ds.length > 1 ? 's' : ''}` : '', body);
  }
  function styleMenu() {
    return { label: 'Date box style', sub: [
      { label: 'Edit in the panel…', act: () => { UI.styleTarget = 'sel'; openPanel('style') } },
      { label: 'Copy style', act: () => { CLIPSTYLE = JSON.parse(JSON.stringify(styleOf(FOCUS))); toast('Style copied') } },
      { label: 'Paste style', disabled: !CLIPSTYLE, act: () => { UI.styleTarget = 'sel'; replaceStyle(CLIPSTYLE, 'Style pasted') } },
      { label: 'Apply a preset', disabled: !E.styles.length, sub: E.styles.map(p => ({ label: p.name, act: () => { UI.styleTarget = 'sel'; replaceStyle(p.style, 'Preset applied: ' + p.name) } })) },
      { label: 'Save as a preset…', act: savePreset },
      { label: 'Reset to the default style', act: () => { UI.styleTarget = 'sel'; replaceStyle(null, 'Style reset') } },
    ] };
  }
  function savePreset() {
    const d = FOCUS || styleDates()[0], own = UI.styleTarget === 'all' ? setting('dayStyle', {}) : (d && E.days[d] && E.days[d].style);
    if (!own || !Object.keys(own).length) { toast('This day has no style of its own to save'); return }
    ask({ title: 'Save the style as a preset', fields: [{ name: 'n', label: 'Name (e.g. House feast, Exam week)', required: true }] }).then(r => r && commit('Preset saved: ' + r.n, E => E.styles.push({ id: uid(), name: r.n, style: JSON.parse(JSON.stringify(own)) })));
  }
  $('panel').addEventListener('input', ev => { const t = ev.target; if (t.matches('input[type=range][data-sp]')) { const o = t.parentElement.querySelector('output'); if (o) o.textContent = t.value + (t.dataset.unit || '') } });
  $('panel').addEventListener('change', ev => {
    const t = ev.target;
    if (t.matches('[data-hide]')) { const L = levelStyle(), H = Object.assign({}, L.hide || {}); if (t.checked) delete H[t.dataset.hide]; else H[t.dataset.hide] = true; setStyle('hide', Object.keys(H).length ? H : undefined, 'Shown lines changed'); return }
    if (!t.matches('[data-sp]') || t.tagName === 'BUTTON') return;
    const path = t.dataset.sp;
    if (t.type === 'checkbox') { setStyle(path, path === 'comms.italic' ? (t.checked ? undefined : false) : (t.checked || undefined)); return }
    if (t.type === 'range') { setStyle(path, +t.value); return }
    setStyle(path, t.value || undefined);
  });
  $('panel').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.sp === '_target') { UI.styleTarget = b.dataset.v; saveUI(); renderPanel(); return }
    if (b.dataset.sp && b.dataset.v !== undefined) { setStyle(b.dataset.sp, b.dataset.v || undefined); return }
    if (b.dataset.ord !== undefined) { const L = levelStyle(), o = (Array.isArray(L.order) && L.order.length === PARTS.length ? L.order : PARTS).slice(), i = +b.dataset.ord, j = i + +b.dataset.dir;[o[i], o[j]] = [o[j], o[i]]; setStyle('order', o, 'Order changed'); return }
    switch (b.dataset.do) {
      case 'sty-copy': CLIPSTYLE = JSON.parse(JSON.stringify(styleTarget() === 'all' ? setting('dayStyle', {}) : styleOf(FOCUS || styleDates()[0]))); toast('Style copied'); renderPanel(); break;
      case 'sty-paste': replaceStyle(CLIPSTYLE, 'Style pasted'); break;
      case 'sty-save': savePreset(); break;
      case 'sty-reset': replaceStyle(null, styleTarget() === 'all' ? 'Default style cleared' : 'Style reset'); break;
      case 'sty-apply': { const p = E.styles.find(x => x.id === b.dataset.id); replaceStyle(p.style, 'Preset applied: ' + p.name); break }
      case 'sty-del': commit('Preset deleted', E => { E.styles = E.styles.filter(x => x.id !== b.dataset.id) }); break;
    }
  });

  /* ---------- edit panel ---------- */
  function openPanel(sec) { UI.panel = true; UI.open[sec] = true; if (TAB_OF[sec]) UI.ptab = TAB_OF[sec]; saveUI(); render().then(() => { const el = document.querySelector(`#panel details[data-sec="${sec}"]`); el && el.scrollIntoView({ block: 'nearest' }) }) }
  // the panel's three tabs; a section shows only in its own tab
  const PTABS = [['day', 'Day'], ['style', 'Style'], ['cal', 'Calendar']];
  const TAB_OF = { sel: 'day', feast: 'day', comms: 'day', mass: 'day', design: 'style', style: 'style', fonts: 'style', octaves: 'cal', periods: 'cal', people: 'cal', all: 'cal', settings: 'cal' };
  const ptab = () => PTABS.some(t => t[0] === UI.ptab) ? UI.ptab : 'day';
  function sec(id, title, count, body) { if (TAB_OF[id] && TAB_OF[id] !== ptab()) return ''; return `<details data-sec="${id}"${UI.open[id] ? ' open' : ''}><summary>${esc(title)}${count !== '' ? `<span class="c">${esc(count)}</span>` : ''}</summary><div class="pb">${body}</div></details>` }
  /* The Feast, Mass and Settings forms save as soon as a field changes, on Enter, and before the
     panel is drawn again (another day selected, a change arriving from elsewhere), so typing is
     never lost. Undo takes a change back. */
  const AUTOSAVE = { feast: 'feast-save', mass: 'mass-save', settings: 'settings-save' };
  let DIRTY = null;
  const autoSec = t => { const s = t.closest && t.closest('#panel details[data-sec]'); return s && AUTOSAVE[s.dataset.sec] && t.matches('input,select,textarea') ? s.dataset.sec : null };
  function flush() {
    if (!DIRTY) return;
    const s = document.querySelector(`#panel details[data-sec="${DIRTY}"]`), b = s && s.querySelector(`[data-do="${AUTOSAVE[DIRTY]}"]`);
    DIRTY = null; if (b) b.click();
  }
  $('panel').addEventListener('input', ev => { const k = autoSec(ev.target); if (k) DIRTY = k });
  // After a change, wait for the focus to settle (Tab to the next field) before saving and redrawing.
  // When the change came from pressing the pointer elsewhere, wait for that click to land first:
  // a redraw between press and release would swallow the click (on Revert, Add, …).
  let pressed = false;
  document.addEventListener('pointerdown', () => { pressed = true }, true);
  document.addEventListener('pointerup', () => { pressed = false; setTimeout(() => { const a = document.activeElement; if (!(a && autoSec(a))) flush() }) }, true);
  $('panel').addEventListener('change', ev => { const k = autoSec(ev.target); if (k) { DIRTY = k; if (!pressed) setTimeout(flush) } });
  $('panel').addEventListener('keydown', ev => { if (ev.key !== 'Enter' || !ev.target.matches('input:not([type=checkbox]):not([type=radio])')) return; const k = autoSec(ev.target); if (k) { ev.preventDefault(); DIRTY = k; flush() } });
  function renderPanel() {
    if (!CFG) return;
    flush();
    // keep the focus and caret in the same field when the panel is drawn again
    const a = document.activeElement, keep = a && a.id && $('panel').contains(a) ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null;
    const ds = selList(), one = ds.length === 1 ? ds[0] : (FOCUS && SEL.has(FOCUS) ? FOCUS : null), v = one ? dayView(one) : null, o = one ? (E.days[one] || {}) : {};
    const opt = (arr, cur) => arr.map(x => `<option${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('');
    let h = '';
    const rs = runs(ds);
    h += sec('sel', 'Selection', ds.length ? `${ds.length} day${ds.length > 1 ? 's' : ''}` : '', `<p class="hint">${ds.length ? esc(selSummary(ds)) : 'Nothing selected: click a day.'}</p>${rs.length > 1 ? `<ul class="items">${rs.slice(0, 40).map(([a, z]) => `<li><span>${a === z ? nice(a) : `${nice(a)} to ${nice(z)}`}</span><span class="row"><button type="button" class="mini" data-do="sel-go" data-d="${a}">Show</button><button type="button" class="mini" data-do="sel-drop" data-a="${a}" data-z="${z}" aria-label="Remove from the selection">✕</button></span></li>`).join('')}${rs.length > 40 ? `<li><span>and ${rs.length - 40} more</span></li>` : ''}</ul>` : ''}<div class="two"><label class="f">From<input type="date" id="ps-a" value="${ds[0] || ''}"></label><label class="f">To<input type="date" id="ps-b" value="${ds[ds.length - 1] || ''}"></label></div><div class="row"><button type="button" class="mini" data-do="sel-range">Select these dates</button><button type="button" class="mini" data-do="sel-add">Add them to the selection</button><button type="button" class="mini" data-do="sel-clear">Clear</button></div><p class="hint">Shift-click selects a range, Ctrl- or Cmd-click adds single days. <button type="button" class="linkish" data-do="keys">All keys (?)</button></p>`);
    h += sec('feast', 'Feast', one ? nice(one) : '', one ? `<label class="f">Name<input type="text" id="pf-name" value="${esc(v.name)}"></label>${o.name !== undefined && v.eng ? `<p class="eng">Engine: ${esc(v.eng.name)}</p>` : ''}<div class="two"><label class="f">Rank<input type="text" id="pf-rank" list="pf-ranks" value="${esc(v.rank)}"><datalist id="pf-ranks">${RANKS.map(r => `<option value="${esc(r)}">`).join('')}</datalist></label><label class="f"><span>Stars ${prov('D7')}</span><select id="pf-stars">${[0, 1, 2, 3].map(n => `<option value="${n}"${v.stars === n ? ' selected' : ''}>${n ? starStr(n) : 'None'}</option>`).join('')}</select></label></div><div class="two"><label class="f">Vestment colour<select id="pf-color">${opt(VESTMENTS, v.color)}</select></label><label class="f">Text colour<select id="pf-ink"><option value="">As the rank gives it</option>${PALETTE_INKS().map(([k]) => `<option${o.ink === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label></div><div class="two"><label class="f">Transfer to<input type="date" id="pf-to" value="${esc(o.transferTo || '')}"></label><label class="f"><span>Class ${prov('D10')}</span><select id="pf-class"><option value="">By the rules</option><option value="class"${o.classday === 'class' ? ' selected' : ''}>Class day</option><option value="free"${o.classday === 'free' ? ' selected' : ''}>Free day</option></select></label></div><div class="two"><label class="f"><span>Fast ${prov('D11')}</span><select id="pf-fast"><option value="">By the rules</option><option value="1"${o.fast === true ? ' selected' : ''}>Fast</option><option value="0"${o.fast === false ? ' selected' : ''}>No fast</option></select></label><label class="f">Abstinence<select id="pf-ab"><option value="">By the rules</option>${['none', 'partial', 'full'].map(k => `<option${o.abstinence === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label></div><label class="f">Note<textarea id="pf-note">${esc(o.note || '')}</textarea></label><label class="row" style="font-size:13px"><input type="checkbox" id="pf-sup"${o.suppress ? ' checked' : ''}> Suppressed</label><p class="hint">Changes are saved as you make them; Undo takes one back.</p><div class="row"><button type="button" data-do="feast-save" hidden></button><button type="button" class="btn" data-do="feast-revert"${E.days[one] ? '' : ' disabled'}>Revert to the engine’s day</button></div><p class="hint">The engine gives: ${esc(v.eng ? v.eng.name + ' · ' + v.eng.rank : 'nothing for this year')}</p>` : '<p class="hint">Select one day to edit its feast.</p>');
    h += designSection() + styleSection();
    h += sec('comms', 'Commemorations', one ? String(v.comms.length) : '', one ? `<ul class="items">${(o.comms || (v.eng ? v.eng.comms : [])).map((c, i, a) => `<li><span>${esc(c)}</span><span class="row"><button type="button" class="mini" data-do="cm-up" data-i="${i}"${i ? '' : ' disabled'} aria-label="Move up">↑</button><button type="button" class="mini" data-do="cm-down" data-i="${i}"${i < a.length - 1 ? '' : ' disabled'} aria-label="Move down">↓</button><button type="button" class="mini" data-do="cm-del" data-i="${i}" aria-label="Remove">✕</button></span></li>`).join('') || '<li><span>None</span></li>'}</ul><div class="row"><input type="text" id="pc-new" placeholder="Add a commemoration" style="flex:1"><button type="button" class="mini" data-do="cm-add">Add</button></div><p class="hint">Octave days added by your octaves appear on the calendar on top of this list.</p>` : '<p class="hint">Select one day.</p>');
    h += sec('octaves', 'Octaves', String(E.octaves.length), `<ul class="items">${E.octaves.map(oc => `<li><span>${esc(oc.name)}: ${nice(oc.start)} to ${nice(oc.end)}</span><span class="row"><button type="button" class="mini" data-do="oc-show" data-id="${oc.id}">Show</button><button type="button" class="mini" data-do="oc-del" data-id="${oc.id}">Remove</button></span></li>`).join('') || '<li><span>No octaves added. The engine’s own octaves are already in its days.</span></li>'}</ul>${one ? `<button type="button" class="mini" data-do="oc-add">Begin an octave on ${nice(one)}</button>` : ''}`);
    h += sec('mass', 'Mass', '', one ? `<div class="row"><label class="row" style="font-size:13px"><input type="checkbox" id="pm-gloria"${v.mass.gloria ? ' checked' : ''}> Gloria</label><label class="row" style="font-size:13px"><input type="checkbox" id="pm-credo"${v.mass.credo ? ' checked' : ''}> Credo</label></div><label class="f">Introit<input type="text" value="${esc(v.mass.introit || '')}" disabled></label><label class="f">Preface<input type="text" id="pm-pref" value="${esc(v.mass.preface || '')}"></label><label class="f">From a Common<input type="text" id="pm-common" value="${esc(v.mass.common || '')}"></label><button type="button" data-do="mass-save" hidden></button>` : '<p class="hint">Select one day.</p>');
    h += sec('periods', 'Periods and weekday rules', `${E.periods.length + E.rules.length}`, `<ul class="items">${E.periods.slice().sort((a, b) => a.start.localeCompare(b.start)).map(p => `<li><span><span class="swatch" style="background:${esc(p.fill || CFG.palette.bands[p.kind].fill)}"></span>${esc(p.label || CFG.palette.bands[p.kind].label)}: ${nice(p.start)} to ${nice(p.end)}</span><span class="row"><button type="button" class="mini" data-do="pe-show" data-id="${p.id}">Show</button><button type="button" class="mini" data-do="pe-del" data-id="${p.id}">Remove</button></span></li>`).join('')}${E.rules.map(r => `<li><span>Every ${WD_EN[r.weekday]} ${r.set === 'free' ? 'free' : 'a class day'}, ${nice(r.from)} to ${nice(r.to)}</span><button type="button" class="mini" data-do="ru-del" data-id="${r.id}">Remove</button></li>`).join('') || (E.periods.length ? '' : '<li><span>None yet.</span></li>')}</ul>${ds.length ? `<div class="two"><label class="f">Mark the selection as<select id="pp-kind">${Object.entries(CFG.palette.bands).map(([k, B]) => `<option value="${k}">${k} (“${esc(B.label)}”)</option>`).join('')}</select></label><label class="f">Label<input type="text" id="pp-label" placeholder="as the kind"></label></div><button type="button" class="mini" data-do="pe-add">${runs(ds).length > 1 ? `Add ${runs(ds).length} periods, one per stretch of days` : `Add period ${nice(ds[0])} to ${nice(ds[ds.length - 1])}`}</button>` : '<p class="hint">Select days to mark a vacation, free day, retreat, study days or exams.</p>'}`);
    h += sec('people', 'House observances and birthdays', `${E.birthdays.length} birthdays`, `<button type="button" class="btn" data-do="bd-add">Add a birthday${one ? ' on ' + nice(one) : ''}</button><ul class="items">${E.birthdays.slice().sort((a, b) => a.md.localeCompare(b.md)).map(b => `<li><span>${CAKE.replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} ${esc(b.name)}, ${b.yob} · ${+b.md.slice(3)} ${MONTHS_EN[+b.md.slice(0, 2) - 1]}</span><span class="row"><button type="button" class="mini" data-do="bd-edit" data-id="${b.id}">Edit</button><button type="button" class="mini" data-do="bd-del" data-id="${b.id}">Remove</button></span></li>`).join('')}</ul><p class="hint">Birthdays sit apart from the liturgy: they never change a feast. They are kept with the other edits, so everyone who opens the builder through the server sees them ${prov('D3')}.</p><ul class="items">${E.observances.map(ob => `<li><span>${esc(ob.text)} · ${ob.date ? nice(ob.date) : `every ${WD_EN[ob.weekday]}, ${nice(ob.from)} to ${nice(ob.to)}`}</span><button type="button" class="mini" data-do="ob-del" data-id="${ob.id}">Remove</button></li>`).join('')}</ul>`);
    const edits = Object.keys(E.days).sort();
    h += sec('all', 'All edits', String(edits.length), `<input type="text" id="pa-q" placeholder="Filter" value="${esc(UI.allq || '')}"><ul class="items">${edits.filter(d => !UI.allq || (d + JSON.stringify(E.days[d])).toLowerCase().includes(UI.allq.toLowerCase())).map(d => `<li><span><button type="button" class="mini" data-do="go" data-d="${d}">${d}</button> ${esc(Object.keys(E.days[d]).join(', '))}</span><button type="button" class="mini" data-do="revert" data-d="${d}">Revert</button></li>`).join('') || '<li><span>No day has been edited.</span></li>'}</ul>`);
    h += fontsSection();
    const cw = setting('classWeekdays', CFG.class_weekdays.days);
    h += sec('settings', 'Calendar settings', '', `<p class="dub">Base calendar: ${esc(CFG.calendar.base)} ${prov('D1')}. The engine data covers ${CFG.first_year}–${CFG.last_year}.</p><label class="f">Academic year begins (MM-DD)<input type="text" id="pg-start" value="${esc(setting('academicStart', CFG.academic_year_start))}" pattern="\\d\\d-\\d\\d"></label><div class="f" style="font-size:12px;color:var(--muted)">Class weekdays ${prov('D10')}<div class="row">${WD_EN.map((w, i) => `<label class="row" style="font-size:13px;color:var(--ink)"><input type="checkbox" data-cw="${i}"${cw.includes(i) ? ' checked' : ''}>${w.slice(0, 3)}</label>`).join('')}</div></div><label class="row" style="font-size:13px"><input type="checkbox" id="pg-bd"${setting('printBirthdays', CFG.print.include_birthdays) ? ' checked' : ''}> Print birthdays</label><button type="button" data-do="settings-save" hidden></button><hr style="border:0;border-top:1px solid var(--line);width:100%"><div class="row"><button type="button" class="btn" data-do="export">Export edits</button><button type="button" class="btn" data-do="import">Import edits</button><button type="button" class="btn danger" data-do="reset">Clear all edits</button></div><p class="hint">${DB && MODE === 'server' ? 'Edits are shared through the server with everyone who opens the builder. Export keeps a copy as a file.' : 'Edits are kept in this browser. Export them to keep a copy or to give them to someone else; served by web/server/server.py, they are shared.'}</p>`);
    const tabs = `<div class="ptabs" role="tablist" aria-label="Edit panel">${PTABS.map(([k, l]) => `<button type="button" role="tab" id="pt-${k}" data-ptab="${k}" aria-selected="${ptab() === k}" tabindex="${ptab() === k ? 0 : -1}">${l}</button>`).join('')}</div>`;
    $('panel-in').innerHTML = tabs + `<div role="tabpanel" aria-labelledby="pt-${ptab()}">${h}</div>`;
    if (keep) { const f = $(keep.id); if (f) { f.focus({ preventScroll: true }); try { if (keep.s != null) f.setSelectionRange(keep.s, keep.e) } catch (e) {} } }
  }
  $('panel').addEventListener('click', ev => { const t = ev.target.closest('[data-ptab]'); if (!t) return; flush(); UI.ptab = t.dataset.ptab; saveUI(); renderPanel(); const n = document.querySelector(`[data-ptab="${UI.ptab}"]`); n && n.focus() });
  $('panel').addEventListener('keydown', ev => {   // arrow keys move along the panel tabs
    const t = ev.target.closest('[data-ptab]'); if (!t || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
    ev.preventDefault(); const i = PTABS.findIndex(x => x[0] === t.dataset.ptab), n = PTABS.length;
    const j = ev.key === 'Home' ? 0 : ev.key === 'End' ? n - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + n) % n;
    flush(); UI.ptab = PTABS[j][0]; saveUI(); renderPanel(); document.querySelector(`[data-ptab="${UI.ptab}"]`).focus();
  });
  $('panel').addEventListener('toggle', ev => { const d = ev.target.closest('details[data-sec]'); if (d) { UI.open[d.dataset.sec] = d.open; saveUI() } }, true);
  $('panel').addEventListener('change', ev => {
    const t = ev.target;
    if (t.id === 'pt-pair') {
      if (t.value === 'custom') return;
      const p = FONTS.pairings.find(x => x.id === t.value);
      setFonts(p.id === 'default' ? { heading: '', body: '', ui: '' } : { heading: p.display, body: p.body, ui: p.ui }, 'Fonts: ' + p.name.split(' (')[0]);
    } else if (['pt-head', 'pt-body', 'pt-ui'].includes(t.id)) {
      const f = fontSel(); f[{ 'pt-head': 'heading', 'pt-body': 'body', 'pt-ui': 'ui' }[t.id]] = t.value; setFonts(f, 'Font changed');
    }
  });
  $('panel').addEventListener('change', ev => { if (ev.target.name === 'dz') setDesign(ev.target.value) });
  $('panel').addEventListener('input', ev => { if (ev.target.id === 'pa-q') { UI.allq = ev.target.value; const pos = ev.target.selectionStart; renderPanel(); const q = $('pa-q'); q.focus(); q.setSelectionRange(pos, pos) } });
  $('panel').addEventListener('click', ev => {
    const b = ev.target.closest('[data-do]'); if (!b) return;
    if (!/-save$/.test(b.dataset.do)) flush();   // typing first, then the action pressed
    const ds = selList(), one = ds.length === 1 ? ds[0] : (FOCUS && SEL.has(FOCUS) ? FOCUS : null), id = b.dataset.id;
    const val = i => ($(i) || {}).value;
    switch (b.dataset.do) {
      case 'keys': showKeys(); break;
      case 'sel-range': { const a = val('ps-a'), z = val('ps-b'); if (a && z) { UI.month = a.slice(0, 7); saveUI(); setSel(span(a, z), a); render() } break }
      case 'sel-clear': setSel([], null); break;
      case 'sel-add': { const a = val('ps-a'), z = val('ps-b'); if (a && z) setSel([...SEL, ...span(a, z)], a); break }
      case 'sel-go': focusDay(b.dataset.d, { keepSel: true }); break;
      case 'sel-drop': { const drop = new Set(span(b.dataset.a, b.dataset.z)); setSel([...SEL].filter(x => !drop.has(x))); break }
      case 'feast-save': commit('Saved', E => {
        const o = ov(one), e = eng(one) || {};
        const setIf = (k, x, base) => { if (x === base || x === '') delete o[k]; else o[k] = x };
        setIf('name', val('pf-name'), e.name); setIf('rank', val('pf-rank'), e.rank); setIf('color', val('pf-color'), e.color);
        setIf('ink', val('pf-ink'), ''); setIf('transferTo', val('pf-to'), ''); setIf('classday', val('pf-class'), ''); setIf('note', val('pf-note'), '');
        const st = +val('pf-stars'); if (st === (CFG.stars[rankKey(o.rank ?? e.rank)] || 0)) delete o.stars; else o.stars = st;
        const f = val('pf-fast'); if (f === '') delete o.fast; else o.fast = f === '1';
        const a = val('pf-ab'); if (a === '') delete o.abstinence; else o.abstinence = a;
        if ($('pf-sup').checked) o.suppress = true; else delete o.suppress;
      }); break;
      case 'feast-revert': commit('Reverted to the engine', E => { delete E.days[one] }); break;
      case 'cm-up': case 'cm-down': case 'cm-del': commit('Commemorations changed', E => {
        const o = ov(one), list = (o.comms || (eng(one)?.comms || [])).slice(), i = +b.dataset.i;
        if (b.dataset.do === 'cm-del') list.splice(i, 1); else { const j = b.dataset.do === 'cm-up' ? i - 1 : i + 1;[list[i], list[j]] = [list[j], list[i]] }
        o.comms = list;
      }); break;
      case 'cm-add': { const t = val('pc-new').trim(); if (t) commit('Commemoration added', E => { const o = ov(one); o.comms = (o.comms || (eng(one)?.comms || [])).concat(t) }); break }
      case 'oc-add': ask({ title: 'Octave beginning ' + nice(one), fields: [{ name: 'name', label: 'Octave of', value: dayView(one).name, required: true }, { name: 'days', label: 'Days (the feast included)', type: 'number', value: 8, min: 2, max: 8 }] }).then(r => r && commit('Octave added', E => E.octaves.push({ id: uid(), start: one, end: add(one, (+r.days || 8) - 1), name: r.name }))); break;
      case 'oc-show': { const oc = E.octaves.find(x => x.id === id); UI.month = oc.start.slice(0, 7); render().then(() => setSel(span(oc.start, oc.end), oc.start)); break }
      case 'oc-del': commit('Octave removed', E => { E.octaves = E.octaves.filter(x => x.id !== id) }); break;
      case 'mass-save': commit('Mass saved', E => { const o = ov(one), m = (eng(one) || {}).mass || {}; const g = $('pm-gloria').checked, c = $('pm-credo').checked, p = val('pm-pref'), cm = val('pm-common'); if (g === !!m.gloria) delete o.gloria; else o.gloria = g; if (c === !!m.credo) delete o.credo; else o.credo = c; if (p === (m.preface || '')) delete o.preface; else o.preface = p; if (cm) o.common = cm; else delete o.common }); break;
      case 'pe-add': { const k = val('pp-kind'), l = val('pp-label'), rs = runs(ds); commit(rs.length > 1 ? `${rs.length} periods added` : 'Period added', E => rs.forEach(([a, z]) => E.periods.push({ id: uid(), kind: k, label: l || CFG.palette.bands[k].label, start: a, end: z }))); break }
      case 'pe-show': { const p = E.periods.find(x => x.id === id); UI.month = p.start.slice(0, 7); render().then(() => setSel(span(p.start, p.end), p.start)); break }
      case 'pe-del': commit('Period removed', E => { E.periods = E.periods.filter(x => x.id !== id) }); break;
      case 'ru-del': commit('Rule removed', E => { E.rules = E.rules.filter(x => x.id !== id) }); break;
      case 'bd-add': birthdayDialog(one || TODAY); break;
      case 'bd-edit': { const bd = E.birthdays.find(x => x.id === id); birthdayDialog(`${yearOf(one || TODAY)}-${bd.md}`, bd); break }
      case 'bd-del': commit('Birthday removed', E => { E.birthdays = E.birthdays.filter(x => x.id !== id) }); break;
      case 'ob-del': commit('Observance removed', E => { E.observances = E.observances.filter(x => x.id !== id) }); break;
      case 'go': focusDay(b.dataset.d); break;
      case 'revert': commit('Reverted to the engine', E => { delete E.days[b.dataset.d] }); break;
      case 'settings-save': commit('Settings saved', E => {
        const st = val('pg-start'); if (/^\d\d-\d\d$/.test(st)) E.settings.academicStart = st;
        E.settings.classWeekdays = [...document.querySelectorAll('[data-cw]')].filter(x => x.checked).map(x => +x.dataset.cw);
        E.settings.printBirthdays = $('pg-bd').checked;
      }); break;
      case 'export': { const blob = new Blob([JSON.stringify(E, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `seminary-calendar-edits-${TODAY}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Edits exported'); break }
      case 'import': $('import-file').click(); break;
      case 'reset': ask({ title: 'Clear all edits?', fields: [{ name: 'ok', label: 'Type CLEAR to remove every edit, period and birthday (Undo can bring them back)', required: true }], submit: 'Clear', validate: v => v.ok !== 'CLEAR' ? 'Type CLEAR in capitals.' : null }).then(r => r && commit('All edits cleared', E0 => { Object.assign(E0, blank()) })); break;
    }
  });
  $('import-file').addEventListener('change', async ev => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j || j.v !== 1 || typeof j.days !== 'object') throw new Error('not a builder edits file'); commit('Edits imported', E0 => { Object.assign(E0, blank(), j) }) }
    catch (e) { toast('Could not import: ' + e.message) }
  });

  $('page').addEventListener('click', ev => {
    const mo = ev.target.closest('[data-month]'); if (mo && UI.view === 'year') { UI.month = mo.dataset.month; UI.view = 'grid'; saveUI(); render(); return }
    const g = ev.target.closest('.yd[data-go]'); if (g) { UI.month = g.dataset.go.slice(0, 7); UI.view = 'grid'; saveUI(); render().then(() => { setSel([g.dataset.go], g.dataset.go); focusDay(g.dataset.go) }) }
  });
  $('page').addEventListener('change', ev => { if (ev.target.id === 'only-ed') { UI.editedOnly = ev.target.checked; saveUI(); render().then(() => { const c = $('only-ed'); c && c.focus() }) } });
  $('selbar').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.month) { UI.month = b.dataset.month; saveUI(); render(); return }
    if (b.dataset.selact === 'clear') setSel([], null);
    if (b.dataset.selact === 'menu') { const r = b.getBoundingClientRect(); FOCUS = FOCUS && SEL.has(FOCUS) ? FOCUS : selList()[0]; openMenuFor('multi', r.left, r.bottom + 4) }
  });

  /* ---------- toolbar ---------- */
  function shiftMonth(n) { if (UI.view === 'year') n *= 12; shiftMonth0(n) }
  function shiftMonth0(n) { const [y, m] = UI.month.split('-').map(Number), t = y * 12 + (m - 1) + n; UI.month = `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; saveUI(); return Atelier.sand($('page'), () => render(), { instant: calm() }) }
  $('prev').addEventListener('click', () => shiftMonth(-1));
  $('next').addEventListener('click', () => shiftMonth(1));
  $('today').addEventListener('click', () => { const same = UI.month === TODAY.slice(0, 7); UI.month = TODAY.slice(0, 7); saveUI(); Atelier.sand($('page'), () => render(), { instant: calm() || same }).then(() => focusDay(TODAY)) });
  $('month-pick').addEventListener('change', ev => { if (ev.target.value) { UI.month = ev.target.value; saveUI(); render() } });
  const viewTo = v => { if (UI.view === v) return; UI.view = v; UI.viewChosen = true; saveUI(); Atelier.sand($('page'), () => render(), { instant: calm() }) };
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewTo(b.dataset.view)));
  $('dock').addEventListener('click', () => { UI.panel = true; UI.panelChosen = true; saveUI(); render().then(() => { const t = document.querySelector('[data-ptab][aria-selected="true"]'); t && t.focus() }) });
  $('panel-toggle').addEventListener('click', () => { UI.panelChosen = true; if (UI.panel) { Atelier.veil($('panel'), { instant: calm() }).then(() => { UI.panel = false; saveUI(); render() }) } else { UI.panel = true; saveUI(); render() } });
  $('find').addEventListener('click', () => openPalette(false)); if (/Mac|iPhone|iPad/.test(navigator.platform)) $('find').querySelector('kbd').textContent = '⌘K';
  $('undo').addEventListener('click', undo); $('redo').addEventListener('click', redo);
  $('print').addEventListener('click', () => { const v = UI.view; if (v !== 'grid') { UI.view = 'grid'; render().then(() => { window.print(); UI.view = v; render() }) } else window.print() });
  Feedback.ink($('panel-in'));
  let tt = null;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true }, 2600) }

  /* ---------- start ---------- */
  (async () => {
    try { const r = await fetch('config.json'); CFG = await r.json() }
    catch (e) { $('page').innerHTML = '<p>The builder could not load config.json. Open it through a web server (python3 -m http.server in web/).</p>'; return }
    try { const r = await fetch('fonts.json'); FONTS = r.ok ? await r.json() : null } catch (e) { FONTS = null }
    await loadDubia();
    if (!/^\d{4}-\d{2}$/.test(UI.month)) UI.month = TODAY.slice(0, 7);
    // on a phone, start in the list and with the panel closed, unless the person chose otherwise before
    if (matchMedia('(max-width: 700px)').matches) { if (!UI.viewChosen) UI.view = 'list'; if (!UI.panelChosen) UI.panel = false }
    await openStore();
    // #date=YYYY-MM-DD (from the IDE's Ordo) opens that month with the day selected
    const deep = () => { const m = location.hash.match(/date=(\d{4}-\d{2}-\d{2})/); if (m) { UI.month = m[1].slice(0, 7); saveUI(); render().then(() => { setSel([m[1]], m[1]); focusDay(m[1]) }); return true } return false };
    window.addEventListener('hashchange', deep);
    // the edit panel and the selection bar stick below the top bar, however tall it has wrapped
    new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', document.querySelector('.top').offsetHeight + 'px')).observe(document.querySelector('.top'));
    await render();
    // the list is a month long: open it at today
    if (!deep() && UI.view === 'list' && UI.month === TODAY.slice(0, 7)) { const t = document.querySelector('.list tr.today'); if (t && t.getBoundingClientRect().bottom > innerHeight) t.scrollIntoView({ block: 'center' }) }
  })();
  window.__builder = { get E() { return E }, get state() { return { DIRTY, missed, pending } }, dayView, fastRule, classCount, render };   // for tests
})();
