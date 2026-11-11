// Diagnostic probe (not part of `npm test`).
//
// Hypothesis: SortPage captures the Flip state *after* React has committed the
// reorder, so Flip animates from the new layout to the new layout — a no-op.
// The bars then teleport instead of gliding.
//
// Bars are tracked by their identity (data-barid), not by DOM index: the DOM
// order *is* the sort order, so index 0 is always the leftmost slot and would
// never appear to move.
import { launch, evaluate, evaluateAsync, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { page, close } = await launch();
await goto(page, `${BASE}/sort`, '[data-barid]');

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

await clickByText('Sort');
await wait(800);

// Sample every animation frame, recording each bar's x by identity.
const samples = await evaluateAsync(
  page,
  `return new Promise(resolve => {
     const frames = [];
     const start = performance.now();
     const tick = () => {
       const map = {};
       document.querySelectorAll('[data-barid]').forEach(b => {
         map[b.dataset.barid] = Math.round(b.getBoundingClientRect().x);
       });
       frames.push(map);
       if (performance.now() - start < 2500) requestAnimationFrame(tick);
       else resolve(frames);
     };
     requestAnimationFrame(tick);
   });`
);

console.log(`sampled ${samples.length} frames`);

const ids = Object.keys(samples[0]);
let moved = 0;
for (const id of ids) {
  const xs = samples.map((f) => f[id]);
  const distinct = [...new Set(xs)];
  if (distinct.length > 1) {
    moved++;
    console.log(
      `bar ${id.slice(-6)}: ${distinct.length} positions ` +
        `[${distinct.slice(0, 8).join(', ')}${distinct.length > 8 ? '…' : ''}]`
    );
  }
}

console.log(`\nbars that GLIDED: ${moved} / ${ids.length}`);
console.log(
  moved === 0
    ? '→ swaps TELEPORT (Flip is a no-op).'
    : '→ swaps glide (Flip works).'
);

// Did the order actually change during the sample window?
const first = ids.map((id) => samples[0][id]);
const last = ids.map((id) => samples[samples.length - 1][id]);
const reordered = first.some((x, i) => x !== last[i]);
console.log('order changed during window?', reordered);

await close();
