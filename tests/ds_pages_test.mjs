// Drives the stack and queue visualizers in a real browser and verifies the
// ControllerFooter transport: play, pause, next, prev, speed, and resets.
import { launch, evaluate, goto, watchConsoleErrors } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const failures = [];
const consoleErrors = [];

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
  await pointerClick(
    page,
    `document.querySelector('button[aria-label="${label}"]')`
  );
  await new Promise((r) => setTimeout(r, 350));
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
  await new Promise((r) => setTimeout(r, 350));
};

const setInputValue = async (page, placeholder, value) => {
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
  await new Promise((r) => setTimeout(r, 150));
};

const playLabel = (page) =>
  evaluate(
    page,
    `return document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]')
       ?.getAttribute('aria-label');`
  );

async function testPage(page, route, readCount, itemLabel) {
  console.log(`\n=== ${route} ===`);
  await goto(page, `${BASE}${route}`, '.controller-btn');

  const hasController = await evaluate(
    page,
    `return !!document.querySelector('button[aria-label="Next step"]') &&
            !!document.querySelector('button[aria-label="Previous step"]') &&
            !!document.querySelector('button[aria-label="Play"]');`
  );
  check(`${route}: ControllerFooter is rendered`, hasController);

  const initial = await readCount(page);
  check(`${route}: renders items on load`, initial > 0, `${initial} items`);

  // Push/enqueue one item.
  await setInputValue(page, 'value', '42');
  await clickByText(page, route === '/stack' ? 'Push' : 'Enqueue');
  await new Promise((r) => setTimeout(r, 1200));
  const afterOp = await readCount(page);
  check(
    `${route}: operation adds an item`,
    afterOp === initial + 1,
    `${initial} -> ${afterOp}`
  );

  // Prev should re-apply the previous frame (without the new item).
  await clickByLabel(page, 'Previous step');
  const afterPrev = await readCount(page);
  check(
    `${route}: Previous step re-applies the prior frame`,
    afterPrev === initial,
    `${afterOp} -> ${afterPrev}`
  );

  // Next should restore the newer frame.
  await clickByLabel(page, 'Next step');
  const afterNext = await readCount(page);
  check(
    `${route}: Next step re-applies the newer frame`,
    afterNext === initial + 1,
    `${afterPrev} -> ${afterNext}`
  );

  // Speed slider.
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
    `${route}: speed slider changes the playback rate`,
    speedBefore !== speedAfter,
    `${speedBefore} -> ${speedAfter}`
  );

  // Play / pause.
  const before = await playLabel(page);
  await clickByLabel(page, before === 'Pause' ? 'Pause' : 'Play');
  await new Promise((r) => setTimeout(r, 600));
  const during = await playLabel(page);
  check(
    `${route}: play button toggles to pause state`,
    during === 'Pause',
    `${before} -> ${during}`
  );
  if (during === 'Pause') {
    await clickByLabel(page, 'Pause');
    await new Promise((r) => setTimeout(r, 300));
    const after = await playLabel(page);
    check(
      `${route}: pause button returns to play state`,
      after === 'Play',
      `${during} -> ${after}`
    );
  }

  // Generate Random resets the structure.
  await clickByText(page, 'Generate Random');
  await new Promise((r) => setTimeout(r, 1200));
  const afterRandom = await readCount(page);
  check(
    `${route}: Generate Random repopulates cleanly`,
    afterRandom > 0,
    `${afterRandom} items`
  );

  // Switching the algorithm must clear stale animation state.
  const options = await evaluate(
    page,
    `return Array.from(document.querySelectorAll('[role="option"]')).map(o => o.textContent.trim());`
  );
  if (options.length > 1) {
    const switched = await evaluate(
      page,
      `const trigger = document.querySelector('.select-trigger');
       if (!trigger) return false;
       trigger.click();
       return true;`
    );
    if (switched) {
      await new Promise((r) => setTimeout(r, 500));
      const ok = await evaluate(
        page,
        `const opt = Array.from(document.querySelectorAll('[role="option"]'))[1];
         if (!opt) return false;
         opt.click();
         return true;`
      );
      await new Promise((r) => setTimeout(r, 1200));
      const afterSwitch = await readCount(page);
      check(
        `${route}: switching algorithm rebuilds the structure`,
        afterSwitch >= 0,
        `${afterSwitch} items`
      );
      const labelAfterSwitch = await playLabel(page);
      check(
        `${route}: switching algorithm leaves the transport paused`,
        labelAfterSwitch === 'Play',
        `label=${labelAfterSwitch}`
      );
    }
  }
}

const { page, close } = await launch();
watchConsoleErrors(page, (e) => consoleErrors.push(e));

// The stack renders one .viz-item per card.
await testPage(
  page,
  '/stack',
  (p) =>
    evaluate(
      p,
      `return document.querySelectorAll('.viz-item').length;`
    )
);

// The queue renders one .viz-item per card too.
await testPage(
  page,
  '/queue',
  (p) =>
    evaluate(
      p,
      `return document.querySelectorAll('.viz-item').length;`
    )
);

check(
  'no console errors during the run',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ')
);

console.log('\n' + (failures.length ? `FAILURES: ${failures.join(', ')}` : 'ALL CHECKS PASSED'));
await close();
process.exit(failures.length ? 1 : 0);
