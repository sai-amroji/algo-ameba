import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Braces,
  Gauge,
  Layers,
  MonitorSmartphone,
  SlidersHorizontal,
  SquarePlay,
} from 'lucide-react';
import SiteNav from '@/components/SiteNav';
import { ROUTES } from '@/constants/routes';
import gsap from '@/gsapSetup';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

/** One mid-run insertion-sort frame, used as the hero specimen. */
const previewBars = [
  { value: 42, state: 'sorted' },
  { value: 58, state: 'sorted' },
  { value: 31, state: 'sorted' },
  { value: 66, state: 'sorted' },
  { value: 52, state: 'comparing' },
  { value: 74, state: 'default' },
  { value: 49, state: 'default' },
  { value: 63, state: 'default' },
  { value: 55, state: 'default' },
  { value: 70, state: 'default' },
] as const;

const stateColor = {
  sorted: 'var(--viz-bar-sorted-bg)',
  comparing: 'var(--viz-bar-comparing-bg)',
  default: 'var(--viz-bar-default-bg)',
};

const stateText = {
  sorted: 'var(--viz-bar-sorted-text)',
  comparing: 'var(--viz-bar-comparing-text)',
  default: 'var(--viz-bar-default-text)',
};

const features = [
  {
    icon: SquarePlay,
    title: 'Step-by-step playback',
    body: 'Play, pause, step forward and step back. Every frame is a labelled point in the algorithm, not an approximation.',
  },
  {
    icon: Layers,
    title: 'Multiple algorithms',
    body: 'Sorting, searching, trees, graphs, heaps, stacks, queues and linked lists. Switch variants from a dropdown on the same page.',
  },
  {
    icon: Gauge,
    title: 'Speed you control',
    body: 'A timeline slider runs from slow enough to read every comparison to fast enough to see the whole shape of the run.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Your own input',
    body: 'Type the values you want to test or generate a random set. Edge cases like duplicates and negative numbers are allowed.',
  },
  {
    icon: MonitorSmartphone,
    title: 'Works at any width',
    body: 'The canvas and controls reflow from a wide desktop down to a phone, without shrinking the labels out of reading size.',
  },
  {
    icon: Braces,
    title: 'Reference alongside',
    body: 'Open the side panel for the idea, the steps, the complexity and a code sample in Python, Java, C++, JavaScript or Go.',
  },
] as const;

const sortBars = [
  { char: 'S', height: 48 },
  { char: 'O', height: 86 },
  { char: 'R', height: 32 },
  { char: 'T', height: 64 },
] as const;

