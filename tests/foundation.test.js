import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

import { createApp } from '../backend/src/app.js';

import { createFileStorage } from '../backend/src/config/file-storage.js';

async function temporaryDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'freshmeat-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('Express health endpoint returns JSON from an ephemeral port', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, 'listening');

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('Vite transforms and React renders the application shell', async (t) => {
  const vite = await createServer({ configFile: 'frontend/vite.config.js', server: { middlewareMode: true } });
  t.after(() => vite.close());
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');

  assert.match(renderToStaticMarkup(createElement(App)), /<h1>Freshmeat<\/h1>/);
});


test('local file storage round-trips bytes and rejects non-storage paths', async (t) => {
  const storage = createFileStorage(join(await temporaryDirectory(t), 'files'));
  const bytes = Buffer.from([0, 10, 255]);
  const key = await storage.put(bytes);

  assert.deepEqual(await storage.read(key), bytes);
  await assert.rejects(storage.read('../private'), /Invalid file storage key/);
  await storage.remove(key);
  await storage.remove(key);
  await assert.rejects(storage.read(key), { code: 'ENOENT' });
});
