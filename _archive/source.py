"""Only read pinned public source material, never the working tree or its metadata."""
from pathlib import Path
from subprocess import check_output

ROOT = Path(__file__).resolve().parent.parent
REVISIONS = {
    '874d9fb': '874d9fb942337fa49163f869e60e79e7a80a9462',
    'ce79645': 'ce796457738c2fef8d6d7afd1c1bdfcbe5d58c7d',
    'c170533': 'c17053378751b4593ea543d2f5a1c5f776104cc9',
    'c370ded': 'c370ded13ff8caddb785255cd514c05c0b2d3516',
    '2ed0271': '2ed0271de47289f7b1b892fa8ee10387bbc7effe',
    '7c7143e': '7c7143e359c0a2b508530a1d1e2730f15d35e561',
    '40e3e4d': '40e3e4d7122119c99306b717f5813f9dadbd48ce',
}


def read(ref, path):
    commit = REVISIONS.get(ref[:7])
    if not commit or ref not in (commit, commit[:7]) or path.startswith('/') or '..' in path.split('/'):
        raise ValueError('Unrecognized archive source')
    return check_output(['git', 'cat-file', 'blob', f'{commit}:{path}'], cwd=ROOT)
