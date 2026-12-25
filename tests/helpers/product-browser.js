import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { constants } from 'node:fs';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export async function findProductBrowser() {
  if (process.env.PRODUCT_BROWSER_PATH) {
    const explicit = resolve(process.env.PRODUCT_BROWSER_PATH);
    await access(explicit, constants.X_OK);
    return explicit;
  }

  const windows = process.platform === 'win32';
  const names = windows ? ['chrome.exe', 'chromium.exe', 'msedge.exe'] : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable'];
  const candidates = (process.env.PATH ?? '').split(delimiter).filter(Boolean)
    .flatMap((dir) => names.map((name) => join(dir.replace(/^"|"$/g, ''), name)));
  if (windows) {
    for (const dir of [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean)) {
      candidates.push(join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'), join(dir, 'Chromium', 'Application', 'chrome.exe'), join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push(...['Google Chrome', 'Chromium', 'Microsoft Edge'].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`));
  }
  for (const candidate of new Set(candidates)) {
    try {
      const absolute = resolve(candidate);
      await access(absolute, constants.X_OK);
      return absolute;
    } catch {
      // Continue through PATH and standard installation locations.
    }
  }
  throw new Error('No Chromium executable found. Set PRODUCT_BROWSER_PATH to Chrome, Chromium, or Edge.');
}

function debuggerEndpoint(child) {
  return new Promise((resolveEndpoint, reject) => {
    let output = '';
    const timer = setTimeout(() => finish(Error(`Chromium CDP startup timed out.\n${output}`)), 12_000);
    const exited = (code) => finish(Error(`Chromium exited before opening CDP (code ${code}).\n${output}`));
    const onData = (chunk) => {
      output = (output + chunk).slice(-8_000);
      const url = output.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+)/)?.[1];
      if (url) finish(null, url);
    };
    function finish(error, url) {
      clearTimeout(timer);
      child.off('error', finish).off('exit', exited);
      child.stderr.off('data', onData);
      if (error) reject(error);
      else resolveEndpoint(url);
    }
    child.once('error', finish).once('exit', exited);
    child.stderr.setEncoding('utf8').on('data', onData);
  });
}

export async function runProductBrowser(executable, url, run) {
  const profile = await mkdtemp(join(tmpdir(), 'freshmeat-product-browser-'));
  let child;
  let closed;
  let socket;
  try {
    child = spawn(executable, [
      '--headless=new', '--no-first-run', '--disable-gpu', '--disable-background-networking',
      '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
      `--user-data-dir=${profile}`, 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    closed = once(child, 'close').catch(() => {});
    socket = new WebSocket(await debuggerEndpoint(child));
    // Avoid blocking the Chromium process on a full stderr pipe after startup.
    child.stderr.resume();
    await once(socket, 'open', { signal: AbortSignal.timeout(10_000) });

    const events = new EventEmitter();
    let id = 0;
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      events.emit(message.id ? `reply:${message.id}` : `${message.sessionId}:${message.method}`, message);
    });
    const command = async (method, params = {}, sessionId) => {
      const replyId = ++id;
      const reply = once(events, `reply:${replyId}`, { signal: AbortSignal.timeout(12_000) });
      socket.send(JSON.stringify({ id: replyId, method, params, sessionId }));
      const [{ result, error }] = await reply;
      if (error) throw Error(`${method}: ${error.message}`);
      return result;
    };

    await run(async (journey) => {
      const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
      try {
        const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
        const page = (method, params) => command(method, params, sessionId);
        await page('Page.enable');
        const [, navigation] = await Promise.all([
          once(events, `${sessionId}:Page.loadEventFired`, { signal: AbortSignal.timeout(12_000) }),
          page('Page.navigate', { url }),
        ]);
        if (navigation.errorText) throw Error(`Could not load Product test page: ${navigation.errorText}`);
        return await journey(async (expression) => {
          const { result, exceptionDetails } = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
          if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
          return result.value;
        });
      } finally {
        await command('Target.closeTarget', { targetId });
      }
    });
  } finally {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ id: 9999, method: 'Browser.close' }));
      await Promise.race([closed, delay(1500, undefined, { ref: false })]);
    }
    socket?.close();
    if (child && child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
    await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
  }
}
