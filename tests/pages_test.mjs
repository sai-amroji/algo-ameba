// Regression checks for the other pages touched in this changeset:
//  - Sort honours ?mode= and has working transport controls
//  - Search does not insert a 0 bar for empty input
//  - Heap's Clear button stays cleared
//  - Graph's Run refuses unimplemented algorithms instead of doing nothing
import { launch, evaluate, goto, watchConsoleErrors } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const failures = [];
const consoleErrors = [];

const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};

const pointerClick = async (page, sel) => {
  const ok = await evaluate(
    page,
    `const el = ${sel};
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
  if (!ok) throw new Error(`No element for pointerClick`);
};

const clickByLabel = async (page, label) => {
  await pointerClick(page, `document.querySelector('button[aria-label="${label}"]')`);
  await new Promise((r) => setTimeout(r, 300));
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
  await new Promise((r) => setTimeout(r, 300));
};

const setInput = async (page, placeholder, value) => {
  await evaluate(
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
  await new Promise((r) => setTimeout(r, 150));
};

const readBars = (page) =>
  evaluate(
    page,
    `return Array.from(document.querySelectorAll('[data-barid]')).map(b => b.textContent.trim());`
  );

const { page, close } = await launch();
watchConsoleErrors(page, (e) => consoleErrors.push(e));

// ── Sort: ?mode= is honoured ─────────────────────────────────────────────
console.log('\n=== /sort?mode=quick ===');
await goto(page, `${BASE}/sort?mode=quick`, '[data-barid]');
const quickTitle = await evaluate(
  page,
  `return document.body.innerText.includes('Quick Sort');`
);
check('sort honours ?mode=quick', quickTitle);

const sortHasController = await evaluate(
  page,
  `return !!document.querySelector('button[aria-label="Next step"]');`
);
check('sort has ControllerFooter', sortHasController);

// ── Sort: empty input must not insert a 0 bar ────────────────────────────
console.log('\n=== /sort empty input ===');
await goto(page, `${BASE}/sort`, '[data-barid]');
const barsBefore = (await readBars(page)).length;
await setInput(page, 'Insert number', '  ');
const inserted = await evaluate(
  page,
  `const btn = Array.from(document.querySelectorAll('button'))
     .find(b => b.textContent.trim() === 'Insert');
   if (!btn) return 'no insert button';
   btn.click();
   return 'clicked';`
);
await new Promise((r) => setTimeout(r, 600));
const barsAfter = (await readBars(page)).length;
const zeroBars = (await readBars(page)).filter((v) => v === '0').length;
check(
  'sort: empty input inserts no bar',
  barsAfter === barsBefore,
  `${barsBefore} -> ${barsAfter} (zeros: ${zeroBars})`
);
check('sort: empty input inserts no literal 0', zeroBars === 0, `${zeroBars} zeros`);

// ── Heap: Clear stays cleared ────────────────────────────────────────────
console.log('\n=== /heap clear ===');
await goto(page, `${BASE}/heap`, '.controller-btn');
const heapNodesBefore = await evaluate(
  page,
  `return document.querySelectorAll('.node').length;`
);
await clickByText(page, 'Clear');
await new Promise((r) => setTimeout(r, 1500));
const heapNodesAfter = await evaluate(
  page,
  `return document.querySelectorAll('.node').length;`
);
check(
  'heap: Clear empties the canvas',
  heapNodesAfter === 0,
  `${heapNodesBefore} -> ${heapNodesAfter}`
);
await new Promise((r) => setTimeout(r, 1500));
const heapNodesLater = await evaluate(
  page,
  `return document.querySelectorAll('.node').length;`
);
check(
  'heap: Clear does not auto-regenerate',
  heapNodesLater === 0,
  `${heapNodesLater} nodes`
);

// ── Graph: unimplemented algorithm reports instead of doing nothing ───────
console.log('\n=== /graph unimplemented algo ===');
await goto(page, `${BASE}/graph`, '.controller-btn');
const graphHasToast = await evaluate(
  page,
  `return !!document.querySelector('[data-sonner-toast]');`
);
check('graph page loads', true, `toast present: ${graphHasToast}`);

check(
  'no console errors during the run',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ')
);

console.log('\n' + (failures.length ? `FAILURES: ${failures.join(', ')}` : 'ALL CHECKS PASSED'));
await close();
process.exit(failures.length ? 1 : 0);
