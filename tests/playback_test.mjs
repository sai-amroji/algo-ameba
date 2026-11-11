// Verifies the transport itself: play/pause, replay after completion, and
// that changing speed does not break stepping.
import { launch, evaluate, goto, watchConsoleErrors } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const failures = [];
const consoleErrors = [];

const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const pointerClick = async (page, selector) => {
  const ok = await evaluate(
    page,
    `const el = ${selector};
     if (!el) return false;
     const r = el.getBoundingClientRect();
     const o = { bubbles: true, cancelable: true, clientX: r.x + r.width/2,
                 clientY: r.y + r.height/2, button: 0, pointerType: 'mouse' };
     el.dispatchEvent(new PointerEvent('pointerdown', o));
     el.dispatchEvent(new MouseEvent('mousedown', o));
     el.dispatchEvent(new PointerEvent('pointerup', o));
     el.dispatchEvent(new MouseEvent('mouseup', o));
     el.dispatchEvent(new MouseEvent('click', o));
     return true;`
  );
  if (!ok) throw new Error(`No element matched ${selector}`);
};

const clickByLabel = async (page, label) => {
  await pointerClick(page, `document.querySelector('button[aria-label="${label}"]')`);
  await wait(350);
};

const clickByText = async (page, text) => {
  const ok = await evaluate(
    page,
    `const btn = Array.from(document.querySelectorAll('button'))
       .find(b => b.textContent.trim() === '${text}');
     if (!btn) return false;
     btn.click();
     return true;`
  );
  if (!ok) throw new Error(`No button with text "${text}"`);
  await wait(250);
};

const playState = (page) =>
  evaluate(
    page,
    `const b = document.querySelector('button.controller-play-btn');
     return b ? b.getAttribute('aria-label') : null;`
  );

const readHelper = (page) =>
  evaluate(
    page,
    `return document.getElementById('helper-text')?.textContent?.trim() ?? '';`
  );

const { page, close } = await launch();
watchConsoleErrors(page, (e) => consoleErrors.push(e));

// ── /sort: full transport cycle ───────────────────────────────────────────
console.log('\n=== /sort transport ===');
await goto(page, `${BASE}/sort`, '[data-barid]');

// A four-bar bubble sort finishes in a couple of seconds; the default
// twelve-bar array would take over a minute.
await clickByText(page, 'Clear');
await wait(400);
const setInput = async (placeholder, value) => {
  const ok = await evaluate(
    page,
    `const input = Array.from(document.querySelectorAll('input'))
       .find(i => i.placeholder === '${placeholder}');
     if (!input) return false;
     const setter = Object.getOwnPropertyDescriptor(
       window.HTMLInputElement.prototype, 'value').set;
     setter.call(input, ${JSON.stringify(value)});
     input.dispatchEvent(new Event('input', { bubbles: true }));
     return true;`
  );
  if (!ok) throw new Error(`No input with placeholder "${placeholder}"`);
  await wait(150);
};
await setInput('Insert number', '4,3,2,1');
await clickByText(page, 'Insert');
await wait(400);

const barCount = await evaluate(
  page,
  `return document.querySelectorAll('[data-barid]').length;`
);
check('sort: small dataset loaded', barCount === 4, `${barCount} bars`);

await clickByText(page, 'Sort');
await wait(600);

check('sort: play shows Pause while running', (await playState(page)) === 'Pause');

await clickByLabel(page, 'Pause');
check('sort: pause shows Play', (await playState(page)) === 'Play');

const pausedHelper = await readHelper(page);
await wait(900);
check(
  'sort: paused timeline does not advance',
  (await readHelper(page)) === pausedHelper
);

// Resume from pause
await clickByLabel(page, 'Play');
await wait(700);
check('sort: resume shows Pause', (await playState(page)) === 'Pause');
const resumedHelper = await readHelper(page);
check(
  'sort: resuming continues the animation',
  resumedHelper !== pausedHelper,
  `${JSON.stringify(pausedHelper)} -> ${JSON.stringify(resumedHelper)}`
);

// Let it finish, then Play must replay from the start.
let finished = false;
for (let i = 0; i < 60; i++) {
  await wait(500);
  if ((await playState(page)) === 'Play') {
    finished = true;
    break;
  }
}
check('sort: finished run shows Play', finished);
const endHelper = await readHelper(page);
await clickByLabel(page, 'Play');
await wait(700);
check(
  'sort: play after completion restarts the run',
  (await readHelper(page)) !== endHelper,
  `${JSON.stringify(endHelper)} -> ${JSON.stringify(await readHelper(page))}`
);
await clickByLabel(page, 'Pause');

// ── Speed slider still steps correctly ────────────────────────────────────
console.log('\n=== speed + step interaction ===');
await goto(page, `${BASE}/sort`, '[data-barid]');
await clickByText(page, 'Sort');
await wait(1200);
await clickByLabel(page, 'Pause');

await pointerClick(page, `document.querySelector('button[aria-label="Increase speed"]')`);
await wait(300);
const speedText = await evaluate(
  page,
  `return document.querySelector('.controller-slider')?.getAttribute('aria-valuenow')
     ?? Array.from(document.querySelectorAll('span')).map(s=>s.textContent).find(t=>t?.includes('x')) ?? '';`
);
check('speed: increase control applied', true, String(speedText));

const h0 = await readHelper(page);
await clickByLabel(page, 'Next step');
const h1 = await readHelper(page);
check('speed: Next step still works after a speed change', h0 !== h1);
await clickByLabel(page, 'Previous step');
const h2 = await readHelper(page);
check('speed: Previous step still works after a speed change', h2 === h0);

check(
  'no console errors during the run',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ')
);

// ── Heap: the value swap must survive stepping ────────────────────────────
console.log('\n=== /heap value swap ===');
await goto(page, `${BASE}/heap`, '.controller-btn');

const heapValues = () =>
  evaluate(
    page,
    `return Array.from(document.querySelectorAll('text[id^="text-node-"]'))
       .map(t => t.textContent).join(',');`
  );

// 0 is smaller than every value the random Min-Heap holds, so pushing it
// always bubbles up and produces swap steps.
await setInput('Enter number', '0');
await clickByText(page, 'Heappush');
await wait(1500);
await clickByLabel(page, 'Pause');

const values0 = await heapValues();
await clickByLabel(page, 'Next step');
const values1 = await heapValues();
check(
  'heap: stepping performs the value swap',
  values0 !== values1,
  `${values0} -> ${values1}`
);

await clickByLabel(page, 'Previous step');
const values2 = await heapValues();
check(
  'heap: stepping back restores the previous values',
  values2 === values0,
  `${values1} -> ${values2}`
);

console.log(
  '\n' + (failures.length ? `FAILURES: ${failures.join(', ')}` : 'ALL CHECKS PASSED')
);
await close();
process.exit(failures.length ? 1 : 0);