const LandingPage = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const tl = gsap.timeline({
        defaults: { duration: 0.5, ease: 'power2.out' },
      });

      tl.from('[data-hero]', { y: 14, autoAlpha: 0, stagger: 0.06 }).from(
        '[data-preview-bar]',
        {
          scaleY: 0.2,
          transformOrigin: 'bottom',
          stagger: 0.025,
          duration: 0.4,
          ease: 'power2.out',
        },
        '-=0.45'
      );
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="min-h-screen bg-background">
      <SiteNav />

      <main>
        {/* ── Hero ───────────────────────────────────────────────── */}
        <section className="mx-auto grid w-full max-w-[1200px] items-center gap-14 px-6 pb-20 pt-16 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 lg:pb-24 lg:pt-20">
          <div className="max-w-[520px]">
            <p
              data-hero
              className="font-mono text-xs text-muted-foreground"
            >
              Sorting · Searching · Structures
            </p>

            <h1
              data-hero
              className="mt-5 text-[2.75rem] leading-[1.04] text-foreground sm:text-[3.5rem] lg:text-[3.75rem]"
            >
              See every step
              <br />
              an algorithm takes
            </h1>

            <p
              data-hero
              className="mt-6 max-w-[46ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base"
            >
              Eight visualizers for the algorithms and data structures you meet
              in a first course. Play the run, stop on a comparison, and step
              backwards to see what changed.
            </p>

            <div data-hero className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(ROUTES.home)}
                className="btn-success h-10 px-4 text-sm"
              >
                Open the library
              </button>
              <a
                href="#how-it-works"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm text-foreground transition-colors hover:bg-secondary"
              >
                How it works
              </a>
            </div>

            <p data-hero className="mt-6 font-mono text-[11px] text-muted-foreground">
              Free · Open source · No account
            </p>
          </div>

          {/* Specimen card */}
          <div data-hero className="w-full">
            <figure
              ref={previewRef}
              className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(20,18,14,0.05)]"
            >
              <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
                <span className="font-mono text-[11px] text-muted-foreground">
                  Specimen 01 · Insertion sort
                </span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  step 04 / 18
                </span>
              </div>

              <div className="px-5 pb-4 pt-7">
                <div className="flex h-[196px] items-end justify-center gap-2">
                  {previewBars.map((bar) => (
                    <div
                      key={`${bar.value}-${bar.state}`}
                      className="flex min-w-0 flex-1 flex-col justify-end"
                    >
                      <div
                        data-preview-bar
                        className="flex w-full items-start justify-center rounded-t-[4px] pt-1.5 font-mono text-[10px] tabular-nums"
                        style={{
                          height: `${bar.value * 2.2}px`,
                          backgroundColor: stateColor[bar.state],
                          color: stateText[bar.state],
                        }}
                      >
                        {bar.value}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
                  key 52 · comparing with 66 · shift right
                </div>
              </div>

              <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border px-5 py-3">
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: 'var(--viz-bar-sorted-bg)' }}
                  />
                  sorted
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: 'var(--viz-bar-comparing-bg)' }}
                  />
                  comparing
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: 'var(--viz-bar-default-bg)',
                    }}
                  />
                  unsorted
                </span>
                <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                  n = 10
                </span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* ── What you get ───────────────────────────────────────── */}
        <section className="border-t border-border">
          <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-6 py-20 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
            <div>
              <p className="font-mono text-xs text-muted-foreground">
                In the notebook
              </p>
              <h2 className="mt-3 text-[2rem] leading-[1.12] text-foreground">
                Made to be
                <br />
                stepped through
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                The controls are the same on every page, so learning one
                visualizer teaches you the next.
              </p>
            </div>

            <div className="grid gap-x-12 sm:grid-cols-2">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="border-t border-border py-5">
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 text-muted-foreground"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <h3 className="text-[15px] font-medium text-foreground">
                        {feature.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                      {feature.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Categories ─────────────────────────────────────────── */}
        <section className="border-t border-border">
          <div className="mx-auto w-full max-w-[1200px] px-6 py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-xs text-muted-foreground">
                  Three ways in
                </p>
                <h2 className="mt-3 text-[2rem] leading-[1.12] text-foreground">
                  Explore the categories
                </h2>
              </div>
              <p className="max-w-[36ch] text-sm leading-relaxed text-muted-foreground">
                Each category opens its own visualizer with a matching reference
                panel.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {/* Sorting */}
              <button
                type="button"
                onClick={() => navigate(ROUTES.sort)}
                className="group flex flex-col rounded-xl border border-border bg-card p-5 text-left transition-colors duration-150 hover:border-foreground/25"
              >
                <div className="flex h-[136px] items-end justify-center gap-2">
                  {sortBars.map((bar, index) => (
                    <div
                      key={bar.char}
                      className="flex w-11 items-start justify-center rounded-t-[4px] pt-2 font-mono text-[11px]"
                      style={{
                        height: `${bar.height * 1.35}px`,
                        backgroundColor:
                          index === 1
                            ? 'var(--viz-bar-sorted-bg)'
                            : 'var(--viz-bar-default-bg)',
                        color:
                          index === 1
                            ? 'var(--viz-bar-sorted-text)'
                            : 'var(--viz-bar-default-text)',
                      }}
                    >
                      {bar.char}
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4">
                  <h3 className="text-[15px] font-medium text-foreground">
                    Sorting
                  </h3>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    5 algorithms
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  Bubble, selection, insertion, merge and quick sort, with the
                  compared pair and the placed bars marked.
                </p>
              </button>

              {/* Searching */}
              <button
                type="button"
                onClick={() => navigate(ROUTES.search)}
                className="group flex flex-col rounded-xl border border-border bg-card p-5 text-left transition-colors duration-150 hover:border-foreground/25"
              >
                <div className="flex h-[136px] items-center justify-center gap-1.5">
                  {['F', 'I', 'N', 'D'].map((char, index) => (
                    <div
                      key={char}
                      className="flex h-14 w-14 items-center justify-center rounded-lg border font-mono text-base"
                      style={
                        index === 3
                          ? {
                              backgroundColor: 'var(--viz-search-found-bg)',
                              borderColor: 'var(--viz-search-found-bg)',
                              color: 'var(--viz-search-found-text)',
                            }
                          : {
                              backgroundColor: 'var(--viz-search-default-bg)',
                              borderColor: 'var(--viz-search-default-bg)',
                              color: 'var(--viz-search-default-text)',
                            }
                      }
                    >
                      {char}
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4">
                  <h3 className="text-[15px] font-medium text-foreground">
                    Searching
                  </h3>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    2 algorithms
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  Linear and binary search, showing the live range, the midpoint
                  and the discarded half.
                </p>
              </button>

              {/* Structures */}
              <button
                type="button"
                onClick={() => navigate(ROUTES.tree)}
                className="group flex flex-col rounded-xl border border-border bg-card p-5 text-left transition-colors duration-150 hover:border-foreground/25"
              >
                <div className="flex h-[136px] items-center justify-center">
                  <svg
                    viewBox="0 0 220 120"
                    className="h-full w-full max-w-[220px]"
                    aria-hidden="true"
                  >
                    <line
                      x1="110"
                      y1="34"
                      x2="62"
                      y2="72"
                      stroke="var(--edge)"
                      strokeWidth="1.5"
                    />
                    <line
                      x1="110"
                      y1="34"
                      x2="158"
                      y2="72"
                      stroke="var(--edge)"
                      strokeWidth="1.5"
                    />
                    <line
                      x1="62"
                      y1="72"
                      x2="38"
                      y2="104"
                      stroke="var(--edge)"
                      strokeWidth="1.5"
                    />
                    <line
                      x1="62"
                      y1="72"
                      x2="86"
                      y2="104"
                      stroke="var(--edge)"
                      strokeWidth="1.5"
                    />
                    {[
                      { x: 110, y: 30, char: 'T', found: true },
                      { x: 62, y: 74, char: 'R', found: false },
                      { x: 158, y: 74, char: 'E', found: false },
                      { x: 38, y: 106, char: 'E', found: false },
                      { x: 86, y: 106, char: 'E', found: false },
                    ].map((node) => (
                      <g key={`${node.x}-${node.y}`}>
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r="15"
                          fill={
                            node.found
                              ? 'var(--viz-search-found-bg)'
                              : 'var(--viz-item-bg)'
                          }
                          stroke={
                            node.found
                              ? 'var(--viz-search-found-bg)'
                              : 'var(--viz-item-border)'
                          }
                          strokeWidth="1.5"
                        />
                        <text
                          x={node.x}
                          y={node.y + 4}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill={
                            node.found
                              ? 'var(--viz-search-found-text)'
                              : 'var(--viz-item-text)'
                          }
                        >
                          {node.char}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
                <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4">
                  <h3 className="text-[15px] font-medium text-foreground">
                    Data structures
                  </h3>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    6 visualizers
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  Trees, heaps, graphs, stacks, queues and linked lists, each
                  with its own operations and traversal order.
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* ── How it works ───────────────────────────────────────── */}
        <section id="how-it-works" className="border-t border-border">
          <div className="mx-auto w-full max-w-[1200px] px-6 py-20">
            <div className="max-w-[520px]">
              <p className="font-mono text-xs text-muted-foreground">
                A short walkthrough
              </p>
              <h2 className="mt-3 text-[2rem] leading-[1.12] text-foreground">
                How it works
              </h2>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {[
                {
                  title: 'Choose a visualizer',
                  body: 'Pick a category from the library, then switch algorithms or traversal types in the toolbar without leaving the page.',
                },
                {
                  title: 'Set the data',
                  body: 'Type your own values or generate a random set. The canvas and the reference panel fill in together.',
                },
                {
                  title: 'Step through it',
                  body: 'Press play, or use next and previous to hold a single comparison. Drag the speed slider to change the pace.',
                },
              ].map((step, index) => (
                <div key={step.title} className="border-t border-border pt-5">
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    0{index + 1}
                  </span>
                  <h3 className="mt-3 text-[17px] font-medium text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Closing action ─────────────────────────────────────── */}
        <section className="border-t border-border">
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[1.75rem] leading-[1.15] text-foreground">
                Pick an algorithm and step through it
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Everything is free, and nothing needs an account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.home)}
              className="btn-success h-10 shrink-0 px-4 text-sm"
            >
              Open the library
            </button>
          </div>
        </section>
      </main>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <footer className="border-t border-border">
        <div className="mx-auto w-full max-w-[1200px] px-6 py-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <img src="/Ameba.svg" alt="" className="h-7 w-7" />
              <span className="font-display text-[1.1rem] text-foreground">
                Algo Ameba
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-[13px]">
              <button
                type="button"
                onClick={() => navigate(ROUTES.home)}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Library
              </button>
              <button
                type="button"
                onClick={() => navigate(ROUTES.about)}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                About
              </button>
              <a
                href="https://github.com/sai-amroji/algo-ameba"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                GitHub
              </a>
            </div>
          </div>

          <p className="mt-8 border-t border-border pt-6 font-mono text-[11px] text-muted-foreground">
            Built with React, TypeScript and GSAP. Open source.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
