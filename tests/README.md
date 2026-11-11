# Browser tests

These drive a real Chromium over the Chrome DevTools Protocol — no test
framework or npm dependency required. Node's built-in `WebSocket` and
`fetch` are enough.

## Running

Start the dev server first, then run a script from the repo root:

```bash
npm run dev            # in one terminal
node ./tests/step_nav_test.mjs
```

Each script prints `PASS`/`FAIL` per check and exits non-zero if anything
failed.

## Scripts

| Script | What it covers |
| --- | --- |
| `cdp_driver.mjs` | Shared driver: launches headless Chromium, exposes `evaluate`/`goto`/`watchConsoleErrors` |
| `step_nav_test.mjs` | Next/Prev repaint the canvas on sort, search, tree, heap and graph |
| `playback_test.mjs` | Play/pause/resume/replay, speed slider, and the heap's value swap |
| `ds_pages_test.mjs` | Stack and queue: controls, speed, random reset |
| `ll_page_test.mjs` | Linked list: controls, insert, clear, random |
| `monotonic_test.mjs` | Monotonic stack/queue keep their ordering |
| `pages_test.mjs` | `?mode=` handling, empty input, heap clear, graph load |
| `graph_test.mjs` | The unimplemented-algorithm message |
| `sort_test.mjs` | Sort-specific regression checks |

## Notes

- Chromium comes from the local Playwright cache; the path lives at the top
  of `cdp_driver.mjs`.
- Radix dropdowns open on `pointerdown`, so use the `pointerClick` helper
  rather than `element.click()`.
- GSAP animates SVG through inline styles, not attributes — read the
  *computed* style when asserting on a canvas.
