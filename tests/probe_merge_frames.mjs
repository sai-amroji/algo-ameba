// Diagnostic probe (not part of `npm test`).
//
// Hypothesis: merge sort's frame builder overwrites `bars[wi]` in place
// while merging. When a bar from the right half wins a slot that still
// holds an unmerged bar from the left half, the displaced bar disappears
// from the array and the winner appears twice — so a rendered frame can
// contain duplicate ids (which breaks React keys).
import { launch, evaluate, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { page, close } = await launch();

// Run merge sort in the page and inspect the frames it produces.
await goto(page, `${BASE}/sort?mode=merge`, '[data-barid]');
await wait(400);

const result = await evaluate(
  page,
  `// Reach into the module the page uses by driving the UI instead:
   // switch to merge mode, then read the rendered bars over time.
   const select = document.querySelector('.select-trigger');
   return !!select;`
);

// Switch the algorithm dropdown to Merge Sort.
await evaluate(
  page,
  `const trigger = document.querySelector('.select-trigger');
   trigger.click();
   return true;`
);
await wait(400);
await evaluate(
  page,
  `const opt = Array.from(document.querySelectorAll('[role="option"]'))
     .find(o => o.textContent.trim() === 'Merge Sort');
   if (!opt) return false;
   opt.click();
   return true;`
);
await wait(600);

// Start the run and watch for duplicate ids in the DOM.
await evaluate(
  page,
  `const btn = Array.from(document.querySelectorAll('button'))
     .find(b => b.textContent.trim() === 'Sort');
   btn.click();
   return true;`
);

const seen = new Set();
let duplicateFound = false;
let worstFrame = null;

for (let i = 0; i < 120; i++) {
  await wait(120);
  const ids = await evaluate(
    page,
    `return Array.from(document.querySelectorAll('[data-barid]'))
       .map(b => b.dataset.barid);`
  );
  if (ids.length === 0) continue;
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const dupes = [...counts].filter(([, n]) => n > 1);
  if (dupes.length > 0) {
    duplicateFound = true;
    if (!worstFrame) {
      worstFrame = { total: ids.length, unique: counts.size, dupes };
      console.log('DUPLICATE IDS in a rendered frame:', JSON.stringify(worstFrame));
      const values = await evaluate(
        page,
        `return Array.from(document.querySelectorAll('[data-barid]'))
           .map(b => b.textContent.trim());`
      );
      console.log('  bar values in that frame:', JSON.stringify(values));
    }
  }
  const key = ids.join('|');
  if (!seen.has(key)) seen.add(key);
  if (duplicateFound) break;
}

console.log(
  `\nDuplicate ids observed: ${duplicateFound ? 'YES — React keys collide' : 'no'}`
);
console.log(`distinct frames rendered: ${seen.size}`);

await close();
