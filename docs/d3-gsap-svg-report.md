# D3 + GSAP + SVG Animation Report

> How Algo Ameba renders and animates visualizers, and how to reproduce the same architecture in another project.

**Basis:** current working tree, React 19 + TypeScript + Vite, D3 `7.9`, GSAP `3.13` + `@gsap/react` `2.1.2`.

**Contents**

1. [Executive summary](#1-executive-summary)
2. [Division of responsibilities](#2-division-of-responsibilities)
3. [Architecture at a glance](#3-architecture-at-a-glance)
4. [The frame model](#4-the-frame-model)
5. [The shared playback transport](#5-the-shared-playback-transport)
6. [D3 usage in detail](#6-d3-usage-in-detail)
7. [SVG handling](#7-svg-handling)
8. [GSAP techniques used](#8-gsap-techniques-used)
9. [React integration patterns](#9-react-integration-patterns)
10. [Pitfalls and rules learned](#10-pitfalls-and-rules-learned)
11. [Replication blueprint for another project](#11-replication-blueprint-for-another-project)
12. [Reference map: what to copy](#12-reference-map-what-to-copy)
13. [Validation in this project](#13-validation-in-this-project)
14. [One-paragraph summary for a new project](#14-one-paragraph-summary-for-a-new-project)

---

## 1. Executive summary

The project deliberately separates three concerns:

| Concern | Tool | What it owns |
| --- | --- | --- |
| Geometry / layout | **D3** | Force simulation, hierarchy/tree layout, link path generation, zoom and drag behavior, occasional imperative SVG construction |
| Time / animation | **GSAP** | Timelines, labels, easing, interpolation, playback, speed, seek, Flip, DrawSVG, SVG attribute/CSS tweens |
| State / rendering | **React** | Algorithm state, frames, UI, and most SVG/HTML markup |

The short version:

- **D3 is the geometry engine, not the animation engine.** The project contains no `d3.transition()` calls. D3 calculates where things are; GSAP moves them.
- **GSAP is the time engine.** Every visualizer has one paused master timeline owned by `usePlaybackControls`; pages add labelled steps and tweens to it.
- **Algorithms are pure frame builders.** They return snapshots or traversal events. The animation layer replays those snapshots; the algorithm never touches the DOM.
- **SVG is used where geometry matters** (trees, heaps, graphs, path brackets). HTML is used where CSS layout and text are easier (sort/search bars, stack/queue/linked-list cards).
- **Seekability is the hard part.** GSAP's `seek()` suppresses `.call()` callbacks, so each step also registers an `apply()` function that restores its visual state.

Key files:

| File | Role |
| --- | --- |
| `src/gsapSetup.ts` | One-time GSAP plugin registration |
| `src/hooks/usePlaybackControls.ts` | Shared play/pause/next/prev/speed transport |
| `src/components/ControllerFooter.tsx` | Shared playback UI |
| `src/components/sort/SortPage.tsx` | Frame-driven HTML bars + Flip/merge layout |
| `src/components/search/SearchPage.tsx` | HTML bars + SVG overlay + DrawSVG |
| `src/components/graph/GraphPage.tsx` | D3 force simulation + imperative SVG + GSAP timeline |
| `src/components/tree/TreePage.tsx` | D3 hierarchy layout + React SVG + D3 zoom + GSAP timeline |
| `src/components/heap/HeapPage.tsx` | D3 hierarchy layout + React SVG + GSAP text/attribute swaps |
| `src/components/stack/stackPage.tsx`, `queue/queuePage.tsx`, `linkedlist/llPage.tsx` | HTML cards + recorded frames + GSAP entrance/exit |
| `src/pages/Homepage.tsx` | D3-generated static SVG + GSAP hover choreography |
| `src/index.css` | Theme tokens, visual state classes, CSS flourishes |

---

## 2. Division of responsibilities

### 2.1 What D3 does

- `d3.forceSimulation`, `forceLink`, `forceManyBody`, `forceCenter`, `forceCollide` for graph layout.
- `d3.hierarchy`, `d3.tree().nodeSize(...)` for tree/heap layout.
- `d3.linkVertical()` to generate SVG path `d` strings for edges.
- `d3.zoom()` for pan/zoom, writing a transform to a `<g>`.
- `d3.drag()` for dragging force-graph nodes.
- `d3.select()` to build or clear SVG in isolated effects.
- Static SVG generation for the homepage cards.

### 2.2 What D3 does not do

- No `d3.transition()`.
- No D3 timers or interpolation for playback.
- No D3 data join driving React state.
- No D3 animation of the master timeline.

### 2.3 What GSAP does

- Creates one paused master timeline per visualizer.
- Adds labels, dummy duration tweens, `.call()` state updates, and real tweens.
- Animates HTML transforms, colors, opacity, filters, and SVG attributes/CSS properties.
- Provides `timeScale()` for the speed slider.
- Provides `seek()` for Next/Prev.
- Provides `Flip` for reordering HTML elements.
- Provides `DrawSVGPlugin` for drawing the binary-search bracket.
- Provides `useGSAP()` and `contextSafe()` for React-safe lifecycle and event callbacks.

### 2.4 What React does

- Owns algorithm state and frame arrays.
- Renders the SVG in tree/heap pages (D3 only supplies coordinates).
- Renders HTML bars/cards in sort/search/stack/queue/linked-list pages.
- Holds refs to DOM/SVG nodes for GSAP.
- Re-renders visual state after a step's `apply()`.
- Owns the page shell, controls, labels, and algorithm registry.

---

## 3. Architecture at a glance

```text
Algorithm module (pure)
  │  returns frames / traversal events
  ▼
Page builder
  │  clear master timeline
  │  add one label + one dummy duration tween per step
  │  add GSAP tweens or .call(applyFrame)
  │  registerSteps([{ label, apply }])
  ▼
usePlaybackControls
  │  play / pause / next / prev / speed / reset
  ▼
Master GSAP timeline (paused)
  │  playhead reaches a label
  ▼
applyFrame(frame)
  │  set React state / update phase label
  │  requestAnimationFrame(...)
  ▼
GSAP tweens on real DOM/SVG nodes
```

There are two rendering pipelines:

**A. State-driven pipeline** — sort, search, stack, queue, linked list.

```text
frame -> setState -> React renders DOM -> rAF -> GSAP animates the new DOM
```

**B. SVG-direct pipeline** — graph, tree, heap.

```text
D3/React lays out SVG once
  -> timeline tweens #node-* / #edge-* attributes directly
  -> apply() mainly updates the phase label and auxiliary panels
```

Both use the same transport. The difference is whether the animation targets are re-created by React on every frame or are stable SVG nodes.

---

## 4. The frame model

### 4.1 Snapshot frames

Sort and search use immutable frame snapshots. A frame is everything needed to render one moment:

```ts
// src/components/sort/SortAlgos.ts
export type SortFrame = {
  bars: SortBar[];
  states: Record<string, SortBarState>;
  duration: number;
  offsets?: Record<string, BarOffset>;
  leftPtr?: string;
  rightPtr?: string;
  mergeTrack?: MergeTrack;
  phaseLabel?: string;
};
```

The builder clones the array at each step:

```ts
const pushFrame = (
  frames: SortFrame[],
  bars: SortBar[],
  states: Record<string, SortBarState>,
  duration = 0.6,
  offsets?: Record<string, BarOffset>,
  extra: Partial<SortFrame> = {}
) => {
  frames.push({
    bars: cloneBars(bars),
    states: { ...states },
    duration,
    offsets: offsets
      ? Object.fromEntries(
          Object.entries(offsets).map(([id, o]) => [id, { ...o }])
        )
      : undefined,
    ...extra,
  });
};
```

Search uses the same idea with `SearchFrame` (`states`, `activeIds`, `discardedIds`, `offsets`, `focusId`, `phaseLabel`, `duration`).

### 4.2 Event-list frames

Graph, tree, and heap do not always store full snapshots. They store traversal/swap events and build the timeline directly:

- Graph: `animateNodes`, `animateEdges`, `exploringStates`, `pathStates`.
- Tree: traversal `sequence` plus node IDs.
- Heap: `animateNodes` swap records (`childIdx`, `parentIdx`, `childVal`, `parentVal`).

This is lighter than snapshots and works well when the SVG structure is stable.

### 4.3 Recorded frames

Stack, queue, and linked list record frames after each operation:

```ts
type StackFrame = {
  label: string;
  items: StackItem[];
  phase: string;
  duration: number;
};
```

`commitFrame()` appends a frame, rebuilds the master timeline, seeks to the end, and applies the frame. This makes operations replayable and keeps Next/Prev working.

### 4.4 Why frames matter

- **Deterministic:** the algorithm is finished before animation starts.
- **Seekable:** any step can be re-applied without replaying intermediate steps.
- **Testable:** frame builders are pure functions; no DOM required.
- **Extensible:** adding an algorithm means adding a builder and a registry entry, not a new page.

---

## 5. The shared playback transport

`src/hooks/usePlaybackControls.ts` is the heart of the system. Pages own the timeline content; the hook owns transport.

### 5.1 One timeline per page

```ts
const timelineRef = useRef<gsap.core.Timeline | null>(null);

useEffect(() => {
  const tl = gsap.timeline({ paused: true });
  tl.eventCallback('onComplete', () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    onCompleteRef.current?.();
  });
  timelineRef.current = tl;
  return () => {
    tl.kill();
    timelineRef.current = null;
  };
}, []);
```

- Created once, paused.
- Killed on unmount.
- `onCompleteRef` avoids rebuilding because of a new callback identity.

### 5.2 Speed is `timeScale`

```ts
useEffect(() => {
  timelineRef.current?.timeScale(speed);
}, [speed]);
```

The speed slider (`0.25x`–`3x`) does not rebuild the timeline. It only changes playback rate. This is the cheapest and most reliable speed control.

### 5.3 A step is a label plus an `apply`

```ts
export type PlaybackStep = {
  label: string;
  apply?: () => void;
};
```

A step's label marks where the step **begins**. The step lasts until the next label (or the end of the timeline).

### 5.4 Building steps

The common pattern:

```ts
timeline.clear().pause(0);

frames.forEach((frame, index) => {
  const label = `step-${index}`;
  timeline.addLabel(label);
  timeline.call(() => applyFrame(frame), undefined, label);
  timeline.to({}, { duration: frame.duration }, label);
});

registerSteps(
  frames.map((frame, index) => ({
    label: `step-${index}`,
    apply: () => applyFrame(frame),
  }))
);

timeline.play(0);
```

- `addLabel` marks the step start.
- `.call(applyFrame)` updates React state and phase text.
- `.to({}, { duration })` is a dummy tween that gives the step time to breathe.
- `registerSteps` is what makes Next/Prev possible.

### 5.5 Seeking and the epsilon trick

GSAP's `seek(time, suppressEvents)` suppresses callbacks. If you seek exactly onto the next label, that label's tween is rendered at ratio `0`, wiping out the state the previous step produced. The hook therefore seeks just **before** the end of the selected step:

```ts
const STEP_EPSILON = 1e-4;

const endTime =
  index + 1 < steps.length
    ? tl.labels[steps[index + 1].label]
    : tl.duration();

const isLast = index === steps.length - 1;
tl.seek(isLast ? endTime : Math.max(0, endTime - STEP_EPSILON), true);

steps[index].apply?.();
```

Then it calls `apply()` manually to restore the visual state.

### 5.6 Next / Prev

```ts
const next = () => {
  if (isPlayingRef.current) return;
  const index = currentStepIndex();
  if (index < 0) return;
  gotoStep(Math.min(index + 1, stepsRef.current.length - 1));
};

const prev = () => {
  if (isPlayingRef.current) return;
  const index = currentStepIndex();
  if (index < 0) return;
  gotoStep(Math.max(index - 1, 0));
};
```

`currentStepIndex()` compares `tl.time()` against label times. This stays correct even when the playhead sits between labels.

### 5.7 Play from the end rewinds

```ts
if (currentStepIndex() >= steps.length - 1) {
  tl.seek(steps[0].label, true);
}
tl.play();
```

Pressing Play on a finished run starts over instead of idling through the final hold.

### 5.8 Reset

```ts
const reset = () => {
  timelineRef.current?.clear().pause(0);
  stepsRef.current = [];
  setPlaying(false);
};
```

Pages usually extend this with `gsap.killTweensOf(...)`, `clearProps`, state resets, and phase-label resets.

### 5.9 Important limitation: master timeline vs side-effect tweens

The project uses two animation styles:

| Page | Master timeline contains | Per-step flourish | Pause/speed affects flourish? |
| --- | --- | --- | --- |
| Sort | labels, spacers, `.call` | Flip / merge tweens created inside `applyFrame` | No |
| Search | labels, spacers, `.call` | binary-search GSAP timelines created inside `applyFrame` | No |
| Graph | all node/edge tweens | none | Yes |
| Tree | all node tweens | none | Yes |
| Heap | all node tweens | none | Yes |
| Stack / Queue / Linked List | labels, spacers, `.call` | entrance/exit tweens created by handlers | No |

This is a real architectural trade-off:

- **Transport-paced** (graph/tree/heap): every visual tween lives in the master timeline. Pause, seek, and speed are exact.
- **Fire-and-forget flourish** (sort/search/stack/queue/list): the master timeline only paces steps; `applyFrame` launches independent tweens. Simpler, but pausing the transport does not freeze those tweens, and speed changes do not affect them.

For a new project that promises unified playback, prefer the **transport-paced** model. Add per-step tweens directly to the master timeline, or keep references to child timelines and pause/scale/kill them with the transport.

### 5.10 `onComplete` caution

`usePlaybackControls` installs an `onComplete` callback when the timeline is created. Several pages then call:

```ts
tl.eventCallback('onComplete', () => { ... });
```

`eventCallback` **replaces** the existing callback rather than adding to it. Those pages manually call `setIsPlaying(false)`, so they work, but the hook's own completion logic and `onComplete` parameter are bypassed. In a new project, pass completion behavior through the hook's `onComplete` argument instead of overwriting the event callback.

---

## 6. D3 usage in detail

### 6.1 Graph page: D3 owns the SVG

`src/components/graph/GraphPage.tsx` is the clearest example of D3 as an imperative SVG renderer.

The React component renders only an empty SVG:

```tsx
<svg ref={graphRef} className="w-full h-full min-h-[600px]" />
```

A `useEffect` then takes over:

```ts
const svg = d3.select(graphRef.current);
const width = graphRef.current.clientWidth || 800;
const height = graphRef.current.clientHeight || 600;

svg.selectAll('*').remove();

const nodes = graphData.nodes.map((d) => ({ ...d }));
const links = graphData.links.map((d) => ({ ...d }));

const simulation = d3
  .forceSimulation(nodes as any)
  .force(
    'link',
    d3.forceLink(links).id((d: any) => d.id).distance(140)
  )
  .force('charge', d3.forceManyBody().strength(-400))
  .force('center', d3.forceCenter(width / 2, height / 2));
```

Then it appends:

- an arrow marker for directed graphs,
- one `<line>` per edge,
- one `<g>` per node containing a `<circle>` and `<text>`,
- one `<text>` per weighted edge,
- a `d3.drag()` behavior on each node group.

The tick handler mutates the DOM directly, not React state:

```ts
simulation.on('tick', () => {
  link
    .attr('x1', (d: any) => d.source.x)
    .attr('y1', (d: any) => d.source.y)
    .attr('x2', (d: any) => d.target.x)
    .attr('y2', (d: any) => d.target.y);

  node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);

  edgeLabels
    .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
    .attr('y', (d: any) => (d.source.y + d.target.y) / 2 - 5);
});

return () => {
  simulation.stop();
};
```

Why this works:

- The force simulation writes positions every tick without triggering React renders.
- GSAP never animates the same `transform` attribute. It animates the child `<circle>` (`#node-*`) and the `<line>` (`#edge-*`) colors/widths.
- D3 owns the SVG children, so there is no React reconciliation conflict. The `svg.selectAll('*').remove()` is safe only because React renders no children inside that SVG.

Important D3 force details:

- `forceLink` **mutates** each link's `source`/`target` from IDs into node objects. Copy data before passing it in, or normalize it afterward.
- Node groups get `transform="translate(x,y)"`; the circle gets `id="node-1"`.
- Edge IDs are `edge-${source}-${target}`. For undirected graphs, GSAP selectors include both directions: `#edge-a-b, #edge-b-a`.
- The drag behavior sets `d.fx`/`d.fy` during drag and releases them on drag end.
- The effect cleanup stops the simulation. Without this, the simulation keeps ticking after unmount.

### 6.2 Tree and heap pages: D3 computes layout, React renders SVG

`TreePage.tsx` and `HeapPage.tsx` use D3 only for geometry. React owns the SVG children.

```ts
const { nodes, edges } = useMemo(() => {
  if (!treeRoot) return { nodes: [], edges: [] };

  const hierarchyRoot = d3.hierarchy(treeRoot, (d) => {
    const children = [];
    if (d.left) children.push(d.left);
    if (d.right) children.push(d.right);
    return children.length > 0 ? children : null;
  });

  const treeLayout = d3.tree<TreeNode>().nodeSize([80, 100]);
  treeLayout(hierarchyRoot);

  const pathGenerator = d3
    .linkVertical<any, any>()
    .x((d) => d.x)
    .y((d) => d.y);

  const calculatedNodes = hierarchyRoot.descendants().map((d) => ({
    id: d.data.id,
    val: d.data.val,
    x: d.x ?? 0,
    y: d.y ?? 0,
  }));

  const calculatedEdges = hierarchyRoot.links().map((link) => ({
    id: `edge-${link.source.data.id}-${link.target.data.id}`,
    d: pathGenerator(link) as string,
  }));

  return { nodes: calculatedNodes, edges: calculatedEdges };
}, [treeRoot]);
```

React renders the result:

```tsx
<svg ref={containerRef} className="tree canvas ...">
  <g ref={zoomGroupRef}>
    {edges.map((edge) => (
      <path
        className="edge"
        key={edge.id}
        d={edge.d}
        id={`edge-${edge.id}`}
        stroke="var(--edge)"
        strokeWidth="2"
        fill="none"
      />
    ))}

    {nodes.map((node) => (
      <g
        key={node.id}
        className="node"
        transform={`translate(${node.x}, ${node.y})`}
      >
        <circle
          id={`node-${node.id}`}
          r={24}
          fill="var(--node)"
          stroke="var(--node-stroke)"
          strokeWidth="2"
        />
        <text textAnchor="middle" dy=".3em" fill="var(--text)">
          {node.val}
        </text>
      </g>
    ))}
  </g>
</svg>
```

Why this pattern is good:

- D3 does the math (`hierarchy`, `tree`, `linkVertical`).
- React owns markup, keys, and updates.
- GSAP can target stable IDs (`#node-*`, `.node circle`, `.edge`) without fighting React.
- `useMemo` prevents recomputing the layout on every render.

Heap uses the same layout engine, with two important differences:

1. The SVG has a fixed `viewBox="0 0 700 450"` and a `<g transform="translate(350, 60)">`.
2. Node IDs use the **array index**, not D3's internal index: `node-0`, `node-1`, etc. Text nodes are `text-node-0`, `text-node-1`, and edges are `edge-h-${min}-${max}`.

The heap comment is worth repeating:

```ts
// Use HeapNode.index (the array position) NOT D3's own .index — the latter
// can duplicate when D3 re-numbers nodes during layout.
id: `h-${link.source.data.index}-${link.target.data.index}`,
```

### 6.3 Tree zoom and pan

TreePage attaches a D3 zoom behavior to the SVG and writes the transform to a dedicated `<g>`:

```ts
const svg = d3.select(containerRef.current);
const zoomGroup = d3.select(zoomGroupRef.current);

const zoom = d3
  .zoom<SVGSVGElement, unknown>()
  .scaleExtent([0.2, 3])
  .on('zoom', (event) => {
    zoomGroup.attr('transform', event.transform);
  });

svg.call(zoom);

const width = containerRef.current.clientWidth || window.innerWidth;
svg.call(
  zoom.transform,
  d3.zoomIdentity.translate(width / 2, 80).scale(1)
);
```

This is a clean ownership split:

- D3 owns the `<g>` transform.
- React owns the `<g>` children.
- GSAP animates the child circles, not the zoom group.

Do not GSAP-animate `x`, `y`, or `scale` on the same element that D3 zoom or the force simulation writes `transform` to. Use a wrapper group for positioning and animate a child, or keep the two systems on separate elements.

### 6.4 Homepage: static D3 SVG + GSAP hover

`src/pages/Homepage.tsx` has three interesting variants:

**Tree and heap cards — D3 builds the SVG.**

`drawHierarchy()` does:

```ts
d3.select(svgElement).selectAll('*').remove();

const root = d3.hierarchy(data);
const treeLayout = d3.tree<any>().size([w, height]);
treeLayout(root);

svg.selectAll('.link')
  .data(root.links())
  .enter()
  .append('path')
  .attr('class', `link ${prefix}-link`)
  .attr('id', (d) => `${prefix}-link-${sourceId}-${targetId}`)
  .attr('d', d3.linkVertical<any, any>().x((d) => d.x).y((d) => d.y))
  .attr('fill', 'none')
  .attr('stroke', 'var(--edge)');

const nodes = svg.selectAll('.node')
  .data(root.descendants())
  .enter()
  .append('g')
  .attr('class', 'node')
  .attr('transform', (d) => `translate(${d.x},${d.y})`);

nodes.append('circle')
  .attr('class', `${prefix}-node-circle`)
  .attr('id', (d) => `${prefix}-node-${getHierarchyPathId(d)}`);
```

GSAP then animates the generated SVG by class and ID:

```ts
gsap.to(`.${prefix}-node-circle`, { fill: '...', duration: 0.2 });
gsap.to(`#${prefix}-node-${pathId}`, { fill: '#facc15', duration: 0.22 });
gsap.to(`#${prefix}-link-${prevId}-${pathId}`, { stroke: '#facc15' });
```

This is a good pattern for decorative/static diagrams: let D3 build once, then let GSAP choreograph hover sequences.

**Graph card — D3 computes, React renders.**

`buildRandomHomepageGraph()` creates a force simulation, stops it, runs 400 ticks synchronously, and returns plain coordinates:

```ts
const simulation = d3
  .forceSimulation(simNodes)
  .force('link', d3.forceLink(simLinks).id((d) => d.id).distance(100))
  .force('charge', d3.forceManyBody().strength(-150))
  .force('center', d3.forceCenter(simWidth / 2, simHeight / 2))
  .force('collision', d3.forceCollide().radius(nodeRadius + 10));

simulation.stop();
for (let tick = 0; tick < 400; tick += 1) {
  simulation.tick();
}
```

React then renders `<line>` and `<circle>` from those coordinates, and GSAP animates hover states by ID. This is the simplest way to get a deterministic force layout without a live simulation.

**Why normalize link endpoints?**

`forceLink` replaces `link.source`/`link.target` with node objects. The homepage converts them back to IDs:

```ts
const linkId = (end: number | { id: number }) =>
  typeof end === 'number' ? end : end.id;
```

Do this before storing the result in React state.

### 6.5 D3 features used

| Feature | Where | Purpose |
| --- | --- | --- |
| `forceSimulation` | Graph, Homepage | Graph node placement |
| `forceLink` | Graph, Homepage | Edge spring forces |
| `forceManyBody` | Graph, Homepage | Node repulsion |
| `forceCenter` | Graph, Homepage | Keep graph centered |
| `forceCollide` | Homepage | Prevent overlap |
| `hierarchy` | Tree, Heap, Homepage | Convert tree data to hierarchy |
| `tree().nodeSize()` | Tree, Heap | Fixed-spacing tree layout |
| `tree().size()` | Homepage | Fit tree into a box |
| `linkVertical` | Tree, Heap, Homepage | Generate edge path `d` |
| `zoom` | Tree | Pan/zoom |
| `drag` | Graph | Drag nodes |
| `select` | Graph, Homepage | Imperative SVG construction/clearing |

Not used: `d3.transition`, `d3.timer`, D3 data joins for React-managed SVG, D3 scales/axes.

---

## 7. SVG handling

### 7.1 Three ownership models

| Model | Pages | Who creates SVG children | Who animates | Notes |
| --- | --- | --- | --- | --- |
| D3-owned | Graph, Homepage tree/heap | D3 | GSAP by ID/class | React renders an empty `<svg>`; never put React children in it |
| React-owned | Tree, Heap, Homepage graph | React | GSAP by ID/class | D3 supplies coordinates only; D3 zoom may mutate one wrapper `<g>` |
| Overlay | Search | React + one `<path>` | GSAP `attr` + DrawSVG | HTML bars with an absolutely positioned SVG on top |

Pick one owner per SVG. Mixing React children with `d3.select(svg).selectAll('*').remove()` or D3 appends is the fastest way to get disappearing nodes and duplicate IDs.

### 7.2 ID conventions

| Page | Node ID | Edge ID | Text ID |
| --- | --- | --- | --- |
| Graph | `node-${id}` | `edge-${source}-${target}` | — |
| Tree | `node-${id}` | `edge-edge-${source}-${target}` | — |
| Heap | `node-${index}` | `edge-h-${min}-${max}` | `text-node-${index}` |
| Homepage tree | `tree-node-${pathId}` | `tree-link-${source}-${target}` | — |
| Homepage heap | `heap-node-${pathId}` | `heap-link-${source}-${target}` | — |
| Homepage graph | `graph-node-${id}` | `graph-edge-${source}-${target}` | — |
| Search | `bar-${id}` | — | — |

Rules:

- Prefix every ID. A CSS selector like `#10` is invalid; `#node-10` is not.
- Keep IDs stable across frames. Use the algorithm's identity (`bar.id`, `node.id`, heap array index), not a random value per render.
- Make IDs unique in every rendered frame.
- For undirected edges, remember the algorithm may traverse either direction while the SVG draws one line. Select both: `#edge-a-b, #edge-b-a`.
- If an ID is already prefixed, avoid double-prefix confusion. Tree currently renders `id={\`edge-${edge.id}\`}` where `edge.id` is already `edge-...`, producing `edge-edge-...`. It is consistent, but a new project should settle on one prefix.

### 7.3 Animating SVG properties

GSAP can animate both CSS properties and SVG attributes. Use this cheat sheet:

| What you want | Syntax | Notes |
| --- | --- | --- |
| Fill / stroke / width | `{ fill, stroke, strokeWidth }` | CSS presentation properties; CSS variables work |
| Position / scale / rotation | `{ x, y, scale, rotation }` | GSAP writes an SVG transform matrix; set `transformOrigin` |
| Geometry attribute | `{ attr: { r: 30, cx: 10 } }` | Most portable for `r`, `cx`, `cy` |
| Path shape | `{ attr: { d: 'M0,0 L100,0' } }` | Use for bracket lines, custom paths |
| Text content | `{ textContent: '42', duration: 0 }` | Zero-duration tween; survives seek better than `.call()` |
| Opacity | `{ opacity: 0.2 }` or `{ autoAlpha: 0 }` | `autoAlpha` also toggles visibility |
| Filter | `{ filter: 'drop-shadow(...)' }` | CSS filter; can be expensive |
| Draw a path | `{ drawSVG: '0%' }` → `{ drawSVG: '100%' }` | Requires DrawSVGPlugin |
| Class-based state | change `className` | CSS keyframes handle the flourish; not seekable |

Examples:

```ts
// Node color + pop
gsap.to('#node-7', {
  fill: 'var(--node-visited)',
  stroke: 'var(--node-visited-stroke)',
  strokeWidth: 3,
  scale: 1.15,
  transformOrigin: '50% 50%',
  duration: 0.45,
  ease: 'back.out(1.7)',
});

// Radius pulse (attribute form is the safest)
gsap.to('#node-7', {
  attr: { r: 30 },
  duration: 0.22,
  yoyo: true,
  repeat: 1,
  ease: 'power2.out',
});

// Path bracket
gsap.set('#bracket', {
  attr: { d: 'M20,40 L320,40' },
  stroke: 'var(--brand)',
  strokeWidth: 2,
  fill: 'none',
  opacity: 1,
});

gsap.fromTo(
  '#bracket',
  { drawSVG: '0%' },
  { drawSVG: '100%', duration: 0.55, ease: 'power2.out' }
);

// Heap value swap without a React render
gsap.to('#text-node-0', {
  textContent: '42',
  duration: 0,
});
```

A note on `r`: Tree and Heap currently animate `r` directly (`{ r: 30 }`). In modern browsers SVG geometry properties can be styled via CSS, so this often works. For portability across browsers and SVG renderers, prefer `attr: { r: 30 }`.

### 7.4 Theme tokens and CSS variables

The visual language lives in `src/index.css` as CSS custom properties:

```css
:root {
  --node: #3b82f6;
  --node-stroke: #2563eb;
  --node-visited: #059669;
  --node-active: #ef4444;
  --edge: #64748b;
  --brand: #059669;
  --viz-bar-default-bg: #2563eb;
  --viz-bar-comparing-bg: #f59e0b;
  --viz-bar-sorted-bg: var(--brand);
}
```

Dark mode overrides the same tokens. React-rendered SVG uses them directly:

```tsx
<circle fill="var(--node)" stroke="var(--node-stroke)" />
```

GSAP can also tween to a variable:

```ts
gsap.to('#node-1', { fill: 'var(--node-visited)' });
```

D3-created SVG cannot use JSX, so GraphPage resolves variables at draw time:

```ts
const getCSSVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

.attr('fill', getCSSVar('--node'))
```

Caveat: this captures the current theme. If the user switches theme after the graph is drawn or after a timeline is built, D3-created colors can be stale. Options:

- Re-run the D3 draw effect when the theme changes.
- Set attributes to `var(--token)` strings instead of resolved colors.
- Rebuild the timeline after a theme change.

### 7.5 Coordinate systems and `viewBox`

Each page uses a different coordinate strategy:

- **Graph:** no `viewBox`; `clientWidth`/`clientHeight` are used for the force center. SVG units equal CSS pixels.
- **Tree:** no `viewBox`; the SVG fills its container, and the initial zoom transform translates by `containerWidth / 2`.
- **Heap:** fixed `viewBox="0 0 700 450"`; the layout is translated by `(350, 60)` and scales with the container via `preserveAspectRatio`.
- **Homepage tree/heap:** fixed `viewBox="0 0 600 350"`, D3 `tree().size()` fits the box.
- **Homepage graph:** fixed `viewBox="0 0 1000 400"`; the simulation is run in those coordinates.
- **Search overlay:** no `viewBox`; the path coordinates come from `getBoundingClientRect()` in CSS pixels, so they line up exactly with the HTML bars.

If you add a `viewBox` to an overlay, CSS-pixel coordinates no longer match SVG user units. Convert with `getScreenCTM().inverse()` or `d3.pointer(event, svg)`.

### 7.6 SVG overlay over HTML

Search uses HTML bars for easy text/layout and an SVG only for the dotted bracket:

```tsx
<div ref={barsContainerRef} className="relative flex ...">
  {bars.map((bar) => (
    <div
      key={bar.id}
      id={`bar-${bar.id}`}
      ref={(node) => { barRefs.current[bar.id] = node; }}
      className="bar ..."
      style={{ height: `${Math.max(Math.abs(bar.value) * 4, 30)}px` }}
    >
      {bar.value}
    </div>
  ))}

  <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
    <path ref={activeLineRef} />
  </svg>
</div>
```

The path is computed from the active bars' bounding boxes:

```ts
const containerRect = container.getBoundingClientRect();
const first = activeEls[0].getBoundingClientRect();
const last = activeEls[activeEls.length - 1].getBoundingClientRect();

const startX = first.left - containerRect.left;
const endX = last.right - containerRect.left;
const yPos = first.top - containerRect.top - 16;

const path = activeLineRef.current;
gsap.set(path, {
  attr: { d: `M${startX},${yPos} L${endX},${yPos}` },
  strokeDasharray: '6 4',
  stroke: 'var(--brand)',
  strokeWidth: 2,
  fill: 'none',
  opacity: 1,
});

gsap.fromTo(
  path,
  { drawSVG: '0%', opacity: 1 },
  {
    drawSVG: '100%',
    duration: 0.55,
    ease: 'power2.out',
    onComplete: () => {
      gsap.to(path, { opacity: 0, duration: 0.45, delay: 1.1 });
    },
  }
);
```

This overlay approach is excellent when:

- the underlying items are HTML and already animate well with transforms/Flip,
- you need only a line, bracket, arrow, or annotation,
- you want to avoid rewriting the whole visualization in SVG.

### 7.7 Transform ownership rules

This is the most important SVG rule in the project:

- **D3 force simulation** owns `transform` on graph node groups (`translate(x,y)`).
- **D3 zoom** owns `transform` on the tree zoom group.
- **React** owns `transform` on tree/heap node groups (`translate(x,y)`).
- **GSAP** owns color/opacity/scale on the child circles, and color/width on edges.

Do not let two systems write the same transform attribute. If you need both positioning and GSAP movement, use nested elements:

```tsx
<g transform={`translate(${x}, ${y})`}>   {/* D3/React positions this */}
  <g id={`node-${id}`}>                   {/* GSAP animates this */}
    <circle r={24} />
  </g>
</g>
```

### 7.8 How D3 and GSAP coordinate on the same SVG

The two libraries appear to "control the same thing" because they both operate on the same SVG document. In practice they have **disjoint write sets**. The coordination is not a shared object or a shared animation loop; it is a contract:

> **The DOM is the interface. IDs/classes are the API. Each library writes different properties on different elements, at different times.**

#### The write-set contract

| Layer | Writes | Must not write |
| --- | --- | --- |
| D3 force simulation | `x1/y1/x2/y2` on edges, `transform` on node groups, simulation node state | `fill`, `stroke`, `scale`, text content |
| D3 zoom | `transform` on the zoom `<g>` | child node transforms, presentation attributes |
| D3 layout (`hierarchy`/`tree`) | computed `x/y` values and edge `d` strings (consumed by React) | DOM animation, playback state |
| React | SVG structure, keys, initial attributes, text props, HTML layout | D3-owned SVG children, GSAP inline styles |
| GSAP | `fill`, `stroke`, `strokeWidth`, `opacity`, `filter`, `scale`, `r`, `textContent`, overlay path `d` | force positions, zoom transform, hierarchy layout |

The common page-level split is:

```text
D3 / React:  where is the node?  (structure + geometry)
GSAP:        what does the node look like and how does it move?  (presentation + time)
```

#### Three mechanisms that keep them coordinated

**1. Stable IDs and classes as the handoff.**

D3 or React creates an element with an identity; GSAP selects that identity later.

```ts
// D3 creates it
node.append('circle').attr('id', (d) => `node-${d.id}`);

// GSAP finds it later
tl.to(`#node-${nextNode}`, { fill: 'var(--node-visited)' });
```

There is no direct D3-selection-to-GSAP-tween reference. The ID is the contract. This is why duplicate or unstable IDs break the whole system.

**2. Lifecycle ordering.**

The libraries run in a deliberate order:

```text
D3 layout / simulation
  -> React renders or D3 appends SVG
  -> DOM exists with stable IDs
  -> GSAP timeline is built and played
  -> optional final React state commit
```

For state-driven pages the order is slightly different:

```text
frame -> React setState -> DOM updates -> requestAnimationFrame -> GSAP animates
```

Either way, GSAP never animates an element that does not exist yet.

**3. Separate commit points.**

There are two valid patterns, and the project uses both:

- **Animate first, commit last** (stable SVG): Heap keeps the pre-swap heap in React state, animates `textContent` and node colors on the existing SVG, then commits the final heap in the timeline's `onComplete`. React re-renders once at the end, and D3 recomputes the layout.
- **Commit first, animate after** (re-created DOM): Sort/Search update React state first, then use `requestAnimationFrame` to animate the newly rendered DOM. The DOM is the visualization, so it must exist before GSAP touches it.

Mixing these up is a common source of "my animation disappeared" bugs.

#### Page-by-page coordination

| Page | Layout writer | SVG structure writer | GSAP targets | Commit timing |
| --- | --- | --- | --- | --- |
| Graph | D3 force | D3 | circle `fill`/`scale`, line `stroke`/`strokeWidth` | `graphData` change redraws and resets timeline |
| Tree | D3 hierarchy | React | circle `fill`/`stroke`/`r`/`scale`, edge `opacity` | traversal leaves `treeRoot` unchanged; insert/delete re-renders |
| Heap | D3 hierarchy | React | circle `fill`/`stroke`/`scale`, `textContent` | final heap committed in `onComplete` |
| Homepage tree/heap | D3 | D3 | IDs/classes for hover | static SVG, no data changes during hover |
| Homepage graph | D3 precomputed | React | IDs for hover | static coordinates |
| Search | CSS layout | React + overlay path | bar transforms, path `d`, DrawSVG | state first, then `rAF` |
| Sort | CSS layout | React | bar transforms, Flip | state first, then `rAF` |

#### Why React does not erase GSAP's changes

This is the subtle part. React and GSAP can both touch an SVG element, yet the animation survives because they write different things:

- React writes **attributes/props** from its virtual DOM (`fill="var(--node)"`, `r={24}`, text children).
- GSAP writes **inline styles or attributes** (`style.fill`, `style.transform`, `attr: { r }`, `textContent`).

If React re-renders with the **same prop value**, it does not reset the DOM property GSAP changed. For example, during a heap swap:

1. React rendered `<text>{node.val}</text>` with the pre-swap value.
2. GSAP sets `textContent` to the swapped value.
3. `setPhaseLabel(...)` triggers a React re-render.
4. React sees the same `node.val` prop as before, so it does not rewrite the text node.
5. GSAP's swapped text remains visible.
6. At the end, `setHeap(finalHeap)` changes the prop, React writes the final value, and the DOM becomes consistent again.

This is why Heap is careful to keep the pre-swap heap in React state and commit the final heap only in `onComplete`. If React re-rendered with the final heap mid-animation, it would replace the text values and fight GSAP.

The same logic applies to tree traversal: `treeRoot` does not change during traversal, only `phaseLabel` does. The SVG nodes stay stable, so GSAP's inline colors/scales persist.

The counterexample is tree delete: it calls `setTreeRoot(...)` immediately and then tries to flash the successor node. React may replace or re-render the SVG before GSAP targets it. The safe pattern is to schedule the flash after the render (`requestAnimationFrame`/`useEffect`) or animate the existing node before committing the new tree.

#### Where the coordination is fragile

- **Global selectors.** `tl.to('.node circle', ...)` assumes one tree on the page. With multiple SVGs, scope it.
- **Duplicate IDs.** Two `#node-1` elements make GSAP animate the first match; the second stays stale.
- **React replacing nodes.** If a key changes or the list is reordered, GSAP's tween targets an old element that is no longer in the DOM.
- **Overlapping transforms.** If GSAP animates `transform` on the same `<g>` that D3 force/zoom writes, the last writer on each frame wins. Use nested groups.
- **Theme snapshots.** D3 reading `getCSSVar('--node')` once means a later theme switch leaves old colors.
- **Timers outside the timeline.** `setTimeout`/`delayedCall` state changes can desynchronize from seek.
- **`eventCallback` replacement.** Overwriting `onComplete` can bypass the transport's completion state.

#### The rules to copy

1. Write down the write-set contract for every animated element.
2. Give every animated element a stable, prefixed ID.
3. Keep D3/React geometry and GSAP presentation on separate properties or nested elements.
4. Choose **animate-then-commit** for stable SVG and **commit-then-animate** for re-created DOM.
5. Scope selectors to the visualizer container.
6. Stop simulations and remove zoom/drag listeners on teardown.
7. Test Next/Prev after every new step; if the canvas is stale, the `apply()` contract is incomplete.

---

## 8. GSAP techniques used

### 8.1 Central plugin registration

`src/gsapSetup.ts` registers plugins once and exports a single `gsap` instance:

```ts
import { gsap } from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import SplitText from 'gsap/SplitText';
import ScrambleTextPlugin from 'gsap/ScrambleTextPlugin';
import Flip from 'gsap/Flip';
import DrawSVGPlugin from 'gsap/DrawSVGPlugin';
import TextPlugin from 'gsap/TextPlugin';
import { Observer, Draggable } from 'gsap/all';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(
  ScrollTrigger,
  SplitText,
  ScrambleTextPlugin,
  Flip,
  DrawSVGPlugin,
  useGSAP,
  TextPlugin,
  Draggable,
  Observer
);

export default gsap;
```

Why centralize:

- Avoids duplicate registration warnings.
- Ensures every page imports the same configured instance.
- Makes it obvious which plugins the project depends on.
- Keeps `gsap.registerPlugin` out of component bodies.

### 8.2 `useGSAP` and `contextSafe`

`useGSAP` is the React lifecycle-safe wrapper. It creates a GSAP context, scopes selectors to a container, and reverts animations on cleanup.

```ts
const containerRef = useRef<SVGSVGElement>(null);
const { contextSafe } = useGSAP({ scope: containerRef });

const run = contextSafe(() => {
  gsap.to('#node-1', { fill: 'var(--node-visited)' });
});
```

Patterns in the codebase:

```ts
// Entrance animation, scoped to the canvas, re-run when mode changes
useGSAP(
  () => {
    gsap.fromTo(
      barsContainerRef.current,
      { autoAlpha: 0, y: 12 },
      { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }
    );
  },
  {
    dependencies: [mode],
    scope: barsContainerRef,
    revertOnUpdate: true,
  }
);
```

- `scope` makes string selectors relative to the container.
- `dependencies` re-runs the effect when the algorithm/mode changes.
- `revertOnUpdate: true` restores inline styles before the next run.
- `contextSafe` wraps event-driven animations so they are cleaned up on unmount.

Caveat: GSAP timelines built outside `useGSAP` (for example, `tl.to('.node circle', ...)`) are **not** automatically scoped. The project relies on page-level uniqueness for some global selectors. In a multi-visualizer page, use `gsap.utils.selector(containerRef)` or explicit refs.

### 8.3 Timeline labels and position parameters

The master timeline is built sequentially:

```ts
timeline.addLabel(label);                          // step starts here
timeline.call(() => applyFrame(frame), undefined, label);
timeline.to({}, { duration: frame.duration }, label); // hold the step open
```

Position parameters used throughout:

```ts
tl.to(edge, { ... }, 'step-explore-3');       // at the label
tl.to(node, { ... }, 'step-explore-3+=0.25'); // 0.25s after the label
tl.to(node, { ... }, '<');                    // same start as previous tween
tl.to(node, { ... }, '<0.08');                // 0.08s after previous start
tl.to(node, { ... }, '>-0.4');                // 0.4s before previous end
tl.addLabel('drop', '>');                     // label at end of previous
```

This is how the project creates overlapping choreography without manually calculating absolute times.

### 8.4 `.call()` vs tweens

Use `.call()` for things that are not visual on the canvas:

- `setPhaseLabel(...)`
- `setNextExploring(...)`
- `setPathFollowed(...)`
- committing a heap/list state at the end

Use tweens for anything that changes the canvas:

- node color/scale
- edge stroke/width
- bar transforms
- text content (zero-duration tween)
- path `d` / DrawSVG

Why: `seek()` suppresses callbacks. If a canvas change lives only in a `.call()`, stepping to that time will move the playhead but leave the canvas stale. The `apply()` function registered with `registerSteps` is the escape hatch, but it is better to make visual changes tweens in the first place.

The heap text swap is a good example of the tween rule:

```ts
// Swap the two values at the animation peak. These are tweens rather than
// a callback so that seeking to this step still swaps them — GSAP drops
// .call() callbacks when the playhead moves.
tl.to(`#text-node-${parentIdx}`, {
  textContent: String(childVal),
  duration: 0,
}, `${swapLabel}+=0.3`);
```

### 8.5 Flip for HTML reordering

SortPage uses Flip for non-merge sorts:

```ts
const targets = getAllBarElements();
gsap.killTweensOf(targets);

const flipState = Flip.getState(targets);
Flip.from(flipState, {
  targets: getExistingBarElements(frame.bars.map((b) => b.id)),
  duration: Math.max(0.2, frame.duration * 0.45),
  ease: 'power2.inOut',
  absolute: false,
  overwrite: true,
});
```

The canonical Flip sequence is:

1. Capture state **before** the DOM changes.
2. Change the DOM (React state reorder).
3. Call `Flip.from(state, options)`.

The sort page applies React state first, then calls Flip inside `requestAnimationFrame`. If you rebuild this, capture the state before `setBars(...)` to guarantee that Flip sees the old positions and animates to the new ones.

Flip is a good fit when:

- the items are HTML and CSS-sized,
- React reorders them by key,
- you want position/size changes without manually calculating coordinates.

It is not a good fit for SVG nodes whose positions are controlled by D3.

### 8.6 DrawSVG

DrawSVG animates the stroke of an SVG path from `0%` to `100%`:

```ts
gsap.fromTo(
  path,
  { drawSVG: '0%' },
  {
    drawSVG: '100%',
    duration: 0.55,
    ease: 'power2.out',
    onComplete: () => {
      gsap.to(path, { opacity: 0, duration: 0.45, delay: 1.1 });
    },
  }
);
```

It is used for the binary-search bracket. It works best when:

- the path has a visible stroke,
- `fill: none`,
- the `d` attribute is set before drawing,
- the path is not being reshaped during the draw.

### 8.7 Stagger, yoyo, repeat

Common idioms:

```ts
// Entrance stagger
gsap.fromTo(
  '.node circle',
  { scale: 0, transformOrigin: '50% 50%' },
  {
    scale: 1,
    duration: 0.5,
    stagger: 0.04,
    ease: 'back.out(1.7)',
  }
);

// Pulse
gsap.to('#node-7', {
  attr: { r: 30 },
  duration: 0.22,
  yoyo: true,
  repeat: 1,
  ease: 'power2.out',
});

// Sweep discarded bars inward from the edges
gsap.to(discardedEls, {
  opacity: 0.12,
  filter: 'grayscale(100%)',
  duration: 0.55,
  stagger: { amount: 0.1, from: 'edges' },
});
```

Stagger is used heavily for:

- tree/heap entrance,
- discarded search bars,
- found/not-found celebrations,
- stack/queue item entrances.

### 8.8 Overwrite, kill, and clearProps

GSAP can leave conflicting tweens if you rapidly switch steps. The project uses:

```ts
gsap.killTweensOf(targets);

gsap.to(target, {
  x: 0,
  overwrite: 'auto',
});

gsap.set(elements, {
  clearProps: 'x,y,scale,opacity,filter,boxShadow',
});
```

Rules:

- `overwrite: 'auto'` on frequently retargeted properties.
- `killTweensOf` before a reset or before capturing Flip state.
- `clearProps` when returning an element to CSS-controlled layout.
- `gsap.set` for immediate state changes that should not animate.

### 8.9 CSS keyframes as a hybrid layer

Some visual states are pure CSS animations triggered by class changes:

```css
.viz-bar-pivot {
  animation: pivot-crown 0.4s ease-out forwards;
}

.viz-bar-placed {
  animation: placed-bloom 0.5s ease-out forwards;
}

.viz-bar-sorted {
  animation: sorted-bloom 0.55s ease-out forwards;
}
```

This is a useful hybrid:

- GSAP handles motion, timing, and seekable state.
- CSS handles one-shot decorative flourishes (glow, bloom, crown).

Caveat: CSS animations are not controlled by the GSAP timeline. They cannot be paused, reversed, or seeked with the transport. Use them only for cosmetic effects that are allowed to play out independently. For anything that must rewind correctly, use a GSAP tween.

### 8.10 `delayedCall` and async operations

HeapPage uses `gsap.delayedCall(0.1, () => setHeap(preSwapHeap))` to let React render the pre-swap heap before the master timeline animates it. Queue uses `setTimeout`/`await` in monotonic operations.

These are pragmatic, but they sit outside the master timeline:

- pausing does not pause them,
- speed does not affect them,
- seeking can desynchronize them from the visual state.

For a new project, prefer:

- embedding state changes in the timeline with a zero-duration tween or a `.call()` plus `apply`,
- using `requestAnimationFrame` after a React state update,
- or using `useLayoutEffect` when the DOM must be measured immediately after commit.

---

## 9. React integration patterns

### 9.1 Stable, unique IDs

Every animated element needs a stable identity:

- Sort bars: `bar.id` generated once per bar.
- Search bars: `bar.id` from the hook.
- Tree nodes: `node.id` from the BST node.
- Heap nodes: array index (`node-0`, `text-node-0`).
- Graph nodes: numeric `node.id`.
- Edges: source/target IDs.

Avoid:

- array index for reorderable lists (React keys should follow the item),
- `Date.now()` alone (collisions in fast loops),
- duplicate IDs across multiple SVGs on the same page.

### 9.2 `requestAnimationFrame` after state updates

When a frame changes React state and then animates the resulting DOM:

```ts
const applyFrame = (frame: SortFrame) => {
  setBars(frame.bars);
  setBarStates(frame.states);
  setPhaseLabel(frame.phaseLabel ?? '');

  requestAnimationFrame(() => {
    // DOM now reflects the new frame
    animateMergeFrame(frame);
    // or Flip.from(...)
  });
};
```

Why:

- React state updates are asynchronous.
- Refs may still point to old nodes immediately after `setState`.
- `requestAnimationFrame` runs after the browser has had a chance to commit/paint.

If you need guaranteed synchronous commit, use `flushSync` from `react-dom` around the state update, but use it sparingly; it opts out of concurrent rendering.

### 9.3 Reset everything

A reliable reset does all of the following:

```ts
resetPlayback();                 // clear master timeline, pause, steps
gsap.killTweensOf(elements);     // stop side-effect tweens
gsap.set(elements, {
  clearProps: 'x,y,scale,opacity,filter,boxShadow',
});
setBarStates({});
setPhaseLabel('');
```

Also clear:

- ref maps (`barRefs.current = {}`),
- pending animation refs,
- `removingIds` sets,
- D3 simulations,
- zoom/drag listeners.

### 9.4 Algorithm switching

Switching algorithm should:

1. Update the mode/route.
2. Reset the timeline and all visual state.
3. Re-render the canvas.
4. Optionally play a subtle entrance animation.

Sort/Search do this with `updateMode()` + `resetTimeline()` + `useGSAP` with `dependencies: [mode]`.

Do not leave the old timeline registered: pressing Play after a switch would replay the previous algorithm's steps against the new DOM.

### 9.5 Generate Random

Random generation must produce a valid initial state and reset animation state:

```ts
const generateRandomArray = () => {
  const randomBars = Array.from({ length: 12 }, () => ({
    id: createBarId(),
    value: Math.floor(Math.random() * 50) + 1,
  }));
  setBars(randomBars);
  resetTimeline();
};
```

For trees/heaps/graphs:

- rebuild the data structure,
- stop the old D3 simulation,
- clear the timeline,
- clear phase/aux state,
- re-run layout.

### 9.6 Feedback

Use two layers:

- **Phase label** (`phaseLabel`) for the current algorithmic step, shown above the canvas or in the floating helper.
- **Toast** for invalid input, not-found results, full structures, and unsupported algorithms.

This keeps the visualization educational without overloading the canvas with text.

---

## 10. Pitfalls and rules learned

These are the failure modes most likely to bite when rebuilding the same architecture.

### 10.1 Seeking exactly onto a label wipes the previous step

**Symptom:** Next/Prev moves the playhead, but the canvas shows the next step at ratio 0 (or the previous state disappears).

**Cause:** GSAP renders a tween that starts at a label at ratio 0 when the playhead lands exactly on that label.

**Fix:** Seek to `nextLabelTime - 1e-4`, then call the step's `apply()`. The last step can sit exactly on `tl.duration()`.

### 10.2 `seek()` drops `.call()` callbacks

**Symptom:** Next/Prev moves the playhead but phase labels, side panels, or React-rendered bars do not update.

**Cause:** `timeline.seek(time, true)` suppresses callbacks.

**Fix:** Register `{ label, apply }` for every step and call `apply()` manually after seeking. Better: make canvas changes tweens, not callbacks.

### 10.3 React has not painted when the animation starts

**Symptom:** GSAP targets old DOM nodes, or bars animate from the wrong positions.

**Cause:** `setState` is asynchronous; refs may still point to the previous render.

**Fix:** Run the animation in `requestAnimationFrame` after the state update, or use `flushSync`/`useLayoutEffect` when exact timing is required.

### 10.4 D3 and React both own the same SVG children

**Symptom:** Nodes disappear, duplicate, or fail to update; React throws reconciliation errors.

**Cause:** D3 appends/removes children inside an SVG that React also renders.

**Fix:** Pick one owner per SVG. Either React renders children and D3 only computes coordinates, or React renders an empty `<svg>` and D3 owns all children. Never mix `d3.select(svg).selectAll('*').remove()` with React-rendered children.

### 10.5 D3 force simulation mutates link endpoints

**Symptom:** React state contains objects instead of IDs; IDs change unexpectedly; selectors stop matching.

**Cause:** `forceLink` replaces `link.source`/`link.target` with node objects.

**Fix:** Copy nodes/links before passing them to D3, and normalize endpoints back to IDs before storing them in React state.

### 10.6 Duplicate or unstable IDs

**Symptom:** GSAP animates the wrong node, or multiple nodes pulse at once.

**Cause:** IDs collide, or an element is re-created with a new ID every render.

**Fix:** Prefix IDs, derive them from stable algorithm identity, and ensure uniqueness in every frame. Do not use bare numeric IDs in CSS selectors.

### 10.7 Global selectors hit other visualizers

**Symptom:** Animating one SVG also animates another SVG on the page.

**Cause:** `gsap.to('circle', ...)` or `tl.to('.node circle', ...)` without scoping.

**Fix:** Use `useGSAP({ scope })`, `gsap.utils.selector(containerRef)`, or explicit IDs/refs. The current project gets away with some global selectors because each page has one primary canvas; a dashboard with multiple canvases will not.

### 10.8 Two systems write the same transform

**Symptom:** Node position jitters, scale resets, or zoom/pan fights the animation.

**Cause:** D3 force/zoom writes `transform` on the same element GSAP is animating.

**Fix:** Separate positioning and animation into nested groups. Let D3/React own the outer `translate(x,y)`; let GSAP animate the inner circle's scale/color.

### 10.9 Theme colors are stale

**Symptom:** Switching light/dark mode leaves some nodes/edges in old colors.

**Cause:** D3 reads `getComputedStyle(...).getPropertyValue('--node')` once at draw/timeline-build time.

**Fix:** Use `var(--token)` directly in attributes/tweens, or redraw/rebuild when the theme changes.

### 10.10 `eventCallback` replaces the hook's completion handler

**Symptom:** The hook's `onComplete` never fires, or `isPlaying` stays true after the timeline ends.

**Cause:** Pages call `tl.eventCallback('onComplete', ...)`, replacing the callback installed by `usePlaybackControls`.

**Fix:** Pass completion behavior to the hook's `onComplete` argument, or call the hook's setter manually and accept that the hook callback is replaced.

### 10.11 Side-effect tweens ignore pause/speed

**Symptom:** Pause stops the step cadence, but colors/entrances keep moving; speed slider does not affect them.

**Cause:** The tween was created outside the master timeline (inside `applyFrame` or an event handler).

**Fix:** Add the tween to `timelineRef.current`, or keep a reference and pause/timeScale/kill it with the transport.

### 10.12 `delayedCall`/`setTimeout` desynchronizes on seek

**Symptom:** Stepping backward/forward leaves text or state from a later step.

**Cause:** State changes scheduled outside the timeline continue independently.

**Fix:** Embed the change in the timeline (zero-duration tween or `.call()` + `apply`) and avoid timers for algorithm state.

### 10.13 Flip captures the wrong state

**Symptom:** Bars reorder instantly with no movement.

**Cause:** `Flip.getState()` was called after React already moved the DOM.

**Fix:** Capture state before the state update that reorders the DOM, then call `Flip.from()` after the update.

### 10.14 The old timeline is not cleared

**Symptom:** Play after switching algorithms replays old steps against new data.

**Cause:** `timeline.clear()` was not called, or steps were not re-registered.

**Fix:** Every run/algorithm switch/random generation should clear the timeline, clear steps, reset visual state, and rebuild.

### 10.15 D3 simulation or zoom listeners leak

**Symptom:** CPU keeps running after unmount; old graphs still tick; zoom handlers fire on removed nodes.

**Cause:** No cleanup.

**Fix:** `return () => simulation.stop()` for force graphs; `svg.on('.zoom', null)` and `svg.on('.drag', null)` for zoom/drag; kill GSAP timelines/tweens on unmount.

### 10.16 Overlay coordinates do not match a `viewBox`

**Symptom:** The bracket line is offset or scaled incorrectly.

**Cause:** `getBoundingClientRect()` returns CSS pixels, but the SVG uses `viewBox` user units.

**Fix:** Keep the overlay SVG without a `viewBox` (as SearchPage does), or convert coordinates with `getScreenCTM().inverse()` / `d3.pointer`.

### 10.17 CSS keyframes cannot be seeked

**Symptom:** A bloom/glow plays even when stepping backward, or does not replay on Next.

**Cause:** The effect is a CSS `animation`, not a GSAP tween.

**Fix:** Use CSS keyframes only for cosmetic, non-reversible flourishes. Use GSAP for anything that must participate in playback.

### 10.18 Text changes via `.call()` are lost on seek

**Symptom:** Heap values do not update when stepping.

**Cause:** Text content was changed in a callback.

**Fix:** Use a zero-duration tween (`{ textContent: '42', duration: 0 }`) or re-apply the text in the step's `apply()`.

---

## 11. Replication blueprint for another project

### 11.1 Dependencies

```bash
npm install d3 gsap @gsap/react
npm install -D @types/d3
```

Optional, depending on which effects you copy:

- `gsap/Flip` for HTML reordering.
- `gsap/DrawSVGPlugin` for path drawing.
- `gsap/ScrollTrigger` for landing-page scroll effects.
- `@gsap/react` for `useGSAP`/`contextSafe`.

### 11.2 Suggested file structure

```text
src/
├── gsapSetup.ts                  # register plugins once
├── hooks/
│   └── usePlaybackControls.ts    # transport: play/pause/next/prev/speed/seek
├── components/
│   ├── ControllerFooter.tsx      # shared controls UI
│   ├── TreeViz.tsx               # React SVG + D3 layout + GSAP
│   ├── ForceGraphViz.tsx         # D3 simulation + GSAP
│   └── BarsViz.tsx               # HTML + Flip/overlay
├── algorithms/
│   ├── sortFrames.ts             # pure frame builders
│   └── searchFrames.ts
└── styles/
    └── tokens.css                # --node, --edge, --brand, state colors
```

### 11.3 Core contracts

Keep these three types small and stable:

```ts
// One seekable step of the animation.
export type PlaybackStep = {
  label: string;
  apply?: () => void;
};

// One snapshot of a visualizer.
export type VizFrame<TState> = {
  state: TState;
  duration: number;
  phase?: string;
};

// One node/edge in a laid-out SVG.
export type LayoutNode = {
  id: string | number;
  x: number;
  y: number;
};

export type LayoutEdge = {
  id: string;
  d: string;
};
```

### 11.4 Minimal React + D3 + GSAP SVG component

This is the smallest useful version of the tree/heap pattern.

```tsx
import { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { usePlaybackControls } from '@/hooks/usePlaybackControls';

type Datum = {
  id: string;
  label: string;
  children?: Datum[];
};

type TreeProps = {
  data: Datum;
  visitOrder: string[];
};

export function TreeViz({ data, visitOrder }: TreeProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const {
    timelineRef,
    registerSteps,
    isPlaying,
    setIsPlaying,
    play,
    pause,
    next,
    prev,
    speed,
    setPlaybackSpeed,
  } = usePlaybackControls(0.75);

  const { nodes, edges } = useMemo(() => {
    const root = d3.hierarchy(data, (d) =>
      d.children && d.children.length > 0 ? d.children : null
    );

    d3.tree<Datum>().nodeSize([80, 100])(root);

    const link = d3
      .linkVertical<any, any>()
      .x((d) => d.x)
      .y((d) => d.y);

    return {
      nodes: root.descendants().map((d) => ({
        id: d.data.id,
        label: d.data.label,
        x: d.x ?? 0,
        y: d.y ?? 0,
      })),
      edges: root.links().map((l) => ({
        id: `edge-${l.source.data.id}-${l.target.data.id}`,
        d: link(l) as string,
      })),
    };
  }, [data]);

  // This effect runs after usePlaybackControls has created its timeline.
  // In a real page this would run from a Run button instead.
  useEffect(() => {
    const tl = timelineRef.current;
    if (!tl) return;

    tl.clear().pause(0);

    const applies: { label: string; apply: () => void }[] = [];

    visitOrder.forEach((id, index) => {
      const label = `step-${index}`;
      tl.addLabel(label);
      applies.push({
        label,
        apply: () => {
          // re-apply any React state/phase label here
        },
      });

      tl.to(
        `#node-${id}`,
        {
          fill: '#fbbf24',
          scale: 1.15,
          transformOrigin: '50% 50%',
          duration: 0.4,
          ease: 'back.out(1.7)',
        },
        label
      );

      tl.to(
        `#node-${id}`,
        {
          fill: '#10b981',
          scale: 1,
          duration: 0.35,
          ease: 'power1.inOut',
        },
        `${label}+=0.65`
      );

      tl.to({}, { duration: 0.2 });
    });

    registerSteps(applies);
    tl.play(0);
    setIsPlaying(true);
  }, [visitOrder, registerSteps, timelineRef, setIsPlaying]);

  return (
    <div>
      <svg ref={svgRef} className="h-[500px] w-full">
        <g transform="translate(400, 60)">
          {edges.map((edge) => (
            <path
              key={edge.id}
              id={edge.id}
              d={edge.d}
              fill="none"
              stroke="var(--edge)"
              strokeWidth={2}
            />
          ))}

          {nodes.map((node) => (
            <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
              <circle
                id={`node-${node.id}`}
                r={24}
                fill="var(--node)"
                stroke="var(--node-stroke)"
                strokeWidth={2}
              />
              <text
                textAnchor="middle"
                dy=".3em"
                fill="var(--text)"
                fontSize={16}
              >
                {node.label}
              </text>
            </g>
          ))}
        </g>
      </svg>

      <button onClick={isPlaying ? pause : play}>
        {isPlaying ? 'Pause' : 'Play'}
      </button>
      <button onClick={prev}>Prev</button>
      <button onClick={next}>Next</button>
      <input
        type="range"
        min={0.25}
        max={3}
        step={0.25}
        value={speed}
        onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
      />
    </div>
  );
}
```

Notes:

- The SVG is React-owned; D3 only computes `nodes`/`edges`.
- The outer `<g>` is positioned by React; GSAP animates the inner `<circle>`.
- The timeline is rebuilt when `visitOrder` changes.
- `applies` is where you would re-apply phase labels or auxiliary panel state.
- For a real app, replace the inline buttons with `ControllerFooter`.

### 11.5 Minimal force-graph pattern

```tsx
import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import gsap from '@/gsapSetup';

type Node = { id: number; label: string; x?: number; y?: number };
type Link = { source: number | Node; target: number | Node; weight?: number };

export function ForceGraph({ nodes, links }: { nodes: Node[]; links: Link[] }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    const width = svgEl.clientWidth || 800;
    const height = svgEl.clientHeight || 600;

    svg.selectAll('*').remove();

    // Copy: forceLink mutates source/target into node objects.
    const simNodes = nodes.map((n) => ({ ...n }));
    const simLinks = links.map((l) => ({ ...l }));

    const simulation = d3
      .forceSimulation(simNodes as d3.SimulationNodeDatum[])
      .force(
        'link',
        d3
          .forceLink(simLinks)
          .id((d: any) => d.id)
          .distance(140)
      )
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2));

    const link = svg
      .append('g')
      .selectAll('line')
      .data(simLinks)
      .enter()
      .append('line')
      .attr(
        'id',
        (d: any) => `edge-${d.source.id ?? d.source}-${d.target.id ?? d.target}`
      )
      .attr('stroke', 'var(--edge)')
      .attr('stroke-width', 2);

    const node = svg
      .append('g')
      .selectAll('g')
      .data(simNodes)
      .enter()
      .append('g')
      .call(
        d3
          .drag<SVGGElement, any>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    node
      .append('circle')
      .attr('id', (d: any) => `node-${d.id}`)
      .attr('r', 28)
      .attr('fill', 'var(--node)')
      .attr('stroke', 'var(--node-stroke)')
      .attr('stroke-width', 2);

    node
      .append('text')
      .text((d: any) => d.label)
      .attr('text-anchor', 'middle')
      .attr('dy', '.35em')
      .attr('fill', 'var(--text)')
      .attr('font-size', 18);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [nodes, links]);

  return <svg ref={svgRef} className="h-[600px] w-full" />;
}
```

To animate a traversal, build a GSAP timeline that targets `#node-*` and `#edge-*`:

```ts
const tl = gsap.timeline({ paused: true });

visitOrder.forEach((id, i) => {
  const label = `step-${i}`;
  tl.addLabel(label);
  tl.to(
    `#node-${id}`,
    {
      fill: 'var(--node-visited)',
      scale: 1.15,
      transformOrigin: '50% 50%',
      duration: 0.45,
      ease: 'back.out(1.5)',
    },
    label
  );
  tl.to(`#node-${id}`, { scale: 1, duration: 0.25 }, `${label}+=0.45`);
  tl.to({}, { duration: 0.2 });
});
```

Important: the simulation writes `transform` on the node `<g>`, while GSAP writes `transform` on the `<circle>` via `scale`. They do not conflict because they target different elements.

### 11.6 Minimal overlay pattern

```tsx
import { useRef, type RefObject } from 'react';
import gsap from '@/gsapSetup';

function BracketOverlay({
  containerRef,
  firstRef,
  lastRef,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  firstRef: RefObject<HTMLDivElement | null>;
  lastRef: RefObject<HTMLDivElement | null>;
}) {
  const pathRef = useRef<SVGPathElement>(null);

  const draw = () => {
    const container = containerRef.current;
    const first = firstRef.current;
    const last = lastRef.current;
    const path = pathRef.current;
    if (!container || !first || !last || !path) return;

    const c = container.getBoundingClientRect();
    const a = first.getBoundingClientRect();
    const b = last.getBoundingClientRect();

    gsap.set(path, {
      attr: {
        d: `M${a.left - c.left},${a.top - c.top - 16} L${b.right - c.left},${b.top - c.top - 16}`,
      },
      stroke: 'var(--brand)',
      strokeWidth: 2,
      strokeDasharray: '6 4',
      fill: 'none',
      opacity: 1,
    });

    gsap.fromTo(
      path,
      { drawSVG: '0%' },
      { drawSVG: '100%', duration: 0.55, ease: 'power2.out' }
    );
  };

  return (
    <div ref={containerRef} className="relative">
      {/* bars / items go here */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <path ref={pathRef} />
      </svg>
    </div>
  );
}
```

### 11.7 Replication checklist

**Setup**

- [ ] Register GSAP plugins once in `gsapSetup.ts`.
- [ ] Copy `usePlaybackControls.ts` and `ControllerFooter.tsx`.
- [ ] Define theme tokens for nodes, edges, states, and brand.
- [ ] Add `@types/d3` if using TypeScript.

**Algorithm layer**

- [ ] Algorithms are pure and return frames or event lists.
- [ ] Frames include `duration` and optional `phase`.
- [ ] Frame builders clone state; they do not mutate React state.
- [ ] Add new algorithms through a registry, not a new page clone.

**Timeline layer**

- [ ] One paused master timeline per visualizer.
- [ ] `clear().pause(0)` before every rebuild.
- [ ] One label per step.
- [ ] One dummy duration tween per step.
- [ ] `registerSteps` with `{ label, apply }`.
- [ ] `timeScale(speed)` synced to the speed slider.
- [ ] Visual changes are tweens, not `.call()`.
- [ ] Text/state changes that must survive seek are zero-duration tweens or re-applied in `apply`.
- [ ] Side-effect tweens are added to the master timeline or tracked/paused with it.

**SVG layer**

- [ ] One owner per SVG: D3 or React.
- [ ] D3 force/zoom and GSAP never write the same `transform`.
- [ ] IDs are prefixed, stable, and unique.
- [ ] Node/edge IDs are selectable (`#node-1`, not `#1`).
- [ ] Undirected edges select both directions.
- [ ] SVG paths use `attr: { d }`; strokes use `fill: none`.
- [ ] `transformOrigin: '50% 50%'` on scaled SVG shapes.
- [ ] Theme tokens use `var(--...)` or are refreshed on theme change.
- [ ] Overlay SVGs either avoid `viewBox` or convert coordinates.

**React layer**

- [ ] State updates that precede animation are followed by `requestAnimationFrame`.
- [ ] Keys follow item identity, not array index, for reorderable lists.
- [ ] Reset kills tweens, clears props, clears refs, and resets playback.
- [ ] Algorithm switch/random generation clears the old timeline.
- [ ] D3 simulation/zoom/drag cleanup runs on unmount.

**Validation**

- [ ] Play/pause responds immediately.
- [ ] Next/Prev repaints the canvas.
- [ ] Speed changes the pace.
- [ ] Generate Random resets cleanly.
- [ ] Algorithm switching leaves no stale timeline.
- [ ] No duplicate IDs in any frame.
- [ ] TypeScript/build/tests pass.

---

## 12. Reference map: what to copy

| File | What to reuse | What to adapt |
| --- | --- | --- |
| `src/gsapSetup.ts` | Plugin registration pattern | Remove plugins you do not use |
| `src/hooks/usePlaybackControls.ts` | Entire transport | Add `onInterrupt`, per-step tween tracking if needed |
| `src/components/ControllerFooter.tsx` | Playback UI | Styling/icons |
| `src/components/sort/SortPage.tsx` | Frame -> timeline -> Flip pattern | Capture Flip state before reorder |
| `src/components/sort/SortAlgos.ts` | Pure snapshot frame builder | Your algorithm |
| `src/components/search/SearchPage.tsx` | HTML + SVG overlay + DrawSVG | Your range/annotation logic |
| `src/components/search/searchAlgorithms.ts` | `SearchFrame` / `SearchRunResult` contract | Your search algorithm |
| `src/components/graph/GraphPage.tsx` | D3 force simulation + imperative SVG + GSAP timeline | ResizeObserver, scoped selectors, cleanup |
| `src/components/graph/graphAlgorithms.ts` | Traversal event arrays | Your graph algorithms |
| `src/components/tree/TreePage.tsx` | D3 hierarchy + React SVG + D3 zoom + GSAP | Cleanup zoom, scope selectors, ResizeObserver |
| `src/components/heap/HeapPage.tsx` | Hierarchy layout + textContent swaps | Avoid `delayedCall`; embed state in timeline |
| `src/components/stack/stackPage.tsx`, `queue/queuePage.tsx` | Recorded-frame pattern + HTML card entrance/exit | Add entrance/exit tweens to master timeline if strict pause/speed is required |
| `src/components/linkedlist/llPage.tsx` | Recorded frames + imperative operation timelines | Same caveat |
| `src/pages/Homepage.tsx` | D3-generated static SVG + GSAP hover | Scope hover selectors per card |
| `src/index.css` | Theme tokens, state classes, CSS flourishes | Your palette |

### What not to copy verbatim

- Global selectors like `'circle'`, `'line'`, `.node circle` if your page has more than one canvas.
- `getCSSVar()` for colors that must react to theme changes.
- `eventCallback('onComplete', ...)` replacing the hook callback.
- `delayedCall`/`setTimeout` for algorithm state.
- Flip capture after the DOM reorder.
- D3-owned SVG plus React children in the same `<svg>`.

---

## 13. Validation in this project

The repository uses browser-level tests in `tests/` that drive Chromium over the DevTools Protocol. The intended checks are:

- Play/pause controls respond correctly.
- Next/Prev step navigation repaints the canvas.
- Speed slider changes animation pace.
- Generate Random resets state cleanly.
- Algorithm switching does not leave stale animation state.

Run:

```bash
npx tsc --noEmit
npm run build
npm test
```

The test suites need the dev server (`npm run dev`) and Chromium in the local Playwright cache; see `tests/README.md`.

For a new project, replicate the same checks with Playwright/Cypress and assert on:

- `isPlaying` UI state,
- SVG `fill`/`stroke`/`d` attributes after Next/Prev,
- timeline step index/phase label,
- absence of duplicate IDs,
- reset behavior after random generation.

---

## 14. One-paragraph summary for a new project

Use **D3 to compute geometry** (force layout, tree layout, link paths, zoom), **React to render the stable DOM/SVG**, and **GSAP to own time** (one paused master timeline with a label per algorithm step, a dummy duration tween per step, and an `apply()` function registered for seek-based Next/Prev). Keep algorithms pure and frame-based. Animate SVG with CSS properties for fill/stroke and `attr` for geometry/path data. Give D3 and GSAP separate elements to transform. Clear the timeline and kill tweens on every reset. If you want pause/speed/seek to be exact, put every visual tween inside the master timeline rather than launching fire-and-forget tweens from `applyFrame`.

