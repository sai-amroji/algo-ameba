// Drives the linked list visualizer in a real browser and verifies the
// ControllerFooter transport: play, pause, next, prev, speed.
import { launch, evaluate, goto, watchConsoleErrors } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const failures = [];
const consoleErrors = [];

const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};

const { page, close } = await launch();
watchConsoleErrors(page, (e) => consoleErrors.push(e));

// ── Load the linked list page ────────────────────────────────────────────
await goto(page, `${BASE}/linkedlist`, '.controller-btn');

// Snapshot helper: the node values currently rendered, in order.
const readNodes = () =>
  evaluate(
    page,
    `return Array.from(document.querySelectorAll('.viz-ll-node'))
       .map(el => el.textContent.trim());`
  );

const readNodeCount = () =>
  evaluate(
    page,
    `return document.querySelectorAll('.viz-ll-node').length;`
  );

const clickByLabel = async (label) => {
  const ok = await evaluate(
    page,
    `const btn = document.querySelector('button[aria-label="${label}"]');
     if (!btn) return false;
     btn.click();
     return true;`
  );
  if (!ok) throw new Error(`No button with aria-label "${label}"`);
  await new Promise((r) => setTimeout(r, 350));
};

const setInputValue = async (placeholder, value) => {
  await evaluate(
    page,
    `const input = Array.from(document.querySelectorAll('input'))
       .find(i => i.placeholder === '${placeholder}');
     if (!input) return false;
     const setter = Object.getOwnPropertyDescriptor(
       window.HTMLInputElement.prototype, 'value').set;
     setter.call(input, '${value}');
     input.dispatchEvent(new Event('input', { bubbles: true }));
     return true;`
  );
  await new Promise((r) => setTimeout(r, 120));
};

const clickButtonByText = async (text) => {
  const ok = await evaluate(
    page,
    `const btn = Array.from(document.querySelectorAll('button'))
       .find(b => b.textContent.trim() === '${text}');
     if (!btn) return false;
     btn.click();
     return true;`
  );
  if (!ok) throw new Error(`No button with text "${text}"`);
  await new Promise((r) => setTimeout(r, 350));
};

/**
 * Radix menus open on pointerdown, not click — so dispatch a full pointer
 * sequence rather than calling .click() on the trigger.
 */
const pointerClick = async (selector, text) => {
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
  if (!ok) throw new Error(`No element for pointerClick(${text})`);
};

/** Open the Insert dropdown and pick one of its items. */
const clickMenuItem = async (text) => {
  await pointerClick(
    `Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Insert')`,
    'Insert'
  );
  // The Radix menu portals into the body; poll briefly for it to appear.
  let ok = false;
  for (let attempt = 0; attempt < 20 && !ok; attempt++) {
    await new Promise((r) => setTimeout(r, 100));
    ok = await evaluate(
      page,
      `const item = Array.from(document.querySelectorAll('[role="menuitem"]'))
         .find(i => i.textContent.trim() === '${text}');
       if (!item) return false;
       item.click();
       return true;`
    );
  }
  if (!ok) throw new Error(`No menu item "${text}"`);
  await new Promise((r) => setTimeout(r, 350));
};

const controllerExists = await evaluate(
  page,
  `return !!document.querySelector('button[aria-label="Next step"]') &&
          !!document.querySelector('button[aria-label="Previous step"]') &&
          !!document.querySelector('button[aria-label="Play"]');`
);
check('ControllerFooter is rendered', controllerExists);

// ── Baseline ─────────────────────────────────────────────────────────────
const initial = await readNodeCount();
check('list renders nodes on load', initial > 0, `${initial} nodes`);

// ── Insert at tail, then step through the recorded frames ────────────────
await setInputValue('Value', '77');
await clickMenuItem('Insert at Tail');
await new Promise((r) => setTimeout(r, 6000)); // tail insert animation is long

const afterInsert = await readNodes();
check(
  'insert at tail adds a node',
  afterInsert.length === initial + 1,
  `${initial} -> ${afterInsert.length}`
);

// Prev should re-apply the previous frame (the list without the new node).
await clickByLabel('Previous step');
const afterPrev = await readNodes();
check(
  'Previous step re-applies the prior frame state',
  afterPrev.length === initial,
  `${afterInsert.length} -> ${afterPrev.length}`
);

// Next should return to the newest frame.
await clickByLabel('Next step');
const afterNext = await readNodes();
check(
  'Next step re-applies the newer frame state',
  afterNext.length === initial + 1,
  `${afterPrev.length} -> ${afterNext.length}`
);

// ── Speed slider ─────────────────────────────────────────────────────────
const speedBefore = await evaluate(
  page,
  `return document.querySelector('.controller-slider [role="slider"]')
     ?.getAttribute('aria-valuenow');`
);
await evaluate(
  page,
  `const slider = document.querySelector('.controller-slider [role="slider"]');
   slider.focus();
   for (let i = 0; i < 4; i++) {
     slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
   }
   return true;`
);
await new Promise((r) => setTimeout(r, 300));
const speedAfter = await evaluate(
  page,
  `return document.querySelector('.controller-slider [role="slider"]')
     ?.getAttribute('aria-valuenow');`
);
check(
  'speed slider changes the playback rate',
  speedBefore !== speedAfter,
  `${speedBefore} -> ${speedAfter}`
);

// ── Play / pause ─────────────────────────────────────────────────────────
const playLabelBefore = await evaluate(
  page,
  `return document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]')
     ?.getAttribute('aria-label');`
);
await clickByLabel(playLabelBefore === 'Pause' ? 'Pause' : 'Play');
await new Promise((r) => setTimeout(r, 600));
const playLabelDuring = await evaluate(
  page,
  `return document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]')
     ?.getAttribute('aria-label');`
);
check(
  'play button toggles to pause state',
  playLabelDuring === 'Pause',
  `${playLabelBefore} -> ${playLabelDuring}`
);
if (playLabelDuring === 'Pause') {
  await clickByLabel('Pause');
  await new Promise((r) => setTimeout(r, 300));
  const playLabelAfter = await evaluate(
    page,
    `return document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]')
       ?.getAttribute('aria-label');`
  );
  check(
    'pause button returns to play state',
    playLabelAfter === 'Play',
    `${playLabelDuring} -> ${playLabelAfter}`
  );
}

// ── Clear ────────────────────────────────────────────────────────────────
await clickButtonByText('Clear');
await new Promise((r) => setTimeout(r, 2500));
const afterClear = await readNodeCount();
check('Clear empties the list', afterClear === 0, `${afterClear} nodes`);

// It must stay empty (not auto-regenerate).
await new Promise((r) => setTimeout(r, 1200));
const afterClearWait = await readNodeCount();
check(
  'Clear does not auto-regenerate',
  afterClearWait === 0,
  `${afterClearWait} nodes`
);

// ── Generate Random resets cleanly ───────────────────────────────────────
await clickButtonByText('Generate Random');
await new Promise((r) => setTimeout(r, 800));
const afterRandom = await readNodeCount();
check('Generate Random repopulates', afterRandom > 0, `${afterRandom} nodes`);

check(
  'no console errors during the run',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ')
);

console.log('\n' + (failures.length ? `FAILURES: ${failures.join(', ')}` : 'ALL CHECKS PASSED'));
await close();
process.exit(failures.length ? 1 : 0);
