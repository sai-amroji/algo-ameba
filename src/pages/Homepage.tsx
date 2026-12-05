import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Search } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import {
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from 'react';
import * as d3 from 'd3';
import gsap from '@/gsapSetup';
import { useGSAP } from '@gsap/react';
import SiteNav from '@/components/SiteNav';

const RightArrow = ({ className = 'w-5 h-5' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={2.5}
    stroke="currentColor"
    className={className}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
    />
  </svg>
);

const graphLetters = ['G', 'R', 'A', 'P', 'H'];

type HierarchyPrefix = 'tree' | 'heap';

type HomepageGraphNode = {
  id: number;
  label: string;
  x: number;
  y: number;
};

type HomepageGraphLink = { source: number; target: number };

const GRAPH_HOVER_NODES = [0, 1, 2, 3, 4];

const buildRandomHomepageGraph = (): {
  nodes: HomepageGraphNode[];
  links: HomepageGraphLink[];
} => {
  const simWidth = 1000;
  const simHeight = 400;
  const nodeRadius = 25;
  const nodeCount = graphLetters.length;

  const simNodes = Array.from({ length: nodeCount }, (_, i) => ({
    id: i,
    label: graphLetters[i],
    x: Math.random() * (simWidth - nodeRadius * 2) + nodeRadius,
    y: Math.random() * (simHeight - nodeRadius * 2) + nodeRadius,
  }));

  const simLinks: { source: number; target: number }[] = [];
  for (let i = 0; i < nodeCount; i += 1) {
    if (i < nodeCount - 1) {
      simLinks.push({ source: i, target: i + 1 });
    }
    const randomTarget = Math.floor(Math.random() * nodeCount);
    if (randomTarget !== i) {
      simLinks.push({ source: i, target: randomTarget });
    }
  }

  const simulation = d3
    .forceSimulation(simNodes as d3.SimulationNodeDatum[])
    .force(
      'link',
      d3
        .forceLink(simLinks)
        .id((d: d3.SimulationNodeDatum) => (d as { id: number }).id)
        .distance(100)
    )
    .force('charge', d3.forceManyBody().strength(-150))
    .force('center', d3.forceCenter(simWidth / 2, simHeight / 2))
    .force('collision', d3.forceCollide().radius(nodeRadius + 10))
    .force('bounds', () => {
      simNodes.forEach((node) => {
        const margin = nodeRadius;
        if (node.x - margin < 0) node.x = margin;
        if (node.x + margin > simWidth) node.x = simWidth - margin;
        if (node.y - margin < 0) node.y = margin;
        if (node.y + margin > simHeight) node.y = simHeight - margin;
      });
    });

  simulation.stop();
  for (let tick = 0; tick < 400; tick += 1) {
    simulation.tick();
  }

  const linkId = (end: number | { id: number }) =>
    typeof end === 'number' ? end : end.id;

  return {
    nodes: simNodes.map((node) => ({
      id: node.id,
      label: node.label,
      x: node.x,
      y: node.y,
    })),
    // forceLink mutates source/target into node objects — normalize back to ids
    links: simLinks.map((link) => ({
      source: linkId(link.source),
      target: linkId(link.target),
    })),
  };
};
const TREE_HOVER_PATH = ['0', '0-0', '0-0-0'];
const HEAP_HOVER_PATH = ['0', '0-0', '0-0-0'];

const getHierarchyPathId = (
  node: d3.HierarchyNode<{ num: string | number }>
): string => {
  if (!node.parent) return '0';
  const parentId = getHierarchyPathId(node.parent);
  const index = node.parent.children?.indexOf(node) ?? 0;
  return `${parentId}-${index}`;
};

type LibraryCardProps = {
  index: string;
  title: string;
  meta: string;
  description: string;
  cardRef: RefObject<HTMLDivElement | null>;
  onEnter: () => void;
  onLeave: () => void;
  onOpen: () => void;
  hidden?: boolean;
  overlay?: ReactNode;
  children: ReactNode;
};

const LibraryCard = ({
  index,
  title,
  meta,
  description,
  cardRef,
  onEnter,
  onLeave,
  onOpen,
  hidden = false,
  overlay,
  children,
}: LibraryCardProps) => (
  <article
    ref={cardRef}
    onMouseEnter={onEnter}
    onMouseLeave={onLeave}
    className={`group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors duration-150 hover:border-foreground/25 ${
      hidden ? 'hidden' : ''
    }`}
  >
    {overlay}
    <div className="flex items-baseline justify-between gap-4 px-5 pt-4">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {index}
        </span>
        <h2 className="text-[15px] font-medium text-foreground">{title}</h2>
      </div>
      <span className="font-mono text-[11px] text-muted-foreground">
        {meta}
      </span>
    </div>

    <div className="library-visual flex h-[188px] items-center justify-center overflow-hidden px-5">
      {children}
    </div>

    <div className="mt-auto flex items-end justify-between gap-4 border-t border-border px-5 py-4">
      <p className="max-w-[42ch] text-[13px] leading-relaxed text-muted-foreground">
        {description}
      </p>
      <ArrowUpRight
        className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
        strokeWidth={1.5}
      />
    </div>

    <button
      type="button"
      onClick={onOpen}
      className="absolute inset-0 rounded-xl"
      aria-label={`Open ${title}`}
    />
  </article>
);

const Homepage = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const svgHeapRef = useRef<SVGSVGElement>(null); // Added ref for Heap
  const searchCardRef = useRef<HTMLDivElement>(null);
  const searchHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const sortCardRef = useRef<HTMLDivElement>(null);
  const sortHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const stackCardRef = useRef<HTMLDivElement>(null);
  const stackHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const queueCardRef = useRef<HTMLDivElement>(null);
  const queueHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const linkedListCardRef = useRef<HTMLDivElement>(null);
  const linkedListPointerRef = useRef<HTMLDivElement>(null);
  const linkedListHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const treeCardRef = useRef<HTMLDivElement>(null);
  const treeHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const graphCardRef = useRef<HTMLDivElement>(null);
  const graphHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const greedyCardRef = useRef<HTMLDivElement>(null);
  const dpCardRef = useRef<HTMLDivElement>(null);
  const slidingWindowCardRef = useRef<HTMLDivElement>(null);
  const segmentTreeCardRef = useRef<HTMLDivElement>(null);
  const trieCardRef = useRef<HTMLDivElement>(null);
  const heapCardRef = useRef<HTMLDivElement>(null);
  const heapHoverTimelineRef = useRef<gsap.core.Timeline | null>(null);

  const treeData = {
    num: 'T',
    children: [
      {
        num: 'R',
        children: [
          { num: 'E', children: [] },
          { num: 'E', children: [] },
        ],
      },
      {
        num: 'A',
        children: [
          { num: 'L', children: [] },
          { num: 'G', children: [] },
        ],
      },
    ],
  };

  // Valid Max-Heap Data structure
  const heapData = {
    num: 'H',
    children: [
      {
        num: 'E',
        children: [
          { num: 'A', children: [] },
          { num: 'P', children: [] },
        ],
      },
      {
        num: 'S',
        children: [
          { num: 10, children: [] },
          { num: 25, children: [] },
        ],
      },
    ],
  };

  const [graphNodes, setGraphNodes] = useState<HomepageGraphNode[]>([]);
  const [graphLinks, setGraphLinks] = useState<HomepageGraphLink[]>([]);
  const [query, setQuery] = useState('');

  const matches = (...terms: string[]) => {
    const q = query.trim().toLowerCase();
    return !q || terms.some((term) => term.toLowerCase().includes(q));
  };

  useEffect(() => {
    const graph = buildRandomHomepageGraph();
    setGraphNodes(graph.nodes);
    setGraphLinks(graph.links);
  }, []);

  const sortingBars = [
    { char: 'S', height: 75 },
    { char: 'O', height: 175 },
    { char: 'R', height: 45 },
    { char: 'T', height: 75 },
    { char: 'I', height: 89 },
    { char: 'N', height: 99 },
    { char: 'G', height: 230 },
  ];
  // TREE EFFECT
  useEffect(() => {
    if (!svgRef.current) return;
    drawHierarchy(svgRef.current, treeData, 'tree');
  }, [treeData]);

  // HEAP EFFECT
  useEffect(() => {
    if (!svgHeapRef.current) return;
    drawHierarchy(svgHeapRef.current, heapData, 'heap');
  }, [heapData]);

  const { contextSafe } = useGSAP({ scope: searchCardRef });

  const resetSearchLetters = contextSafe(() => {
    const letters = gsap.utils.toArray<HTMLElement>('.search-letter');
    searchHoverTimelineRef.current?.kill();
    searchHoverTimelineRef.current = null;

    gsap.to(letters, {
      backgroundColor: 'var(--demo-default)',
      x: 0,
      scale: 1,
      duration: 0.2,
      overwrite: 'auto',
    });
  });

  const playSearchHover = contextSafe(() => {
    const letters = gsap.utils.toArray<HTMLElement>('.search-letter');
    if (!letters.length) return;

    const startIndex = Math.floor(gsap.utils.random(0, letters.length - 1, 1));
    const stopIndex = Math.floor(
      gsap.utils.random(startIndex, letters.length - 1, 1)
    );

    searchHoverTimelineRef.current?.kill();

    gsap.set(letters, {
      backgroundColor: 'var(--demo-default)',
      x: 0,
      scale: 1,
      overwrite: 'auto',
    });

    const tl = gsap.timeline();

    for (let index = startIndex; index <= stopIndex; index += 1) {
      tl.to(letters[index], {
        backgroundColor: 'var(--demo-active)',
        x: 12,
        duration: 0.18,
        ease: 'power2.out',
      });

      if (index > startIndex) {
        tl.to(
          letters[index - 1],
          {
            x: 0,
            duration: 0.14,
            ease: 'power1.out',
          },
          '<'
        );
      }
    }

    tl.to(letters[stopIndex], {
      backgroundColor: 'var(--demo-found)',
      x: 0,
      scale: 1.08,
      duration: 0.24,
      ease: 'power2.out',
    });

    searchHoverTimelineRef.current = tl;
  });

  const { contextSafe: sortingContextSafe } = useGSAP({ scope: sortCardRef });

  const resetSortingBars = sortingContextSafe(() => {
    const bars = gsap.utils.toArray<HTMLElement>('.sorting-bar');
    sortHoverTimelineRef.current?.kill();
    sortHoverTimelineRef.current = null;

    gsap.to(bars, {
      backgroundColor: 'var(--demo-default)',
      duration: 0.2,
      overwrite: 'auto',
    });

    bars.forEach((bar) => {
      const baseHeight = Number(bar.dataset.baseHeight || 75);
      gsap.to(bar, {
        height: baseHeight,
        duration: 0.24,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });
  });

  const playSortingHover = sortingContextSafe(() => {
    const bars = gsap.utils.toArray<HTMLElement>('.sorting-bar');
    if (bars.length < 2) return;

    sortHoverTimelineRef.current?.kill();

    const firstIndex = Math.floor(gsap.utils.random(0, bars.length - 1, 1));
    let secondIndex = Math.floor(gsap.utils.random(0, bars.length - 1, 1));
    while (secondIndex === firstIndex) {
      secondIndex = Math.floor(gsap.utils.random(0, bars.length - 1, 1));
    }

    const firstBar = bars[firstIndex];
    const secondBar = bars[secondIndex];
    const firstBase = Number(firstBar.dataset.baseHeight || 75);
    const secondBase = Number(secondBar.dataset.baseHeight || 75);

    const firstSwapHeight = Math.max(40, Math.round(secondBase * 0.75));
    const secondSwapHeight = Math.min(250, Math.round(firstBase * 1.2));

    gsap.set(bars, {
      backgroundColor: 'var(--demo-default)',
      overwrite: 'auto',
    });

    const tl = gsap.timeline();

    tl.to([firstBar, secondBar], {
      backgroundColor: 'var(--demo-active)',
      duration: 0.15,
      ease: 'power1.out',
    });

    tl.to(firstBar, {
      height: firstSwapHeight,
      duration: 0.3,
      ease: 'power2.inOut',
    });

    tl.to(
      secondBar,
      {
        height: secondSwapHeight,
        duration: 0.3,
        ease: 'power2.inOut',
      },
      '<'
    );

    tl.to([firstBar, secondBar], {
      backgroundColor: 'var(--demo-found)',
      duration: 0.18,
      ease: 'power1.out',
    });

    sortHoverTimelineRef.current = tl;
  });

  const { contextSafe: stackContextSafe } = useGSAP({ scope: stackCardRef });

  const resetStackHover = stackContextSafe(() => {
    const stackItems = gsap.utils.toArray<HTMLElement>('.stack-item');
    stackHoverTimelineRef.current?.kill();
    stackHoverTimelineRef.current = null;

    gsap.to(stackItems, {
      y: 0,
      rotation: 0,
      scale: 1,
      backgroundColor: 'var(--demo-default)',
      duration: 0.2,
      ease: 'power1.out',
      overwrite: 'auto',
    });
  });

  const playStackHover = stackContextSafe(() => {
    const stackItems = gsap.utils.toArray<HTMLElement>('.stack-item');
    if (!stackItems.length) return;

    const topItem = stackItems[0];
    stackHoverTimelineRef.current?.kill();

    gsap.set(stackItems, {
      y: 0,
      rotation: 0,
      scale: 1,
      backgroundColor: 'var(--demo-default)',
      overwrite: 'auto',
    });

    const tl = gsap.timeline();

    tl.to(topItem, {
      backgroundColor: 'var(--demo-active)',
      y: -28,
      duration: 0.26,
      ease: 'power2.out',
    });

    tl.to(topItem, {
      rotation: -12,
      scale: 1.06,
      transformOrigin: '50% 100%',
      duration: 0.2,
      ease: 'power2.out',
    });

    tl.to(topItem, {
      backgroundColor: 'var(--demo-found)',
      duration: 0.16,
      ease: 'power1.out',
    });

    stackHoverTimelineRef.current = tl;
  });

  const { contextSafe: queueContextSafe } = useGSAP({ scope: queueCardRef });

  const resetQueueHover = queueContextSafe(() => {
    const queueItems = gsap.utils.toArray<HTMLElement>('.queue-item');
    queueHoverTimelineRef.current?.kill();
    queueHoverTimelineRef.current = null;

    gsap.to(queueItems, {
      x: 0,
      y: 0,
      rotation: 0,
      scale: 1,
      opacity: 1,
      backgroundColor: 'var(--demo-default)',
      duration: 0.22,
      ease: 'power1.out',
      overwrite: 'auto',
    });
  });

  const playQueueHover = queueContextSafe(() => {
    const queueItems = gsap.utils.toArray<HTMLElement>('.queue-item');
    if (!queueItems.length) return;

    const dequeueItem = queueItems[queueItems.length - 1];
    const frontItem = queueItems[0];
    if (!dequeueItem || !frontItem) return;

    queueHoverTimelineRef.current?.kill();

    gsap.set(queueItems, {
      x: 0,
      y: 0,
      rotation: 0,
      scale: 1,
      opacity: 1,
      backgroundColor: 'var(--demo-default)',
      overwrite: 'auto',
    });

    const dequeueRect = dequeueItem.getBoundingClientRect();
    const frontRect = frontItem.getBoundingClientRect();
    const gap = 18;
    const moveToFrontX = frontRect.left - dequeueRect.left - gap;
    const remainingItems = queueItems.slice(0, -1);
    const forwardShift = 22;

    const tl = gsap.timeline();

    tl.to(dequeueItem, {
      backgroundColor: 'var(--demo-active)',
      duration: 0.14,
      ease: 'power1.out',
    });

    tl.to(dequeueItem, {
      x: 56,
      y: -36,
      rotation: 12,
      duration: 0.24,
      ease: 'power2.out',
    });

    tl.to(dequeueItem, {
      opacity: 0,
      duration: 0.14,
      ease: 'power1.in',
    });

    tl.to(
      remainingItems,
      {
        x: forwardShift,
        duration: 0.28,
        ease: 'power2.out',
        stagger: 0.03,
      },
      '<'
    );

    tl.set(dequeueItem, {
      x: moveToFrontX - 28,
      y: -10,
      rotation: -8,
    });

    tl.to(dequeueItem, {
      opacity: 1,
      x: moveToFrontX,
      y: 0,
      rotation: 0,
      duration: 0.42,
      ease: 'power2.inOut',
    });

    tl.to(
      remainingItems,
      {
        x: 200,
        duration: 0.24,
        ease: 'power2.inOut',
        stagger: 0.02,
      },
      '<0.12'
    );

    tl.to(dequeueItem, {
      backgroundColor: 'var(--demo-found)',
      duration: 0.18,
      ease: 'power1.out',
    });

    queueHoverTimelineRef.current = tl;
  });

  const { contextSafe: linkedListContextSafe } = useGSAP({
    scope: linkedListCardRef,
  });

  const resetHierarchyHover = (
    prefix: HierarchyPrefix,
    timelineRef: MutableRefObject<gsap.core.Timeline | null>
  ) => {
    timelineRef.current?.kill();
    timelineRef.current = null;

    gsap.to(`.${prefix}-node-circle`, {
      fill: 'var(--viz-item-bg)',
      stroke: 'var(--viz-item-border)',
      strokeWidth: 2,
      duration: 0.2,
      overwrite: 'auto',
    });

    gsap.to(`.${prefix}-link`, {
      stroke: 'var(--edge)',
      strokeWidth: 2,
      duration: 0.2,
      overwrite: 'auto',
    });
  };

  const playHierarchyHover = (
    prefix: HierarchyPrefix,
    pathIds: string[],
    timelineRef: MutableRefObject<gsap.core.Timeline | null>
  ) => {
    timelineRef.current?.kill();

    gsap.set(`.${prefix}-node-circle`, {
      fill: 'var(--viz-item-bg)',
      stroke: 'var(--viz-item-border)',
      strokeWidth: 2,
      overwrite: 'auto',
    });

    gsap.set(`.${prefix}-link`, {
      stroke: 'var(--edge)',
      strokeWidth: 2,
      overwrite: 'auto',
    });

    const tl = gsap.timeline();

    pathIds.forEach((pathId, index) => {
      const nodeSelector = `#${prefix}-node-${pathId}`;

      tl.to(nodeSelector, {
        fill: 'var(--demo-active)',
        stroke: 'var(--demo-active)',
        strokeWidth: 3,
        duration: 0.22,
        ease: 'power2.out',
      });

      if (index > 0) {
        const prevId = pathIds[index - 1];
        const edgeSelector = `#${prefix}-link-${prevId}-${pathId}`;

        tl.to(
          edgeSelector,
          {
            stroke: 'var(--demo-active)',
            strokeWidth: 3,
            duration: 0.22,
            ease: 'power2.out',
          },
          '<0.08'
        );
      }

      if (index > 0) {
        const prevId = pathIds[index - 1];
        tl.to(
          `#${prefix}-node-${prevId}`,
          {
            fill: 'var(--viz-item-bg)',
            stroke: 'var(--viz-item-border)',
            strokeWidth: 2,
            duration: 0.14,
            ease: 'power1.out',
          },
          '<0.12'
        );

        if (index > 1) {
          const edgeBeforePrev = `#${prefix}-link-${pathIds[index - 2]}-${prevId}`;
          tl.to(
            edgeBeforePrev,
            {
              stroke: 'var(--edge)',
              strokeWidth: 2,
              duration: 0.14,
              ease: 'power1.out',
            },
            '<'
          );
        }
      }
    });

    const lastId = pathIds[pathIds.length - 1];
    const prevLastId = pathIds[pathIds.length - 2];

    tl.to(`#${prefix}-node-${lastId}`, {
      fill: 'var(--demo-found)',
      stroke: 'var(--demo-found)',
      strokeWidth: 3,
      duration: 0.28,
      ease: 'power2.out',
    });

    if (prevLastId) {
      tl.to(
        `#${prefix}-link-${prevLastId}-${lastId}`,
        {
          stroke: 'var(--demo-found)',
          strokeWidth: 3,
          duration: 0.28,
          ease: 'power2.out',
        },
        '<'
      );
    }

    timelineRef.current = tl;
  };

  // TREE ANIMATIONS
  const { contextSafe: treeContextSafe } = useGSAP({ scope: treeCardRef });

  const resetTreeHover = treeContextSafe(() => {
    resetHierarchyHover('tree', treeHoverTimelineRef);
  });

  const playTreeHover = treeContextSafe(() => {
    playHierarchyHover('tree', TREE_HOVER_PATH, treeHoverTimelineRef);
  });

  // HEAP ANIMATIONS
  const { contextSafe: heapContextSafe } = useGSAP({ scope: heapCardRef });

  const resetHeapHover = heapContextSafe(() => {
    resetHierarchyHover('heap', heapHoverTimelineRef);
  });

  const playHeapHover = heapContextSafe(() => {
    playHierarchyHover('heap', HEAP_HOVER_PATH, heapHoverTimelineRef);
  });

  // GRAPH ANIMATIONS
  const { contextSafe: graphContextSafe } = useGSAP({ scope: graphCardRef });

  const resetGraphHover = graphContextSafe(() => {
    graphHoverTimelineRef.current?.kill();
    graphHoverTimelineRef.current = null;

    gsap.to('.graph-node', {
      fill: 'var(--viz-item-bg)',
      stroke: 'var(--viz-item-border)',
      strokeWidth: 2,
      duration: 0.2,
      overwrite: 'auto',
    });

    gsap.to('.graph-edge', {
      stroke: 'var(--edge)',
      strokeWidth: 3,
      duration: 0.2,
      overwrite: 'auto',
    });
  });

  const playGraphHover = graphContextSafe(() => {
    graphHoverTimelineRef.current?.kill();

    gsap.set('.graph-node', {
      fill: 'var(--viz-item-bg)',
      stroke: 'var(--viz-item-border)',
      strokeWidth: 2,
      overwrite: 'auto',
    });

    gsap.set('.graph-edge', {
      stroke: 'var(--edge)',
      strokeWidth: 3,
      overwrite: 'auto',
    });

    const tl = gsap.timeline();
    const pathNodes = GRAPH_HOVER_NODES;

    tl.to(`#graph-node-${pathNodes[0]}`, {
      fill: 'var(--demo-active)',
      stroke: 'var(--demo-active)',
      strokeWidth: 3,
      duration: 0.22,
      ease: 'power2.out',
    });

    for (let i = 0; i < pathNodes.length - 1; i += 1) {
      const source = pathNodes[i];
      const target = pathNodes[i + 1];

      tl.to(`#graph-edge-${source}-${target}`, {
        stroke: 'var(--demo-active)',
        strokeWidth: 4,
        duration: 0.28,
        ease: 'power2.out',
      });

      tl.to(
        `#graph-node-${target}`,
        {
          fill: 'var(--demo-active)',
          stroke: 'var(--demo-active)',
          strokeWidth: 3,
          duration: 0.22,
          ease: 'power2.out',
        },
        '<0.08'
      );

      if (i > 0) {
        const prev = pathNodes[i - 1];
        tl.to(
          `#graph-node-${prev}`,
          {
            fill: 'var(--viz-item-bg)',
            stroke: 'var(--viz-item-border)',
            strokeWidth: 2,
            duration: 0.14,
            ease: 'power1.out',
          },
          '<0.1'
        );

        tl.to(
          `#graph-edge-${pathNodes[i - 1]}-${source}`,
          {
            stroke: 'var(--edge)',
            strokeWidth: 3,
            duration: 0.14,
            ease: 'power1.out',
          },
          '<'
        );
      }
    }

    const lastNode = pathNodes[pathNodes.length - 1];
    const prevNode = pathNodes[pathNodes.length - 2];

    tl.to(`#graph-node-${lastNode}`, {
      fill: 'var(--demo-found)',
      stroke: 'var(--demo-found)',
      strokeWidth: 3,
      duration: 0.28,
      ease: 'power2.out',
    });

    tl.to(
      `#graph-edge-${prevNode}-${lastNode}`,
      {
        stroke: 'var(--demo-found)',
        strokeWidth: 4,
        duration: 0.28,
        ease: 'power2.out',
      },
      '<'
    );

    graphHoverTimelineRef.current = tl;
  });

  const getLinkedPointerPosition = (
    node: HTMLElement,
    container: HTMLElement
  ) => {
    const nodeRect = node.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const pointerWidth = linkedListPointerRef.current?.offsetWidth ?? 88;
    const pointerHeight = linkedListPointerRef.current?.offsetHeight ?? 34;
    const rawX =
      nodeRect.left -
      containerRect.left +
      nodeRect.width / 2 -
      pointerWidth / 2;
    const rawY = nodeRect.top - containerRect.top - pointerHeight - 8;

    return {
      x: Math.max(8, Math.min(rawX, containerRect.width - pointerWidth - 8)),
      y: Math.max(8, rawY),
    };
  };

  const resetLinkedListHover = linkedListContextSafe(() => {
    const nodes = gsap.utils.toArray<HTMLElement>('.linked-node');
    const pointer = linkedListPointerRef.current;
    const container = linkedListCardRef.current;

    linkedListHoverTimelineRef.current?.kill();
    linkedListHoverTimelineRef.current = null;

    gsap.to(nodes, {
      backgroundColor: 'var(--demo-default)',
      scale: 1,
      duration: 0.18,
      overwrite: 'auto',
    });

    if (pointer && container && nodes.length) {
      const startPos = getLinkedPointerPosition(nodes[0], container);
      gsap.to(pointer, {
        x: startPos.x,
        y: startPos.y,
        opacity: 1,
        duration: 0.2,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  });

  const playLinkedListHover = linkedListContextSafe(() => {
    const nodes = gsap.utils.toArray<HTMLElement>('.linked-node');
    const pointer = linkedListPointerRef.current;
    const container = linkedListCardRef.current;

    if (!nodes.length || !pointer || !container) return;

    linkedListHoverTimelineRef.current?.kill();

    const stopIndex = Math.floor(gsap.utils.random(0, nodes.length - 1, 1));
    const startPos = getLinkedPointerPosition(nodes[0], container);

    gsap.set(nodes, {
      backgroundColor: 'var(--demo-default)',
      scale: 1,
      overwrite: 'auto',
    });

    gsap.set(pointer, {
      x: startPos.x,
      y: startPos.y,
      opacity: 1,
      overwrite: 'auto',
    });

    const tl = gsap.timeline();

    for (let index = 0; index <= stopIndex; index += 1) {
      const pos = getLinkedPointerPosition(nodes[index], container);

      tl.to(pointer, {
        x: pos.x,
        y: pos.y,
        duration: 0.34,
        ease: 'power2.out',
      });

      tl.to(
        nodes[index],
        {
          backgroundColor: 'var(--demo-active)',
          duration: 0.12,
          ease: 'power1.out',
        },
        '<'
      );

      if (index > 0) {
        tl.to(
          nodes[index - 1],
          {
            backgroundColor: 'var(--demo-default)',
            duration: 0.1,
            ease: 'power1.out',
          },
          '<'
        );
      }
    }

    tl.to(nodes[stopIndex], {
      backgroundColor: 'var(--demo-found)',
      scale: 1.06,
      duration: 0.24,
      ease: 'power2.out',
    });

    linkedListHoverTimelineRef.current = tl;
  });

  useEffect(() => {
    if (!linkedListCardRef.current || !linkedListPointerRef.current) return;

    const firstNode = linkedListCardRef.current.querySelector(
      '.linked-node'
    ) as HTMLElement | null;
    if (!firstNode) return;

    const pos = getLinkedPointerPosition(firstNode, linkedListCardRef.current);
    gsap.set(linkedListPointerRef.current, {
      x: pos.x,
      y: pos.y,
      opacity: 1,
    });
  }, []);

  useEffect(() => {
    return () => {
      searchHoverTimelineRef.current?.kill();
      searchHoverTimelineRef.current = null;
      sortHoverTimelineRef.current?.kill();
      sortHoverTimelineRef.current = null;
      stackHoverTimelineRef.current?.kill();
      stackHoverTimelineRef.current = null;
      queueHoverTimelineRef.current?.kill();
      queueHoverTimelineRef.current = null;
      linkedListHoverTimelineRef.current?.kill();
      linkedListHoverTimelineRef.current = null;
      treeHoverTimelineRef.current?.kill();
      treeHoverTimelineRef.current = null;
      graphHoverTimelineRef.current?.kill();
      graphHoverTimelineRef.current = null;
      heapHoverTimelineRef.current?.kill();
      heapHoverTimelineRef.current = null;
    };
  }, []);

  // Reusable function to draw both Tree and Heap cohesively
  const drawHierarchy = (
    svgElement: SVGSVGElement,
    data: { num: string | number; children?: unknown[] },
    prefix: HierarchyPrefix
  ) => {
    const w = 600;
    const height = 300;
    const margins = { top: 40, right: 20, bottom: 40, left: 20 };

    d3.select(svgElement).selectAll('*').remove();

    const svg = d3
      .select(svgElement)
      .append('g')
      .attr('transform', `translate(${margins.left},${margins.top})`);

    const root = d3.hierarchy(data);
    const treeLayout = d3
      .tree<any>()
      .size([
        w - margins.left - margins.right,
        height - margins.top - margins.bottom,
      ]);

    treeLayout(root);

    svg
      .selectAll('.link')
      .data(root.links())
      .enter()
      .append('path')
      .attr('class', `link ${prefix}-link`)
      .attr('id', (d) => {
        const sourceId = getHierarchyPathId(d.source);
        const targetId = getHierarchyPathId(d.target);
        return `${prefix}-link-${sourceId}-${targetId}`;
      })
      .attr(
        'd',
        d3
          .linkVertical<any, any>()
          .x((d: any) => d.x)
          .y((d: any) => d.y)
      )
      .attr('fill', 'none')
      .attr('stroke', 'var(--edge)')
      .attr('stroke-width', 2);

    const nodes = svg
      .selectAll('.node')
      .data(root.descendants())
      .enter()
      .append('g')
      .attr('class', 'node')
      .attr('transform', (d) => `translate(${d.x},${d.y})`);

    nodes
      .append('circle')
      .attr('class', `${prefix}-node-circle`)
      .attr('id', (d) => `${prefix}-node-${getHierarchyPathId(d)}`)
      .attr('r', 25)
      .attr('fill', 'var(--viz-item-bg)')
      .attr('stroke', 'var(--viz-item-border)')
      .attr('stroke-width', 2);

    nodes
      .append('text')
      .attr('dy', '5px')
      .attr('text-anchor', 'middle')
      .text((d: any) => d.data.num)
      .attr('font-size', '18px')
      .attr('fill', 'var(--viz-item-text)')
      .attr('font-weight', 'bold');
  };

  const visibleCount = [
    matches('searching', 'linear', 'binary'),
    matches('sorting', 'bubble', 'selection', 'insertion', 'merge', 'quick'),
    matches('stack', 'lifo', 'push', 'pop'),
    matches('queue', 'fifo', 'enqueue', 'dequeue'),
    matches('tree', 'traversal', 'inorder', 'preorder', 'postorder'),
    matches('heap', 'insert', 'pop'),
    matches('graph', 'bfs', 'dfs', 'dijkstra', 'prim', 'kruskal'),
    matches('linked list', 'nodes', 'pointers', 'reverse'),
    matches('greedy', 'activity', 'knapsack', 'jump'),
    matches('dynamic programming', 'dp', 'knapsack', 'lcs'),
    matches('sliding window', 'window', 'substring'),
    matches('segment tree', 'range query', 'tree'),
    matches('trie', 'prefix', 'tree'),
  ].filter(Boolean).length;

  return (
    <div className="algo-shell page-enter">
      <SiteNav current="library" showLibraryCta={false} />

      <main className="mx-auto w-full max-w-[1200px] px-6 pb-24 pt-14">
        <header className="flex flex-col gap-8 border-b border-border pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[560px]">
            <p className="font-mono text-xs text-muted-foreground">
              The library
            </p>
            <h1 className="mt-3 text-[2.5rem] leading-[1.08] text-foreground md:text-[3rem]">
              Every structure, spelled out
            </h1>
            <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-muted-foreground">
              Eight visualizers for sorting, searching and the structures
              underneath. Each one plays frame by frame, so you can stop where
              the algorithm makes its decision.
            </p>
          </div>

          <div className="w-full max-w-[320px]">
            <label
              htmlFor="library-filter"
              className="font-mono text-[11px] text-muted-foreground"
            >
              Filter
            </label>
            <div className="relative mt-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
              />
              <input
                id="library-filter"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search visualizers"
                className="input h-10 w-full pl-9 font-sans text-sm"
              />
            </div>
            <p className="mt-2 font-mono text-[11px] tabular-nums text-muted-foreground">
              {visibleCount} of 13 shown
            </p>
          </div>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <LibraryCard
            index="01"
            title="Searching"
            meta="2 algorithms"
            description="Linear and binary search, with the current range and every probe marked."
            cardRef={searchCardRef}
            onEnter={playSearchHover}
            onLeave={resetSearchLetters}
            onOpen={() => navigate(ROUTES.search)}
            hidden={!matches('searching', 'linear', 'binary')}
          >
            <div className="flex w-full items-stretch justify-center gap-1.5">
              {['S', 'E', 'A', 'R', 'C', 'H'].map((char) => (
                <div key={char} className="search-letter search-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="02"
            title="Sorting"
            meta="5 algorithms"
            description="Bubble, selection, insertion, merge and quick sort, with the compared bars lit at each step."
            cardRef={sortCardRef}
            onEnter={playSortingHover}
            onLeave={resetSortingBars}
            onOpen={() => navigate(ROUTES.sort)}
            hidden={!matches(
              'sorting',
              'bubble',
              'selection',
              'insertion',
              'merge',
              'quick'
            )}
          >
            <div className="flex w-full items-end justify-center gap-1.5">
              {sortingBars.map((bar) => {
                const height = Math.round(bar.height * 0.58);
                return (
                  <div
                    key={bar.char}
                    data-base-height={height}
                    className="sorting-bar sort-node"
                    style={{ height: `${height}px` }}
                  >
                    {bar.char}
                  </div>
                );
              })}
            </div>
          </LibraryCard>

          <LibraryCard
            index="03"
            title="Stack"
            meta="push · pop · peek"
            description="A LIFO column you can grow and shrink, with the top item called out before it leaves."
            cardRef={stackCardRef}
            onEnter={playStackHover}
            onLeave={resetStackHover}
            onOpen={() => navigate(ROUTES.stack)}
            hidden={!matches('stack', 'lifo', 'push', 'pop')}
          >
            <div className="flex flex-col items-center gap-1">
              {['S', 'T', 'A', 'C', 'K'].map((char) => (
                <div key={char} className="stack-item stack-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="04"
            title="Queue"
            meta="enqueue · dequeue"
            description="A FIFO line with the front and rear labelled, so the order of arrival stays visible."
            cardRef={queueCardRef}
            onEnter={playQueueHover}
            onLeave={resetQueueHover}
            onOpen={() => navigate(ROUTES.queue)}
            hidden={!matches('queue', 'fifo', 'enqueue', 'dequeue')}
          >
            <div className="flex w-full items-center justify-center gap-1.5">
              {'QUEUE'.split('').map((char, index) => (
                <div key={`${char}-${index}`} className="queue-item queue-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="05"
            title="Tree"
            meta="4 traversals"
            description="Preorder, inorder, postorder and level order across five tree types, one visit at a time."
            cardRef={treeCardRef}
            onEnter={playTreeHover}
            onLeave={resetTreeHover}
            onOpen={() => navigate(ROUTES.tree)}
            hidden={!matches(
              'tree',
              'traversal',
              'inorder',
              'preorder',
              'postorder'
            )}
          >
            <div
              ref={containerRef}
              className="h-[180px] w-full overflow-hidden"
            >
              <svg
                ref={svgRef}
                viewBox="0 0 600 350"
                preserveAspectRatio="xMidYMid meet"
                className="h-full w-full"
              />
            </div>
          </LibraryCard>

          <LibraryCard
            index="06"
            title="Heap"
            meta="insert · pop"
            description="Insert and pop while the heap repairs its order, with every parent and child swap shown."
            cardRef={heapCardRef}
            onEnter={playHeapHover}
            onLeave={resetHeapHover}
            onOpen={() => navigate(ROUTES.heap)}
            hidden={!matches('heap', 'insert', 'pop')}
          >
            <div className="h-[180px] w-full overflow-hidden">
              <svg
                ref={svgHeapRef}
                viewBox="0 0 600 350"
                preserveAspectRatio="xMidYMid meet"
                className="h-full w-full"
              />
            </div>
          </LibraryCard>

          <LibraryCard
            index="07"
            title="Graph"
            meta="5 algorithms"
            description="BFS, DFS, Dijkstra, Prim and Kruskal on a graph you can redraw, with visited edges kept in view."
            cardRef={graphCardRef}
            onEnter={playGraphHover}
            onLeave={resetGraphHover}
            onOpen={() => navigate(ROUTES.graph)}
            hidden={!matches(
              'graph',
              'bfs',
              'dfs',
              'dijkstra',
              'prim',
              'kruskal'
            )}
          >
            <svg
              viewBox="0 0 1000 400"
              preserveAspectRatio="xMidYMid meet"
              className="h-[180px] w-full"
            >
              {graphLinks.map((link) => {
                const sourceNode = graphNodes[link.source];
                const targetNode = graphNodes[link.target];
                if (!sourceNode || !targetNode) return null;

                return (
                  <line
                    key={`link-${link.source}-${link.target}`}
                    id={`graph-edge-${link.source}-${link.target}`}
                    className="graph-edge"
                    x1={sourceNode.x}
                    y1={sourceNode.y}
                    x2={targetNode.x}
                    y2={targetNode.y}
                    stroke="var(--edge)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                );
              })}

              {graphNodes.map((node) => (
                <g key={node.id}>
                  <circle
                    id={`graph-node-${node.id}`}
                    cx={node.x}
                    cy={node.y}
                    r="25"
                    className="graph-node"
                    fill="var(--viz-item-bg)"
                    stroke="var(--viz-item-border)"
                    strokeWidth="2"
                  />
                  <text
                    x={node.x}
                    y={node.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="var(--viz-item-text)"
                    fontSize="17"
                    fontWeight="600"
                  >
                    {node.label}
                  </text>
                </g>
              ))}
            </svg>
          </LibraryCard>

          <LibraryCard
            index="08"
            title="Linked list"
            meta="insert · delete · reverse"
            description="Insert, delete, reverse and traverse nodes while the head pointer follows along."
            cardRef={linkedListCardRef}
            onEnter={playLinkedListHover}
            onLeave={resetLinkedListHover}
            onOpen={() => navigate(ROUTES.linkedlist)}
            hidden={!matches(
              'linked list',
              'nodes',
              'pointers',
              'reverse'
            )}
            overlay={
              <div
                ref={linkedListPointerRef}
                className="viz-ptr pointer-events-none absolute left-0 top-0 z-10 rounded-md px-3 py-1 font-mono text-[11px]"
              >
                Head
              </div>
            }
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 pt-8">
              {['L', 'I', 'N', 'K', 'E', 'D'].map((char, index) => (
                <div key={`${char}-${index}`} className="flex items-center gap-1.5">
                  <div className="linked-node ll-node">{char}</div>
                  {index !== 5 && <RightArrow className="ll-arrow h-3 w-3" />}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="09"
            title="Greedy"
            meta="Activity · Knapsack · Jumps"
            description="Locally optimal choices made at each stage, highlighting the greedy selection step by step."
            cardRef={greedyCardRef}
            onEnter={() => {}}
            onLeave={() => {}}
            onOpen={() => navigate(ROUTES.greedy)}
            hidden={!matches('greedy', 'activity', 'knapsack', 'jump')}
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 pt-8">
              {['G', 'R', 'E', 'E', 'D', 'Y'].map((char, index) => (
                <div key={`${char}-${index}`} className="flex items-center gap-1.5">
                  <div className="linked-node ll-node">{char}</div>
                  {index !== 5 && <RightArrow className="ll-arrow h-3 w-3" />}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="10"
            title="Dynamic Programming"
            meta="0/1 Knapsack · LCS · Edit Distance"
            description="Animated 2D state tables filling row by row with recurrence dependencies."
            cardRef={dpCardRef}
            onEnter={() => {}}
            onLeave={() => {}}
            onOpen={() => navigate(ROUTES.dp)}
            hidden={!matches('dynamic programming', 'dp', 'knapsack', 'lcs')}
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 pt-8">
              {['D', 'P', ' ', 'T', 'A', 'B', 'L', 'E'].map((char, index) => (
                <div key={`${char}-${index}`} className="linked-node ll-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="11"
            title="Sliding Window"
            meta="Fixed · Variable · Max Deque"
            description="Two-pointer window expansion and contraction with dynamic internal frequency tracking."
            cardRef={slidingWindowCardRef}
            onEnter={() => {}}
            onLeave={() => {}}
            onOpen={() => navigate(ROUTES.slidingWindow)}
            hidden={!matches('sliding window', 'window', 'substring')}
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 pt-8">
              {['W', 'I', 'N', 'D', 'O', 'W'].map((char, index) => (
                <div key={`${char}-${index}`} className="linked-node ll-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="12"
            title="Segment Tree"
            meta="Point Update · Range Query"
            description="Binary tree structure over intervals supporting fast logarithmic range queries and updates."
            cardRef={segmentTreeCardRef}
            onEnter={() => {}}
            onLeave={() => {}}
            onOpen={() => navigate(ROUTES.segmentTree)}
            hidden={!matches('segment tree', 'range query', 'tree')}
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 pt-8">
              {['S', 'E', 'G', 'M', 'E', 'N', 'T'].map((char, index) => (
                <div key={`${char}-${index}`} className="linked-node ll-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>

          <LibraryCard
            index="13"
            title="Trie"
            meta="Insert · Search · Prefix"
            description="Tree data structure used to locate specific keys within a set with shared prefixes."
            cardRef={trieCardRef}
            onEnter={() => {}}
            onLeave={() => {}}
            onOpen={() => navigate(ROUTES.trie)}
            hidden={!matches('trie', 'prefix', 'tree')}
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 pt-8">
              {['T', 'R', 'I', 'E'].map((char, index) => (
                <div key={`${char}-${index}`} className="linked-node ll-node">
                  {char}
                </div>
              ))}
            </div>
          </LibraryCard>
        </div>

        {visibleCount === 0 && (
          <p className="mt-10 border-t border-border pt-6 text-sm text-muted-foreground">
            Nothing matches “{query}”. Try sort, tree, graph or list.
          </p>
        )}

        <footer className="mt-16 flex flex-col gap-3 border-t border-border pt-6 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Built with React, TypeScript and GSAP. Open source.</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate(ROUTES.about)}
              className="transition-colors hover:text-foreground"
            >
              About
            </button>
            <a
              href="https://github.com/sai-amroji/algo-ameba"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              GitHub
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default Homepage;
