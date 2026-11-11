// Minimal Chrome DevTools Protocol driver — no npm dependencies.
// Launches headless Chromium, opens a page, and exposes eval/click helpers.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME =
  '/home/dinesh/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome';

export async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'cdp-'));
  const proc = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=9222',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--window-size=1400,900',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  // Wait for the debugging endpoint to come up.
  let wsUrl = null;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try {
      const res = await fetch('http://127.0.0.1:9222/json/version');
      const json = await res.json();
      wsUrl = json.webSocketDebuggerUrl;
      if (wsUrl) break;
    } catch {
      /* not up yet */
    }
  }
  if (!wsUrl) {
    proc.kill();
    throw new Error('Chromium debugging endpoint never came up');
  }

  const browser = await connect(wsUrl);

  // Open a fresh tab and attach to it.
  const targetRes = await fetch(
    'http://127.0.0.1:9222/json/new?about:blank',
    { method: 'PUT' }
  );
  const target = await targetRes.json();
  const page = await connect(target.webSocketDebuggerUrl);
  page.targetId = target.id;

  const close = async () => {
    try {
      page.ws.close();
      browser.ws.close();
    } catch {
      /* ignore */
    }
    proc.kill();
    await new Promise((r) => setTimeout(r, 300));
    rmSync(profile, { recursive: true, force: true });
  };

  return { page, close };
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    const listeners = [];
    let id = 0;

    ws.addEventListener('open', () =>
      resolve({
        ws,
        send(method, params = {}) {
          const msgId = ++id;
          return new Promise((res, rej) => {
            pending.set(msgId, { res, rej });
            ws.send(JSON.stringify({ id: msgId, method, params }));
          });
        },
        on(fn) {
          listeners.push(fn);
        },
      })
    );

    ws.addEventListener('error', reject);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(`${msg.error.message} (${msg.method})`));
        else res(msg.result);
      } else {
        listeners.forEach((fn) => fn(msg));
      }
    });
  });
}

/** Evaluate an expression in the page and return its JSON value. */
export async function evaluate(page, expression) {
  const result = await page.send('Runtime.evaluate', {
    expression: `(() => { ${expression} })()`,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(
      'Page exception: ' +
        (result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text)
    );
  }
  return result.result.value;
}

/**
 * Evaluate an expression that is allowed to use `await` at the top level.
 *
 * `evaluate` wraps the body in a plain arrow function, so `await` is a syntax
 * error there. This variant wraps it in an async IIFE instead.
 */
export async function evaluateAsync(page, expression) {
  const result = await page.send('Runtime.evaluate', {
    expression: `(async () => { ${expression} })()`,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(
      'Page exception: ' +
        (result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text)
    );
  }
  return result.result.value;
}

/** Capture a PNG screenshot of the current viewport. */
export async function screenshot(page) {
  const { data } = await page.send('Page.captureScreenshot', {
    format: 'png',
  });
  return Buffer.from(data, 'base64');
}

/** Navigate and wait for the app to finish mounting. */
export async function goto(page, url, waitSelector) {
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Page.navigate', { url });
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 200));
    try {
      const ready = await evaluate(
        page,
        `return document.readyState === 'complete' && !!document.querySelector('${waitSelector}')`
      );
      if (ready) return;
    } catch {
      /* page still loading */
    }
  }
  throw new Error(`Timed out waiting for ${waitSelector} at ${url}`);
}

/** Capture a console error message, if one arrives within the window. */
export function watchConsoleErrors(page, onError) {
  page.on((msg) => {
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      onError(
        msg.params.args
          .map((a) => a.value ?? a.description ?? a.type)
          .join(' ')
      );
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      onError(
        msg.params.exceptionDetails.exception?.description ||
          msg.params.exceptionDetails.text
      );
    }
  });
}
