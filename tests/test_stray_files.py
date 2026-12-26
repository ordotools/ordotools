import subprocess
from pathlib import Path

ROOT = Path(__file__).parent.parent
STRAYS = ["]", "ordotools/.fuse_hidden0000000000000001"]


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def test_no_stray_file_is_tracked():
    tracked = git("ls-files", "-z").stdout.split("\0")
    assert "TODO.md" in tracked
    assert [p for p in tracked if p == "]" or "/.fuse_hidden" in p] == []


def test_stray_files_are_ignored():
    ignored = git("check-ignore", "--no-index", *STRAYS).stdout.splitlines()
    assert ignored == STRAYS
