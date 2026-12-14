"""Check timeout/exception restoration and fail-closed restore errors on owned scratch D1."""
import os
from pathlib import Path
import subprocess
import sys

os.umask(0o077)
root = Path(__file__).resolve().parents[2]
assert (root / '.git').is_file(), 'Run from an isolated Git worktree'
# The empty-environment harness owns all databases, outputs and cleanup.
raise SystemExit(subprocess.run([
    'bun', '--no-env-file', 'run', 'test:clerk-mock-proof', '--',
    '--publication-check', *sys.argv[1:],
], cwd=root).returncode)
