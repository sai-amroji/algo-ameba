// Diagnostic probe (not part of `npm test`).
//
// Two candidate causes for "Generate Random repopulates cleanly — 0 items":
//   A. `enqueue` reads a stale render-time `active.length` (the queue was
//      just cleared with setQueue([]), but React has not re-rendered yet), so
//      the capacity check trips and the enqueue is refused.
//   B. The trailing `tl.seek(..., true)` in rebuildTimeline suppresses the
//      final frame's `.call()`, so the last frame never applies.
//
// This probe reproduces the failure and reports which one is to blame.
import { launch, evaluate, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { page, close } = await launch();
await goto(page, `${BASE}/queue`, '.controller-btn');

const count = () =>
  evaluate(page, `return document.querySelectorAll('.viz-item').length;`);

const clickByText = async (text) => {
  const ok = await evaluate(
    page,
    `const btn = Array.from(document.querySelectorAll('button'))
       .find(b => b.textContent.trim() === '${text}');
     if (!btn) return false;
     btn.click();
     return true;`
  );
  if (!ok) throw new Error(`no button ${text}`);
};

// Watch for the "Queue is full!" toast, which is the fingerprint of cause A.
await evaluate(
  page,
  `window.__toasts = [];
   const orig = document.createElement.bind(document);
   window.__watch = setInterval(() => {
     document.querySelectorAll('[data-sonner-toast]').forEach(t => {
       const txt = t.textContent.trim();
       if (txt && !window.__toasts.includes(txt)) window.__toasts.push(txt);
     });
   }, 50);
   return true;`
);

console.log('initial count:', await count());

// Reproduce the test's sequence: enqueue one, then Generate Random.
await evaluate(
  page,
  `const input = document.querySelector('input[placeholder="value"]');
   const setter = Object.getOwnPropertyDescriptor(
     window.HTMLInputElement.prototype, 'value').set;
   setter.call(input, '42');
   input.dispatchEvent(new Event('input', { bubbles: true }));
   return true;`
);
await clickByText('Enqueue');
await wait(1200);
console.log('after enqueue:', await count());

await clickByText('Generate Random');
await wait(1200);
console.log('after Generate Random:', await count());

const toasts = await evaluate(page, `return window.__toasts;`);
console.log('toasts seen:', JSON.stringify(toasts));

// Are the cards actually visible? The JSX renders them at opacity 0 and
// relies on an entrance animation to bring them back.
const opacities = await evaluate(
  page,
  `return Array.from(document.querySelectorAll('.viz-item'))
     .map(el => getComputedStyle(el.parentElement).opacity);`
);
console.log('card wrapper opacities:', JSON.stringify(opacities));

await close();
