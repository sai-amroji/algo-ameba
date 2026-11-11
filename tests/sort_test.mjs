// Checks whether the pre-existing pages' Next/Prev buttons actually change the
// rendered state (GSAP's seek() suppresses .call() callbacks by default).
import { launch, evaluate, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const failures = [];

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
  await new Promise((r) => setTimeout(r, 400));
};

const { page, close } = await launch();

await goto(page, `${BASE}/sort`, '[data-barid]');

// Start a bubble sort, let it run a moment, then pause.
const clicked = await evaluate(
  page,
  `const btn = Array.from(document.querySelectorAll('button'))
     .find(b => b.textContent.trim() === 'Sort');
   if (!btn) return false;
   btn.click();
   return true;`
);
check('sort starts', clicked);
await new Promise((r) => setTimeout(r, 1500));

// Pause.
await clickByLabel(page, 'Pause');

// Capture the rendered bar states (the class carries the algorithm state).
const readStates = () =>
  evaluate(
    page,
    `return Array.from(document.querySelectorAll('[data-barid]'))
       .map(b => b.className.replace(/\\s+/g,' ').trim());`
  );

const statesA = await readStates();
const helperA = await evaluate(
  page,
  `return document.getElementById('helper-text')?.textContent?.trim();`
);

await clickByLabel(page, 'Next step');
const statesB = await readStates();
const helperB = await evaluate(
  page,
  `return document.getElementById('helper-text')?.textContent?.trim();`
);

await clickByLabel(page, 'Previous step');
const statesC = await readStates();
const helperC = await evaluate(
  page,
  `return document.getElementById('helper-text')?.textContent?.trim();`
);

console.log('helper before next:', JSON.stringify(helperA));
console.log('helper after  next:', JSON.stringify(helperB));
console.log('helper after  prev:', JSON.stringify(helperC));
console.log('states changed by next:', statesA.join('|') !== statesB.join('|'));
console.log('states changed by prev:', statesB.join('|') !== statesC.join('|'));

// The key question: does stepping change anything at all?
const nextChanged =
  statesA.join('|') !== statesB.join('|') || helperA !== helperB;
console.log('\nNext step produced a visible change:', nextChanged);
if (!nextChanged) {
  console.log(
    'DIAGNOSIS: seek() suppressed the .call() callback — the playhead moved but the canvas did not.'
  );
}

await close();
