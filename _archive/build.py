#!/usr/bin/env python3
"""Build and locally serve the explicitly supplied public Git editions."""
import argparse
import functools
import http.server
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
REQUIRED = ('main', '2004', '2022', '2024', '2025', '2026')
AUTHOR = 'parzi'
EMAIL = 'me@parzi.dev'


def git(repo, *args, data=None, env=None):
    result = subprocess.run(['git', '--git-dir=' + str(repo), *args], input=data,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            env=env, check=True)
    return result.stdout


def clean_env():
    # Ambient repository/index/config overrides must never select the real repo.
    env = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
    env.update(GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull,
               GIT_AUTHOR_NAME=AUTHOR, GIT_AUTHOR_EMAIL=EMAIL,
               GIT_COMMITTER_NAME=AUTHOR, GIT_COMMITTER_EMAIL=EMAIL,
               LC_ALL='C', TZ='UTC')
    return env


def tree(repo, files, env):
    root = {}
    for path, content in sorted(files.items()):
        if not isinstance(path, str) or not isinstance(content, bytes):
            raise ValueError('Edition files must map relative paths to bytes')
        parts = PurePosixPath(path).parts
        if (not parts or path != '/'.join(parts) or any(p.casefold() in ('.', '..', '.git') for p in parts)
                or path.startswith('/') or '\\' in path or '\x00' in path):
            raise ValueError('Unsafe archive path: ' + repr(path))
        directory = root
        for part in parts[:-1]:
            directory = directory.setdefault(part, {})
            if not isinstance(directory, dict):
                raise ValueError('Conflicting archive paths')
        if parts[-1] in directory:
            raise ValueError('Conflicting archive paths')
        directory[parts[-1]] = content

    def write(directory):
        entries = []
        for name, value in sorted(directory.items()):
            if isinstance(value, dict):
                mode, kind, oid = '040000', 'tree', write(value)
            else:
                mode, kind = '100644', 'blob'
                oid = git(repo, 'hash-object', '-w', '--stdin', data=value, env=env).decode().strip()
            entries.append((mode + ' ' + kind + ' ' + oid + '\t' + name).encode() + b'\0')
        return git(repo, 'mktree', '-z', data=b''.join(entries), env=env).decode().strip()
    return write(root)


def build(editions, destination=ROOT / 'dist'):
    if not isinstance(editions, dict) or not set(REQUIRED).issubset(editions):
        raise ValueError('Missing required editions')
    if set(editions) - set(REQUIRED) - {'sketch'}:
        raise ValueError('Unsupported archive branch')
    env = clean_env()
    with tempfile.TemporaryDirectory(prefix='parzi-archive-') as temporary:
        repo = Path(temporary) / 'repository'
        git(repo, 'init', '--bare', '--object-format=sha1', str(repo), env=env)
        commits = {}
        order = ['2004', '2022', '2024', '2025', '2026', 'main']
        if 'sketch' in editions:
            order.append('sketch')
        previous = None
        for branch in order:
            date, message, files = editions[branch]
            if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
                raise ValueError('Edition dates must be YYYY-MM-DD')
            from datetime import date as calendar_date
            calendar_date.fromisoformat(date)
            if branch == '2004' and not date.startswith('2026-'):
                raise ValueError('The 2004 reimagining must use its actual 2026 creation date')
            if not isinstance(message, str) or not message.strip() or '\x00' in message:
                raise ValueError('Edition message must be nonempty text')
            stamp = date + 'T12:00:00+00:00'
            commit_env = dict(env, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp)
            args = ['commit-tree', tree(repo, files, env)]
            if previous and branch not in ('2004', '2022', 'sketch'):
                args += ['-p', previous]
            oid = git(repo, *args, data=(message.rstrip() + '\n').encode(), env=commit_env).decode().strip()
            commits[branch] = oid
            git(repo, 'update-ref', 'refs/heads/' + branch, oid, env=env)
            if branch != '2004':
                previous = oid
        git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main', env=env)
        packdir = Path(temporary) / 'packed'
        packdir.mkdir()
        digest = git(repo, 'pack-objects', '--all', '--threads=1', '--window=10', '--depth=50', str(packdir / 'pack'), env=env).decode().strip()
        staged = Path(temporary) / 'public'
        (staged / 'objects/pack').mkdir(parents=True)
        (staged / 'objects/info').mkdir()
        (staged / 'info').mkdir()
        packname = 'pack-' + digest + '.pack'
        for suffix in ('.pack', '.idx'):
            shutil.copyfile(packdir / ('pack-' + digest + suffix), staged / 'objects/pack' / ('pack-' + digest + suffix))
        (staged / 'HEAD').write_bytes(b'ref: refs/heads/main\n')
        (staged / 'info/refs').write_text(''.join(oid + '\trefs/heads/' + branch + '\n' for branch, oid in sorted(commits.items())), encoding='ascii')
        (staged / 'objects/info/packs').write_text('P ' + packname + '\n\n', encoding='ascii')
        destination = Path(destination)
        if destination.exists():
            if destination.is_symlink():
                raise ValueError('Output cannot be a symlink')
            shutil.rmtree(destination)
        shutil.copytree(staged, destination)
    return commits


class ArchiveHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if not (path in ('/HEAD', '/info/refs', '/objects/info/packs') or
                re.fullmatch(r'/objects/pack/pack-[0-9a-f]{40}\.(?:pack|idx)', path)):
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        self.do_GET()

    def copyfile(self, source, outputfile):
        if self.command != 'HEAD':
            super().copyfile(source, outputfile)

    def guess_type(self, path):
        if str(path).endswith('.pack'):
            return 'application/x-git-packed-objects'
        if str(path).endswith('.idx'):
            return 'application/x-git-packed-objects-toc'
        return 'text/plain; charset=utf-8'

    def log_message(self, format, *args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--serve', action='store_true')
    args = parser.parse_args()
    if args.serve:
        if not (ROOT / 'dist/HEAD').is_file():
            parser.error('Build the archive before serving it')
        handler = functools.partial(ArchiveHandler, directory=str(ROOT / 'dist'))
        with http.server.ThreadingHTTPServer(('127.0.0.1', 8796), handler) as server:
            print('Archive: http://127.0.0.1:8796', flush=True)
            server.serve_forever()
    else:
        from editions import editions
        build(editions())
        print('Built public Git archive.')


if __name__ == '__main__':
    main()
