// Diagnostic probe (not part of `npm test`).
//
// Why do the bars teleport? The hypothesis: `Flip.getState()` is called
// *inside* the requestAnimationFrame callback, which runs after React has
// already committed the reorder — so the captured "old" state is really the
// new state and Flip has nothing to animate.
//
// If that is right, a bar that is mid-swap will have NO inline transform
// (nothing to interpolate) at the moment it changes position.
import { launch, evaluate, evaluateAsync, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { page, close } = await launch();
await goto(page, `${BASE}/sort`, '[data-barid]');

await evaluate(
  page,
  `const btn = Array.from(document.querySelectorAll('button'))
     .find(b => b.textContent.trim() === 'Sort');
   btn.click();
   return true;`
);
await wait(600);

const samples = await evaluateAsync(
  page,
  `return new Promise(resolve => {
     const frames = [];
     const start = performance.now();
     const tick = () => {
       const map = {};
       document.querySelectorAll('[data-barid]').forEach(b => {
         const r = b.getBoundingClientRect();
         map[b.dataset.barid] = {
           x: Math.round(r.x),
           // The inline transform GSAP/Flip writes. Empty means nothing is
           // being interpolated — the element simply changed slots.
           t: b.style.transform || '',
         };
       });
       frames.push(map);
       if (performance.now() - start < 3000) requestAnimationFrame(tick);
       else resolve(frames);
     };
     requestAnimationFrame(tick);
   });`
);

const ids = Object.keys(samples[0]);
for (const id of ids) {
  let prevX = samples[0][id].x;
  let prevT = samples[0][id].t;
  for (const s of samples) {
    const cur = s[id];
    if (cur.x !== prevX) {
      console.log(
        `bar ${id.slice(-5)}: x ${prevX} -> ${cur.x}   ` +
          `inline transform: ${prevT || '(none)'} -> ${cur.t || '(none)'}`
      );
      prevX = cur.x;
      prevT = cur.t;
    } else {
      prevT = cur.t;
    }
  }
}

const anyTransform = samples.some((s) =>
  Object.values(s).some((v) => v.t !== '')
);
console.log(
  `\nAny inline transform seen during the run? ${anyTransform ? 'YES' : 'NO'}`
);
console.log(
  anyTransform
    ? '→ Flip IS writing transforms; check the easing/duration instead.'
    : '→ Flip never writes a transform: getState() ran after the DOM already moved.'
);

await close();
