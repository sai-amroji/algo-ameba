// Verifies the Graph page's Run button reports unimplemented algorithms
// instead of silently doing nothing.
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

await goto(page, `${BASE}/graph`, '.controller-btn');

// Open the algorithm dropdown and list what it offers.
await evaluate(
  page,
  `const trigger = document.querySelector('.select-trigger');
   if (!trigger) return false;
   trigger.click();
   return true;`
);
await new Promise((r) => setTimeout(r, 600));

const options = await evaluate(
  page,
  `return Array.from(document.querySelectorAll('[role="option"]')).map(o => o.textContent.trim());`
);
console.log('graph algorithm options:', options);

const unimplemented = options.find(
  (o) =>
    o.includes('Bellman') ||
    o.includes('Floyd') ||
    o.includes('Topological') ||
    o.includes('Tarjan')
);
check('dropdown lists an unimplemented algorithm', Boolean(unimplemented), unimplemented || 'none found');

if (unimplemented) {
  const picked = await evaluate(
    page,
    `const opt = Array.from(document.querySelectorAll('[role="option"]'))
       .find(o => o.textContent.trim() === ${JSON.stringify(unimplemented)});
     if (!opt) return false;
     opt.click();
     return true;`
  );
  check('unimplemented algorithm can be selected', picked);
  await new Promise((r) => setTimeout(r, 800));

  // Click Run.
  const ran = await evaluate(
    page,
    `const btn = Array.from(document.querySelectorAll('button'))
       .find(b => b.textContent.trim() === 'Run' || b.textContent.trim() === 'Start');
     if (!btn) return 'no run button';
     btn.click();
     return 'clicked';`
  );
  console.log('run button:', ran);
  await new Promise((r) => setTimeout(r, 1200));

  const toasts = await evaluate(
    page,
    `return Array.from(document.querySelectorAll('[data-sonner-toast]'))
       .map(t => t.textContent.trim());`
  );
  check(
    'Run reports the algorithm is not implemented',
    toasts.some((t) => t.toLowerCase().includes('not implemented')),
    JSON.stringify(toasts)
  );
}

check(
  'no console errors during the run',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(' | ')
);

console.log('\n' + (failures.length ? `FAILURES: ${failures.join(', ')}` : 'ALL CHECKS PASSED'));
await close();
process.exit(failures.length ? 1 : 0);
