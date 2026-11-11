// Verifies the monotonic stack/queue paths, whose pop/drop logic was
// extracted into pure modules.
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

const setInput = async (page, placeholder, value) => {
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

// Read the Radix select options so we can pick "monotonic inc stack".
const selectOption = async (page, triggerSelector, optionText) => {
  await pointerClick(page, triggerSelector);
  await wait(400);
  const ok = await evaluate(
    page,
    `const opt = Array.from(document.querySelectorAll('[role="option"]'))
       .find(o => o.textContent.trim() === '${optionText}');
     if (!opt) return false;
     opt.click();
     return true;`
  );
  if (!ok) throw new Error(`No option "${optionText}"`);
  await wait(400);
};

const { page, close } = await launch();
watchConsoleErrors(page, (e) => consoleErrors.push(e));

// ── Monotonic stack ───────────────────────────────────────────────────────
console.log('\n=== /stack monotonic inc ===');
await goto(page, `${BASE}/stack`, '.controller-btn');

const stackValues = () =>
  evaluate(
    page,
    `return Array.from(document.querySelectorAll('.viz-item'))
       .map(e => e.querySelector('span.text-xl')?.textContent?.trim() ?? '?')
       .join(',');`
  );

// Check what the stack page actually renders so the selector is right.
const stackDom = await evaluate(
  page,
  `const el = document.querySelector('.stack-item, [data-value], .viz-item');
   return el ? el.className : 'NO-MATCH';`
);
console.log('  stack item class:', stackDom);

// Pick the monotonic algorithm from the dropdown.
await selectOption(page, `document.querySelector('.select-trigger')`, 'monotonic inc stack');
const selected = await evaluate(
  page,
  `return document.querySelector('.select-trigger')?.textContent?.trim() ?? '';`
);
check('stack: monotonic algorithm selected', selected.includes('monotonic'), selected);

// Push a descending sequence — each push must pop the ones that break order.
for (const v of ['5', '3', '1']) {
  await setInput(page, 'value', v);
  await pointerClick(page, `document.querySelector('button.btn-primary')`);
  await wait(1600);
}
await wait(1500);
const finalStack = await stackValues();
console.log('  stack after 5,3,1:', finalStack);
const stackNums = finalStack.split(',').map(Number).filter((n) => !isNaN(n));
// A monotonic-increasing stack holds its values in increasing order from
// the top down, and pushing 1 after 5,3 must have popped both of them.
check(
  'stack: monotonic push keeps the stack ordered',
  stackNums.length > 0 &&
    stackNums.every((v, i) => i === 0 || stackNums[i - 1] < v),
  `values=${JSON.stringify(stackNums)}`
);
check(
  'stack: monotonic push popped the values that broke the order',
  stackNums.length === 1 && stackNums[0] === 1,
  `values=${JSON.stringify(stackNums)}`
);

// ── Monotonic queue ───────────────────────────────────────────────────────
console.log('\n=== /queue monotonic inc ===');
await goto(page, `${BASE}/queue`, '.controller-btn');

const queueValues = () =>
  evaluate(
    page,
    `return Array.from(document.querySelectorAll('.viz-item'))
       .map(e => e.querySelector('span.text-xl')?.textContent?.trim() ?? '?')
       .join(',');`
  );

await selectOption(page, `document.querySelector('.select-trigger')`, 'monotonic inc queue');
const queueSel = await evaluate(
  page,
  `return document.querySelector('.select-trigger')?.textContent?.trim() ?? '';`
);
check('queue: monotonic algorithm selected', queueSel.includes('monotonic'), queueSel);

for (const v of ['5', '3', '1']) {
  await setInput(page, 'value', v);
  await pointerClick(page, `document.querySelector('button.btn-primary')`);
  await wait(1600);
}
await wait(1500);
const finalQueue = await queueValues();
console.log('  queue after 5,3,1:', finalQueue);
const queueNums = finalQueue.split(',').map(Number).filter((n) => !isNaN(n));
// A monotonic-increasing queue holds its values in increasing order, and
// enqueuing 1 after 5,3 must have dropped both of them.
check(
  'queue: monotonic enqueue keeps the queue ordered',
  queueNums.length > 0 &&
    queueNums.every((v, i) => i === 0 || queueNums[i - 1] < v),
  `values=${JSON.stringify(queueNums)}`
);
check(
  'queue: monotonic enqueue dropped the values that broke the order',
  queueNums.length === 1 && queueNums[0] === 1,
  `values=${JSON.stringify(queueNums)}`
);

check(
  'no console errors during the run',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ')
);

console.log(
  '\n' + (failures.length ? `FAILURES: ${failures.join(', ')}` : 'ALL CHECKS PASSED')
);
await close();
process.exit(failures.length ? 1 : 0);
