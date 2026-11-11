import { useNavigate } from 'react-router-dom';
import SiteNav from '@/components/SiteNav';
import { ROUTES } from '@/constants/routes';

const categories = [
  { label: 'Sorting', route: ROUTES.sort, meta: '5 algorithms' },
  { label: 'Searching', route: ROUTES.search, meta: '2 algorithms' },
  { label: 'Trees', route: ROUTES.tree, meta: '5 types' },
  { label: 'Heaps', route: ROUTES.heap, meta: 'insert · pop' },
  { label: 'Graphs', route: ROUTES.graph, meta: '5 algorithms' },
  { label: 'Stacks', route: ROUTES.stack, meta: 'LIFO' },
  { label: 'Queues', route: ROUTES.queue, meta: 'FIFO' },
  { label: 'Linked lists', route: ROUTES.linkedlist, meta: 'nodes · pointers' },
] as const;

const AboutPage = () => {
  const navigate = useNavigate();

  return (
    <div className="algo-shell page-enter">
      <SiteNav current="about" />

      <main className="mx-auto w-full max-w-[1200px] px-6 pb-24 pt-14">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-20">
          <div className="max-w-[620px]">
            <p className="font-mono text-xs text-muted-foreground">About</p>
            <h1 className="mt-3 text-[2.5rem] leading-[1.08] text-foreground md:text-[3rem]">
              Algo Ameba
            </h1>

            <div className="mt-6 space-y-5 text-[15px] leading-relaxed text-muted-foreground">
              <p>
                Algo Ameba is a visual playground for understanding algorithms
                through step-by-step animations. Each visualizer runs a real
                algorithm and turns every state change into a frame you can
                pause on, step past and step back through.
              </p>
              <p>
                The library covers sorting and searching, plus trees, heaps,
                graphs, stacks, queues and linked lists. One shared toolbar
                drives playback on every page, and the reference panel holds the
                idea, the steps, the complexity and a code sample in five
                languages.
              </p>
              <p>
                The project is open source and built with React, TypeScript and
                GSAP. There is no account, no tracking and no paid tier.
              </p>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(ROUTES.home)}
                className="btn-success h-10 px-4 text-sm"
              >
                Open the library
              </button>
              <a
                href="https://github.com/sai-amroji/algo-ameba"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm text-foreground transition-colors hover:bg-secondary"
              >
                View source
              </a>
            </div>
          </div>

          <aside className="self-start rounded-xl border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-[15px] font-medium text-foreground">
                What is in the library
              </h2>
            </div>
            <ul>
              {categories.map((category) => (
                <li key={category.label}>
                  <button
                    type="button"
                    onClick={() => navigate(category.route)}
                    className="flex w-full items-baseline justify-between gap-4 border-b border-border px-5 py-3 text-left transition-colors last:border-b-0 hover:bg-secondary"
                  >
                    <span className="text-sm text-foreground">
                      {category.label}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {category.meta}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default AboutPage;
