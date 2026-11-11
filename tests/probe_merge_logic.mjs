// Diagnostic probe (not part of `npm test`).
//
// Merge sort's frame builder writes winners back into `bars[wi]` while
// merging. If a right-half bar wins a slot that still holds an unmerged
// left-half bar, that left-half bar is overwritten and lost — and the
// winner now appears twice in the array.
//
// This imports the real module from the Vite dev server and checks every
// frame for duplicate ids and lost values.
import { launch, evaluateAsync, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';

const { page, close } = await launch();
await goto(page, `${BASE}/sort`, '[data-barid]');

const report = await evaluateAsync(
  page,
  `
  const mod = await import('/src/components/sort/SortAlgos.ts');
  const builders = mod.sortAlgorithmBuilders;

  const out = {};

  for (const key of Object.keys(builders)) {
    const bars = [5, 3, 8, 1, 9, 2].map((v, i) => ({ id: 'b' + i, value: v }));
    const frames = builders[key](bars);

    const problems = [];
    const inputIds = new Set(bars.map((b) => b.id));
    const inputValues = bars.map((b) => b.value).sort((a, b) => a - b);

    frames.forEach((f, i) => {
      const ids = f.bars.map((b) => b.id);
      const counts = new Map();
      ids.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
      const dupes = [...counts].filter(([, n]) => n > 1);
      if (dupes.length) {
        problems.push({
          frame: i,
          kind: 'duplicate-id',
          dupes: dupes.map(([id, n]) => id + ' x' + n),
          values: f.bars.map((b) => b.value),
        });
      }
      const missing = [...inputIds].filter((id) => !counts.has(id));
      if (missing.length) {
        problems.push({
          frame: i,
          kind: 'lost-bar',
          missing,
          values: f.bars.map((b) => b.value),
        });
      }
      const vals = f.bars.map((b) => b.value).sort((a, b) => a - b);
      if (JSON.stringify(vals) !== JSON.stringify(inputValues)) {
        problems.push({
          frame: i,
          kind: 'value-multiset-changed',
          got: vals,
          want: inputValues,
        });
      }
    });

    // The last frame must be the sorted array.
    const last = frames[frames.length - 1];
    const lastVals = last.bars.map((b) => b.value);
    const sorted = [...lastVals].sort((a, b) => a - b);
    const isSorted = JSON.stringify(lastVals) === JSON.stringify(sorted);

    out[key] = {
      frameCount: frames.length,
      finalSorted: isSorted,
      finalValues: lastVals,
      problemCount: problems.length,
      firstProblems: problems.slice(0, 3),
    };
  }
  return out;
  `
);

for (const [key, r] of Object.entries(report)) {
  console.log(`\n=== ${key} ===`);
  console.log(`  frames: ${r.frameCount}`);
  console.log(`  final values: [${r.finalValues.join(', ')}]`);
  console.log(`  final is sorted: ${r.finalSorted}`);
  console.log(`  problems: ${r.problemCount}`);
  for (const p of r.firstProblems) {
    console.log(`    frame ${p.frame} ${p.kind}`, JSON.stringify(p));
  }
}

await close();
