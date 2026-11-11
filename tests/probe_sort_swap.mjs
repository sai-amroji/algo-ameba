// Diagnostic probe (not part of `npm test`).
//
// The earlier probe could not tell a glide from a teleport: it only counted
// distinct x positions, and a teleport through two adjacent slots also yields
// three distinct positions.
//
// This probe records the *delta* between consecutive samples. A smooth tween
// produces many small steps; a teleport produces one large step. That is the
// difference between "the bar glided" and "the bar jumped".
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
await wait(600);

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
       frames.push({ t: performance.now() - start, x: map });
       if (performance.now() - start < 3000) requestAnimationFrame(tick);
       else resolve(frames);
     };
     requestAnimationFrame(tick);
   });`
);

console.log(`sampled ${samples.length} frames over 3000ms\n`);

const ids = Object.keys(samples[0].x);
const SLOT = 48; // one bar slot in px

for (const id of ids) {
  // Walk the sample series, collapsing consecutive identical positions.
  const moves = [];
  let prev = samples[0].x[id];
  for (const s of samples) {
    const cur = s.x[id];
    if (cur === prev) continue;
    moves.push({ dt: Math.round(s.t - (moves.at(-1)?.t ?? 0)), from: prev, to: cur });
    prev = cur;
  }
  if (moves.length === 0) continue;

  const bigJumps = moves.filter((m) => Math.abs(m.to - m.from) >= SLOT);
  const smallSteps = moves.filter((m) => Math.abs(m.to - m.from) < SLOT);

  const verdict =
    bigJumps.length > 0 && smallSteps.length === 0
      ? 'TELEPORT'
      : smallSteps.length > 0
        ? 'glide'
        : 'small';

  console.log(
    `bar ${id.slice(-5)}: ${verdict.padEnd(9)} ` +
      `jumps>=${SLOT}px: ${bigJumps.length}  sub-slot steps: ${smallSteps.length}  ` +
      `path: ${[samples[0].x[id], ...moves.map((m) => m.to)].join(' → ')}`
  );
}

console.log('\nA bar that TELEPORTs has only full-slot jumps and zero sub-slot steps.');
console.log('A bar that glides has sub-slot steps between its endpoints.');
await close();
