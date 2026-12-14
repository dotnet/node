'use strict';
const common = require('../common');
if (!common.hasCrypto)
  common.skip('missing crypto');

const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const { test } = require('node:test');
const { download } = require('../../deps/npm/node_modules/node-gyp/lib/download');

test('node-gyp downloads use built-in fetch and retain retries', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch');
  let requests = 0;
  const server = http.createServer(common.mustCall((req, res) => {
    assert.strictEqual(req.headers['user-agent'],
                       `node-gyp vtest (node ${process.version})`);
    if (++requests === 1) {
      res.writeHead(503, { 'Retry-After': '0' });
      res.end();
    } else {
      res.end('node-gyp download');
    }
  }, 2));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    for (const call of fetch.mock.calls) {
      await call.arguments[1].dispatcher.close();
    }
  });

  const url = `http://127.0.0.1:${server.address().port}/headers.tar.gz`;
  const response = await download({
    version: 'test',
    opts: { noproxy: '*' },
  }, url);

  assert.strictEqual(response.status, 200);
  assert.strictEqual(response.url, url);
  assert.strictEqual(await response.text(), 'node-gyp download');
  assert.strictEqual(fetch.mock.callCount(), 1);
});
