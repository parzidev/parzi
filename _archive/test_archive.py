import functools
import http.server
from pathlib import Path
import subprocess
import shutil
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from build import ArchiveHandler, build, clean_env


def fixture():
    return {branch: ('2026-12-16' if branch in ('main', '2004', 'sketch') else branch + '-01-01',
                     'Public ' + branch, {'index.html': ('<p>' + branch + '</p>').encode(),
                                        'assets/name.txt': b'parzi\n'})
            for branch in ('main', '2004', '2022', '2024', '2025', '2026', 'sketch')}


class ArchiveTest(unittest.TestCase):
    def test_deterministic_clone_checkout_history_and_public_files(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            first, second = root / 'first', root / 'second'
            editions = fixture()
            editions['sketch'] = ('2026-12-16', 'Public sketch', {'index.html': b'sketch'})
            refs = build(editions, first)
            self.assertEqual(refs, build(editions, second))
            files = {str(p.relative_to(first)): p.read_bytes() for p in first.rglob('*') if p.is_file()}
            self.assertEqual(files, {str(p.relative_to(second)): p.read_bytes() for p in second.rglob('*') if p.is_file()})
            self.assertEqual(len(files), 5)
            self.assertTrue(all(not p.is_symlink() for p in first.rglob('*')))
            self.assertNotIn('config', files)
            self.assertEqual(files['HEAD'], b'ref: refs/heads/main\n')
            handler = functools.partial(ArchiveHandler, directory=str(first))
            server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                url = 'http://127.0.0.1:' + str(server.server_port)
                with urlopen(url + '/info/refs?service=git-upload-pack') as response:
                    self.assertTrue(response.headers['Content-Type'].startswith('text/plain'))
                    self.assertIn(b'refs/heads/main', response.read())
                for path in ('/', '/config', '/.git/config', '/objects/pack/', '/%2e%2e/config'):
                    with self.assertRaises(HTTPError) as raised:
                        urlopen(url + path)
                    self.assertEqual(raised.exception.code, 404)
                with self.assertRaises(HTTPError):
                    urlopen(Request(url + '/HEAD', data=b'write', method='POST'))
                clone = root / 'clone'
                def run(*args):
                    return subprocess.check_output(['git', '-C', str(clone), *args], stderr=subprocess.STDOUT, env=clean_env()).decode().strip()
                subprocess.run(['git', 'clone', url, str(clone)], check=True, capture_output=True, env=clean_env())
                self.assertEqual(run('symbolic-ref', '--short', 'HEAD'), 'main')
                run('fsck', '--full')
                self.assertEqual(run('rev-list', '--count', 'main'), '5')
                for branch, oid in refs.items():
                    run('checkout', branch)
                    self.assertEqual(run('rev-parse', 'HEAD'), oid)
                run('checkout', '2004')
                self.assertEqual((clone / 'index.html').read_bytes(), b'<p>2004</p>')
                self.assertEqual(run('rev-list', '--count', 'HEAD'), '1')
                self.assertEqual(run('show', '-s', '--format=%an <%ae>|%as', 'HEAD'), 'parzi <me@parzi.dev>|2026-12-16')
                self.assertEqual(run('rev-parse', 'origin/2026'), run('rev-parse', 'main^'))
            finally:
                server.shutdown()
                server.server_close()
                thread.join()

    @unittest.skipUnless(shutil.which('node'), 'Node unavailable for Worker check')
    def test_worker_asset_queries_probes_and_read_only_routes(self):
        subprocess.run(['node', '--input-type=module', '-e', r"""
            import assert from 'node:assert/strict';
            import worker from './worker.mjs';
            let assetRequest;
            let forwarded = false;
            globalThis.fetch = async () => { forwarded = true; return new Response('origin'); };
            const env = { ASSETS: { fetch: async request => { assetRequest = request; return new Response('public'); } } };
            const request = (path, method = 'GET') => new Request('https://parzi.dev' + path, {method});
            let result = await worker.fetch(request('/info/refs?service=git-upload-pack'), env);
            assert.equal(new URL(assetRequest.url).search, '');
            assert.equal(result.headers.get('Content-Type'), 'text/plain; charset=utf-8');
            result = await worker.fetch(request('/HEAD', 'POST'), env);
            assert.equal(result.status, 405);
            for (const path of ['/objects/info/alternates', '/objects/info/http-alternates', '/objects/ab/' + 'c'.repeat(38)]) {
                result = await worker.fetch(request(path), env);
                assert.equal(result.status, 404);
                assert.equal(forwarded, false);
            }
            result = await worker.fetch(request('/objects/pack/pack-' + 'a'.repeat(40) + '.pack'), env);
            assert.equal(result.headers.get('Content-Type'), 'application/x-git-packed-objects');
            await worker.fetch(request('/unrelated'), env);
            assert.equal(forwarded, true);
        """], cwd=Path(__file__).resolve().parent, check=True)

    def test_rejects_unsafe_files_and_false_reimagining_date(self):
        with tempfile.TemporaryDirectory() as temporary:
            for path in ('../secret', '/absolute', '.git/config', 'a/../../secret', 'a\\secret'):
                editions = fixture()
                editions['main'] = ('2026-12-16', 'Public main', {path: b'x'})
                with self.assertRaises(ValueError):
                    build(editions, Path(temporary) / 'dist')
            editions = fixture()
            editions['2004'] = ('2004-01-01', 'Reimagining', {'index.html': b'x'})
            with self.assertRaises(ValueError):
                build(editions, Path(temporary) / 'dist')


if __name__ == '__main__':
    unittest.main()
