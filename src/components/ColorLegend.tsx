/**
 * ColorLegend — compact swatch + label strip shown below visualizations.
 * Each page passes entries specific to its current algorithm/mode.
 */

export type LegendEntry = {
  /** CSS color value (hex, rgb, or var(--token)) */
  color: string;
  label: string;
};

interface ColorLegendProps {
  entries: LegendEntry[];
  className?: string;
}

const ColorLegend = ({ entries, className = '' }: ColorLegendProps) => {
  if (entries.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap justify-center items-center gap-x-5 gap-y-2 px-6 py-2.5 ${className}`}
    >
      {entries.map(({ color, label }) => (
        <span key={label} className="flex select-none items-center gap-2">
          {/* Swatch */}
          <span
            className="inline-block h-3 w-3 flex-shrink-0 rounded-[3px] border border-black/10"
            style={{ background: color }}
          />
          {/* Label */}
          <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
            {label}
          </span>
        </span>
      ))}
    </div>
  );
};

export default ColorLegend;

// ─── Pre-built entry sets for each page ────────────────────────────────────

/** Sort: Bubble / Selection / Insertion */
export const SORT_BASIC_LEGEND: LegendEntry[] = [
  { color: 'var(--viz-bar-default-bg)', label: 'Unsorted' },
  {
    color: 'var(--viz-bar-checking-bg)',
    label: 'Comparing',
  },
  {
    color: 'var(--viz-bar-comparing-bg)',
    label: 'Pivot / Min',
  },
  {
    color: 'var(--viz-bar-swapping-bg)',
    label: 'Swapping',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Sorted',
  },
];

/** Sort: Merge Sort */
export const SORT_MERGE_LEGEND: LegendEntry[] = [
  { color: 'var(--viz-bar-default-bg)', label: 'Unsorted' },
  {
    color: 'var(--viz-bar-splitting-bg)',
    label: 'Splitting',
  },
  {
    color: 'var(--viz-bar-merging-bg)',
    label: 'Merging',
  },
  {
    color: 'var(--viz-bar-placed-bg)',
    label: 'Placed',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Sorted',
  },
];

/** Sort: Quick Sort */
export const SORT_QUICK_LEGEND: LegendEntry[] = [
  { color: 'var(--viz-bar-default-bg)', label: 'Unsorted' },
  { color: 'var(--viz-bar-comparing-bg)', label: 'Pivot' },
  {
    color: 'var(--viz-bar-comparing-bg)',
    label: 'Comparing',
  },
  {
    color: 'var(--viz-bar-swapping-bg)',
    label: 'Swapping',
  },
  {
    color: 'var(--viz-bar-placed-bg)',
    label: 'Placed',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Sorted',
  },
];

/** Search: Linear */
export const SEARCH_LINEAR_LEGEND: LegendEntry[] = [
  { color: 'var(--viz-search-default-bg)', label: 'Unchecked' },
  {
    color: 'var(--viz-search-checking-bg)',
    label: 'Checking',
  },
  { color: 'var(--viz-search-discard-bg)', label: 'Skipped' },
  {
    color: 'var(--viz-search-found-bg)',
    label: 'Found',
  },
];

/** Search: Binary */
export const SEARCH_BINARY_LEGEND: LegendEntry[] = [
  { color: 'var(--viz-search-active-bg)', label: 'Active range' },
  {
    color: 'var(--viz-search-mid-bg)',
    label: 'Mid (pivot)',
  },
  { color: 'var(--viz-search-discard-bg)', label: 'Eliminated' },
  {
    color: 'var(--viz-search-found-bg)',
    label: 'Found',
  },
];

/** Tree / Graph — SVG node colors */
export const TREE_GRAPH_LEGEND: LegendEntry[] = [
  { color: 'var(--node)', label: 'Unvisited' },
  {
    color: 'var(--node-active)',
    label: 'Active',
  },
  {
    color: 'var(--node-visited)',
    label: 'Visited',
  },
];

/** Heap */
export const HEAP_LEGEND: LegendEntry[] = [
  { color: 'var(--box-bg)', label: 'Node' },
  {
    color: 'var(--viz-bar-checking-bg)',
    label: 'Comparing',
  },
  {
    color: 'var(--viz-bar-swapping-bg)',
    label: 'Swapping',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Heapified',
  },
];

/** Stack */
export const STACK_LEGEND: LegendEntry[] = [
  { color: 'var(--box-bg)', label: 'Node' },
  {
    color: 'var(--viz-bar-checking-bg)',
    label: 'Push / Active',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Top',
  },
];

/** Queue */
export const QUEUE_LEGEND: LegendEntry[] = [
  { color: 'var(--box-bg)', label: 'Node' },
  {
    color: 'var(--viz-bar-checking-bg)',
    label: 'Enqueue / Active',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Dequeue',
  },
];

/** Linked List */
export const LINKED_LIST_LEGEND: LegendEntry[] = [
  { color: 'var(--viz-ll-node-bg)', label: 'Node' },
  {
    color: 'var(--viz-bar-checking-bg)',
    label: 'Active / Insert',
  },
  {
    color: 'var(--viz-bar-sorted-bg)',
    label: 'Target / Found',
  },
];
