// Diagnostic probe (not part of `npm test`).
//
// A stray "∕" glyph appears at roughly (326, 313) on every visualizer page.
// This probe asks the browser what is actually painted there.
import { launch, evaluate, goto } from './cdp_driver.mjs';

const BASE = 'http://localhost:5173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { page, close } = await launch();
await goto(page, `${BASE}/sort`, '[data-barid]');
await wait(500);

const info = await evaluate(
  page,
  `const stack = document.elementsFromPoint(326, 313);
   return stack.slice(0, 6).map(el => ({
     tag: el.tagName,
     cls: (el.getAttribute('class') || '').slice(0, 60),
     text: (el.textContent || '').trim().slice(0, 40),
     rect: (() => { const r = el.getBoundingClientRect();
       return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
   }));`
);

console.log('elementsFromPoint(326, 313):');
console.log(JSON.stringify(info, null, 2));

// Sweep a small grid to find every element that renders a lone slash.
const slashes = await evaluate(
  page,
  `const out = [];
   for (let y = 250; y <= 380; y += 8) {
     for (let x = 280; x <= 380; x += 8) {
       const el = document.elementFromPoint(x, y);
       if (!el) continue;
       const t = (el.textContent || '').trim();
       if (t && t.length <= 3) {
         out.push({ x, y, tag: el.tagName, cls: (el.getAttribute('class')||'').slice(0,50), t });
       }
     }
   }
   return out;`
);
console.log('\nsmall-text elements near the glyph:');
console.log(JSON.stringify(slashes.slice(0, 20), null, 2));

// Any element whose direct text is exactly a slash-like character?
const odd = await evaluate(
  page,
  `const re = /[∕⁄/\\\\]/;
   const out = [];
   const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
   let n;
   while ((n = walk.nextNode())) {
     const t = (n.textContent || '').trim();
     if (t && re.test(t) && t.length < 4) {
       const p = n.parentElement;
       const r = p.getBoundingClientRect();
       out.push({ t, tag: p.tagName, cls: (p.getAttribute('class')||'').slice(0,60),
                  rect: [Math.round(r.x), Math.round(r.y)] });
     }
   }
   return out;`
);
console.log('\ntext nodes containing a slash:');
console.log(JSON.stringify(odd, null, 2));

await close();
