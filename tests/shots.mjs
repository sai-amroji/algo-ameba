// Diagnostic tool (not part of `npm test`).
//
// Captures a PNG of every visualizer so the current rendering can be
// inspected by eye. Usage: node tests/shots.mjs [outDir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, evaluate, goto, screenshot } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const OUT = process.argv[2] ?? '/tmp/shots';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(OUT, { recursive: true });

const { page, close } = await launch();

const clickByText = async (text) => {
  const ok = await evaluate(
    page,
    `const btn = Array.from(document.querySelectorAll('button'))
       .find(b => b.textContent.trim() === '${text}');
     if (!btn) return false;
     btn.click();
     return true;`
  );
  if (!ok) console.log(`  (no button "${text}")`);
  return ok;
};

const setInput = async (placeholder, value) => {
  await evaluate(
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
};

const shoot = async (name) => {
  const png = await screenshot(page);
  writeFileSync(`${OUT}/${name}.png`, png);
  console.log(`  wrote ${OUT}/${name}.png`);
};

// ── sort ────────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/sort`, '[data-barid]');
await clickByText('Sort');
await wait(2500);
await shoot('sort-running');

// ── search ──────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/search`, '[data-flip-id]');
await setInput('Search value', '20');
await clickByText('Search');
await wait(2500);
await shoot('search-running');

// ── tree ────────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/tree`, '.controller-btn');
await clickByText('Run');
await wait(2500);
await shoot('tree-running');

// ── heap ────────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/heap`, '.controller-btn');
await setInput('Enter number', '0');
await clickByText('Heappush');
await wait(2500);
await shoot('heap-running');

// ── graph ───────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/graph`, '.controller-btn');
await setInput('Start Node', '1');
await clickByText('Run');
await wait(2500);
await shoot('graph-running');

// ── stack ───────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/stack`, '.controller-btn');
await wait(1200);
await shoot('stack-idle');

// ── queue ───────────────────────────────────────────────────────────────────
await goto(page, `${BASE}/queue`, '.controller-btn');
await wait(1200);
await shoot('queue-idle');

// ── linked list ─────────────────────────────────────────────────────────────
await goto(page, `${BASE}/linkedlist`, '.controller-btn');
await wait(1200);
await shoot('linkedlist-idle');

await close();
console.log('\ndone.');
