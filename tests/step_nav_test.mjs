// Verifies that every visualizer's Next/Prev buttons now repaint the canvas.
//
// GSAP's seek() suppresses .call() callbacks, so a page that only relies on
// callbacks moves the playhead but leaves the canvas showing the previous
// step. Every page now registers steps with an `apply` that restores the
// step's state; this test proves that actually happens.
import { launch, evaluate, goto, watchConsoleErrors } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const failures = [];
const consoleErrors = [];

const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Click via real pointer events — Radix/Radix-like widgets need pointerdown. */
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

const readHelper = (page) =>
  evaluate(
    page,
    `return document.getElementById('helper-text')?.textContent?.trim() ?? '';`
  );

/**
 * A stable snapshot of everything the canvas paints.
 *
 * GSAP animates SVG through inline styles, not attributes, so this reads
 * the *computed* style — the attribute value never changes.
 */
const readCanvas = (page) =>
  evaluate(
    page,
    `const digest = (el) => {
       const cs = getComputedStyle(el);
       return [cs.fill, cs.stroke, cs.opacity, el.getAttribute('r')].join(',');
     };
     const bars = Array.from(document.querySelectorAll('[data-barid], [data-flip-id]'))
       .map(b => b.className.replace(/\\s+/g,' ').trim()).join('|');
     const nodes = Array.from(document.querySelectorAll('.node circle, g[id^="node-"] circle, circle[id^="node-"]'))
       .map(digest).join('|');
     const edges = Array.from(document.querySelectorAll('.edge, line'))
       .map(e => getComputedStyle(e).stroke).join('|');
     const labels = Array.from(document.querySelectorAll('.node text, text[id^="text-node-"]'))
       .map(t => t.textContent).join('|');
     return JSON.stringify({ bars, nodes, edges, labels });`
  );

/**
 * Run a page's algorithm, pause it, then assert that Next and Prev both move
 * the canvas and that the transport is stable — stepping forward and back
 * again lands on exactly the same step.
 */
const verifyStepNav = async (page, label, run) => {
  await run();
  await wait(1400);
  await clickByLabel(page, 'Pause');
  await wait(300);

  const helper0 = await readHelper(page);
  const canvas0 = await readCanvas(page);

  await clickByLabel(page, 'Next step');
  const helper1 = await readHelper(page);
  const canvas1 = await readCanvas(page);

  check(
    `${label}: Next step repaints the step description`,
    helper0 !== helper1,
    `${JSON.stringify(helper0)} -> ${JSON.stringify(helper1)}`
  );
  check(`${label}: Next step repaints the canvas`, canvas0 !== canvas1);

  await clickByLabel(page, 'Previous step');
  const helper2 = await readHelper(page);
  const canvas2 = await readCanvas(page);

  check(
    `${label}: Previous step moves back to a different step`,
    helper2 !== helper1,
    `${JSON.stringify(helper1)} -> ${JSON.stringify(helper2)}`
  );
  check(`${label}: Previous step repaints the canvas`, canvas2 !== canvas1);

  // Stepping forward again must land on exactly where the first Next did.
  await clickByLabel(page, 'Next step');
  const helper3 = await readHelper(page);
  const canvas3 = await readCanvas(page);

  check(
    `${label}: Next -> Prev -> Next is stable`,
    helper3 === helper1 && canvas3 === canvas1,
    `${JSON.stringify(helper1)} -> ${JSON.stringify(helper3)}`
  );
};

const { page, close } = await launch();
watchConsoleErrors(page, (e) => consoleErrors.push(e));

// ── Sort ──────────────────────────────────────────────────────────────────
console.log('\n=== /sort ===');
await goto(page, `${BASE}/sort`, '[data-barid]');
await verifyStepNav(page, 'sort', async () => {
  await clickByText(page, 'Sort');
});

// ── Search ────────────────────────────────────────────────────────────────
console.log('\n=== /search ===');
await goto(page, `${BASE}/search`, '[data-flip-id]');
await verifyStepNav(page, 'search', async () => {
  await setInput(page, 'Search value', '20');
  await clickByText(page, 'Search');
});

// ── Tree ──────────────────────────────────────────────────────────────────
console.log('\n=== /tree ===');
await goto(page, `${BASE}/tree`, '.controller-btn');
await verifyStepNav(page, 'tree', async () => {
  await clickByText(page, 'Run');
});

// ── Heap ──────────────────────────────────────────────────────────────────
console.log('\n=== /heap ===');
await goto(page, `${BASE}/heap`, '.controller-btn');
await verifyStepNav(page, 'heap', async () => {
  // 0 is smaller than every value the random heap holds, so a Min-Heap push
  // always bubbles up and produces real swap steps.
  await setInput(page, 'Enter number', '0');
  await clickByText(page, 'Heappush');
});

// ── Graph ─────────────────────────────────────────────────────────────────
console.log('\n=== /graph ===');
await goto(page, `${BASE}/graph`, '.controller-btn');
await verifyStepNav(page, 'graph', async () => {
  // BFS needs a start node — the Run button refuses to work without one.
  await setInput(page, 'Start Node', '1');
  await clickByText(page, 'Run');
});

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
