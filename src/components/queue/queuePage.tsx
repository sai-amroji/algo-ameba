import { useState, useRef, useEffect } from 'react';
import { Input } from '../ui/input.tsx';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.tsx';
import { useGSAP } from '@gsap/react';
import gsap from '../../gsapSetup.ts';
import { toast } from 'sonner';
import AlgoBookShell from '@/components/AlgoBookShell';
import { QUEUE_INFO } from '@/constants/algoInfo';
import ColorLegend, { QUEUE_LEGEND } from '../ColorLegend';
import LibraryBackButton from '@/components/LibraryBackButton';

type QueueItem = { id: number; value: number };

const algosOptionMap: Record<string, string[]> = {
  queue: ['enqueue', 'dequeue', 'peek', 'clear'],
  deque: [
    'enqueueFirst',
    'enqueueLast',
    'dequeueFirst',
    'dequeueLast',
    'peek',
    'clear',
  ],
  'monotonic inc queue': ['enqueue', 'dequeue', 'peek', 'clear'],
  'monotonic dec queue': ['enqueue', 'dequeue', 'peek', 'clear'],
  'circular queue': ['enqueue', 'dequeue', 'peek', 'clear'],
};

const QUEUE_ALGO_LABELS: Record<string, string> = {
  queue: 'Standard Queue (FIFO)',
  deque: 'Double-Ended Queue (Deque)',
  'circular queue': 'Circular Queue',
  'monotonic inc queue': 'Monotonic Increasing Queue',
  'monotonic dec queue': 'Monotonic Decreasing Queue',
};

const OPERATION_LABELS: Record<string, string> = {
  enqueue: 'Enqueue',
  enqueueFirst: 'Enqueue front',
  enqueueLast: 'Enqueue back',
  dequeue: 'Dequeue',
  dequeueFirst: 'Dequeue front',
  dequeueLast: 'Dequeue back',
  peek: 'Peek',
  clear: 'Clear',
};

const QueuePage = () => {
  const [selectedAlgo, setSelectedAlgo] = useState('queue');
  const [input, setInput] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [removingIds, setRemovingIds] = useState<Set<number>>(new Set());
  const [phaseLabel, setPhaseLabel] = useState<string>();
  const queueContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const nextId = useRef(0);

  const options = algosOptionMap[selectedAlgo];
  const algos = Object.keys(algosOptionMap);
  const MAX_QUEUE_SIZE = 15;
  const active = queue.filter((i) => !removingIds.has(i.id));

  const { contextSafe } = useGSAP({ scope: queueContainerRef });

  useEffect(() => {
    generateRandomArray();
  }, []);

  const generateRandomArray = () => {
    setPhaseLabel(
      `Generated random elements for ${QUEUE_ALGO_LABELS[selectedAlgo] ?? 'Queue'}.`
    );
    // Clear queue first
    setQueue([]);
    setRemovingIds(new Set());
    itemRefs.current.clear();
    nextId.current = 0;

    let num = Math.floor(Math.random() * 8) + 2; // Generate 2-9 items
    const vals: number[] = [];
    while (num > 0) {
      vals.push(Math.floor(Math.random() * 100));
      num -= 1;
    }

    // A monotonic queue must satisfy its invariant from the very first
    // frame — random values would otherwise show a non-monotonic deque.
    if (selectedAlgo === 'monotonic inc queue') {
      vals.sort((a, b) => a - b);
    } else if (selectedAlgo === 'monotonic dec queue') {
      vals.sort((a, b) => b - a);
    }

    enqueue(vals);
  };
  const animateIn = contextSafe((el: HTMLDivElement) => {
    gsap.fromTo(
      el,
      { opacity: 0, x: 80, scale: 0.85 },
      { opacity: 1, x: 0, scale: 1, duration: 0.45, ease: 'back.out(1.7)' }
    );
  });

  const animateOut = contextSafe(
    (el: HTMLDivElement, onComplete: () => void) => {
      gsap.to(el, {
        opacity: 0,
        x: -80,
        scale: 0.85,
        duration: 0.35,
        ease: 'power2.in',
        onComplete,
      });
    }
  );

  const handleAlgoChange = (algo: string) => {
    setSelectedAlgo(algo);
    setQueue([]);
    setRemovingIds(new Set());
    itemRefs.current.clear();
    nextId.current = 0;
    toast(`Switched to ${algo}`, {
      position: 'bottom-right',
      closeButton: true,
    });
  };

  const compare = (a: number, b: number, isIncreasing: boolean) => {
    return isIncreasing ? a > b : a < b;
  };

  const monotonicEnqueue = (value: number, isInc: boolean) => {
    if (active.length === 0) {
      setPhaseLabel(
        `Queue is empty. ${value} becomes the first element and establishes the monotonic baseline.`
      );
      enqueue([value], false, false);
      return;
    }

    let popCount = 0;
    while (
      popCount < active.length &&
      compare(active[active.length - 1 - popCount].value, value, isInc)
    ) {
      popCount++;
    }

    if (active.length - popCount + 1 > MAX_QUEUE_SIZE) {
      toast.error(`Queue is full!`, {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }

    if (popCount === 0) {
      const mode = isInc ? 'increasing' : 'decreasing';
      setPhaseLabel(
        `Enqueue ${value}: invariant satisfied — appending keeps the queue monotonic ${mode} from front to back.`
      );
      enqueue([value], false, false);
      return;
    }

    const itemsToPop = active.slice(active.length - popCount);
    const mode = isInc ? 'increasing' : 'decreasing';

    const processPops = async () => {
      // itemsToPop is in order from front to back of the chunk.
      // We want to pop from the very back of the active queue first.
      const toPopReversed = [...itemsToPop].reverse();

      for (const target of toPopReversed) {
        const symbol = isInc ? '≥' : '≤';
        setPhaseLabel(
          `Monotonic violation: rear element ${target.value} ${symbol} incoming ${value}. Evicting ${target.value} before enqueue.`
        );

        const el = itemRefs.current.get(target.id);
        if (el) {
          // Colour the card itself (the wrapper is transparent), then lift it
          // slightly before it leaves from the rear so the eviction reads as
          // one continuous motion.
          const card = el.querySelector('.viz-item') as HTMLElement | null;
          const highlightTarget = card ?? el;
          gsap.to(highlightTarget, {
            backgroundColor: 'var(--viz-bar-swapping-bg)',
            color: 'var(--viz-bar-swapping-text)',
            scale: 1.05,
            transformOrigin: 'center center',
            duration: 0.3,
            ease: 'power2.out',
          });
          await new Promise((r) => setTimeout(r, 600)); // Breathing space

          setRemovingIds((prev) => new Set([...prev, target.id]));
          await new Promise<void>((resolve) => {
            gsap.to(el, {
              opacity: 0,
              x: 80,
              y: -10,
              scale: 0.85,
              duration: 0.4,
              ease: 'power2.in',
              onComplete: () => {
                setQueue((prev) =>
                  prev.filter((item) => item.id !== target.id)
                );
                setRemovingIds((prev) => {
                  const n = new Set(prev);
                  n.delete(target.id);
                  return n;
                });
                itemRefs.current.delete(target.id);
                resolve();
              },
            });
          });
        }
      }

      // Append directly: `enqueue` would read a stale `active` snapshot that
      // still contains the elements we just evicted.
      const item = { id: nextId.current++, value };
      setQueue((prev) => [...prev, item]);
      setPhaseLabel(
        `Enqueue ${value}: monotonic ${mode} invariant restored — ${value} is now at the rear.`
      );
      setTimeout(() => {
        const el = itemRefs.current.get(item.id);
        if (el) animateIn(el);
      }, 20);
    };

    processPops();
  };

  const enqueue = (values: number[], toFront = false, announce = true) => {
    if (active.length + values.length > MAX_QUEUE_SIZE) {
      setPhaseLabel(`Cannot enqueue: Queue has reached maximum capacity (${MAX_QUEUE_SIZE} items).`);
      toast.error(`Queue is full! (max ${MAX_QUEUE_SIZE} items)`, {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }
    const newItems = values.map((value) => ({ id: nextId.current++, value }));
    setQueue((prev) =>
      toFront ? [...newItems, ...prev] : [...prev, ...newItems]
    );
    if (announce && !toFront && values.length === 1) {
      setPhaseLabel(`Enqueue: Added ${values[0]} to rear (FIFO: First-In, First-Out).`);
    }
    newItems.forEach((item, idx) => {
      setTimeout(
        () => {
          const el = itemRefs.current.get(item.id);
          if (el) animateIn(el);
        },
        20 + idx * 50
      );
    });
  };

  const dequeue = (fromBack = false) => {
    if (active.length === 0) {
      setPhaseLabel('Cannot dequeue: Queue is currently empty (underflow).');
      toast('Queue is empty!', {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }
    const target = fromBack ? active[active.length - 1] : active[0];
    const el = itemRefs.current.get(target.id);
    if (!el) return;
    setPhaseLabel(`Dequeue: Removed ${target.value} from ${fromBack ? 'back' : 'front'}.`);
    setRemovingIds((prev) => new Set(prev).add(target.id));
    animateOut(el, () => {
      setQueue((prev) => prev.filter((i) => i.id !== target.id));
      setRemovingIds((prev) => {
        const n = new Set(prev);
        n.delete(target.id);
        return n;
      });
      itemRefs.current.delete(target.id);
      toast(`Dequeued ${target.value} from ${fromBack ? 'back' : 'front'}`, {
        position: 'bottom-right',
        closeButton: true,
      });
    });
  };

  const peek = () => {
    if (active.length === 0) {
      setPhaseLabel('Cannot peek: Queue is currently empty.');
      toast('Queue is empty!', {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }

    setPhaseLabel(`Peek: Front element is ${active[0].value} (next in line to be dequeued).`);

    const el = itemRefs.current.get(active[0].id);
    if (el) {
      // 1. Lift + brand border flash
      gsap.to(el, {
        scale: 1.12,
        y: -6,
        borderColor: 'var(--brand)',
        duration: 0.3,
        ease: 'back.out(2)',
      });
      // 2. Inner card colour wash (targets the inner div child)
      const inner = el.querySelector('div') as HTMLElement | null;
      if (inner) {
        gsap.to(inner, {
          backgroundColor:
            'color-mix(in srgb, var(--brand) 22%, var(--viz-item-bg))',
          duration: 0.3,
          ease: 'power1.out',
        });
      }
      // 3. Hold briefly then settle back
      gsap.to(el, {
        scale: 1,
        y: 0,
        borderColor: 'var(--viz-item-border)',
        delay: 0.65,
        duration: 0.35,
        ease: 'power2.out',
        onComplete: () => setPhaseLabel(''),
      });
      if (inner) {
        gsap.to(inner, {
          backgroundColor: 'var(--viz-item-bg)',
          delay: 0.65,
          duration: 0.35,
          ease: 'power2.out',
        });
      }
    }

    toast(`Front: ${active[0].value}`, {
      position: 'bottom-right',
      closeButton: true,
    });
  };

  const clear = () => {
    if (active.length === 0) {
      toast('Queue is already empty!', {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }
    const allIds = new Set(active.map((i) => i.id));
    setRemovingIds((prev) => new Set([...prev, ...allIds]));
    active.forEach((item, idx) => {
      const el = itemRefs.current.get(item.id);
      if (!el) return;
      gsap.to(el, {
        opacity: 0,
        scale: 0.4,
        y: -30,
        duration: 0.3,
        delay: idx * 0.06,
        ease: 'back.in(1.7)',
        onComplete: () => {
          itemRefs.current.delete(item.id);
          if (idx === active.length - 1) {
            setQueue([]);
            setRemovingIds(new Set());
            nextId.current = 0;
            toast('Queue cleared', {
              position: 'bottom-right',
              closeButton: true,
            });
          }
        },
      });
    });
  };

  const handleOperation = (op: string) => {
    switch (op) {
      case 'enqueue':
      case 'enqueueLast': {
        const values = input
          .split(',')
          .map((v) => parseInt(v.trim()))
          .filter((v) => !isNaN(v));
        if (values.length === 0) {
          toast.error('Enter valid numbers', {
            position: 'bottom-right',
            closeButton: true,
          });
          return;
        }

        if (
          selectedAlgo === 'monotonic inc queue' ||
          selectedAlgo === 'monotonic dec queue'
        ) {
          if (values.length > 1) {
            toast(
              'Monotonic animations work best one at a time. Processing first item only.',
              {
                position: 'bottom-right',
              }
            );
          }
          monotonicEnqueue(values[0], selectedAlgo === 'monotonic inc queue');
          setInput(values.slice(1).join(', '));
        } else {
          enqueue(values, false);
          setInput('');
        }
        break;
      }
      case 'enqueueFirst': {
        const values = input
          .split(',')
          .map((v) => parseInt(v.trim()))
          .filter((v) => !isNaN(v));
        if (values.length === 0) {
          toast.error('Enter valid numbers', {
            position: 'bottom-right',
            closeButton: true,
          });
          return;
        }
        enqueue(values, true);
        setInput('');
        break;
      }
      case 'dequeue':
      case 'dequeueFirst':
        dequeue(false);
        break;
      case 'dequeueLast':
        dequeue(true);
        break;
      case 'peek':
        peek();
        break;
      case 'clear':
        clear();
        break;
    }
  };

  const activeLen = queue.filter((i) => !removingIds.has(i.id)).length;

  return (
    <AlgoBookShell
      algoInfo={QUEUE_INFO}
      helper={{ text: phaseLabel || ' ', defaultVisible: true }}
    >
      <div className="flex h-full min-h-0 flex-col bg-background">
        {/* Navbar */}
        <div className="algo-toolbar shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <LibraryBackButton />
            <Input
              className="input w-32"
              placeholder="Value"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyUp={(e) => {
                if (e.key === 'Enter') handleOperation('enqueue');
              }}
            />
            <button
              className="btn-primary"
              onClick={() => handleOperation('enqueue')}
            >
              Enqueue
            </button>
            <button className="btn-neutral" onClick={generateRandomArray}>
              Generate random
            </button>
            <div className="w-px h-6 " />
            <div className="flex gap-2 flex-wrap">
              {options
                .filter(
                  (o) =>
                    o !== 'enqueue' &&
                    o !== 'enqueueFirst' &&
                    o !== 'enqueueLast'
                )
                .map((op) => (
                  <button
                    key={op}
                    className={
                      op.includes('dequeue') || op === 'clear'
                        ? 'btn-danger'
                        : 'btn-neutral'
                    }
                    onClick={() => handleOperation(op)}
                  >
                    {OPERATION_LABELS[op] ?? op}
                  </button>
                ))}
              {(options.includes('enqueueFirst') ||
                options.includes('enqueueLast')) && (
                <>
                  <button
                    className="btn-primary"
                    onClick={() => handleOperation('enqueueFirst')}
                  >
                    Enqueue front
                  </button>
                  <button
                    className="btn-primary"
                    onClick={() => handleOperation('enqueueLast')}
                  >
                    Enqueue back
                  </button>
                </>
              )}
            </div>
          </div>

          <Select value={selectedAlgo} onValueChange={handleAlgoChange}>
            <SelectTrigger className="w-56 select-trigger">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent className="select-content">
              <SelectGroup>
                <SelectLabel>Queue Type</SelectLabel>
                {algos.map((a) => (
                  <SelectItem key={a} value={a}>
                    {QUEUE_ALGO_LABELS[a] ?? a}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/* Main canvas */}
        <div className="flex min-h-0 flex-1 flex-col justify-center items-center px-8 py-6 gap-4">
          {/* Direction label */}
          <div className="flex w-full max-w-5xl justify-between text-[11px] font-mono muted-text px-1">
            <span>Front</span>
            <span>Back</span>
          </div>

          {/* Queue row */}
          <div
            ref={queueContainerRef}
            className="w-full max-w-5xl min-h-[120px] flex items-center gap-3 flex-nowrap overflow-x-auto
            border-2 rounded-2xl viz-canvas px-6 py-5"
          >
            {queue.length === 0 && (
              <p className="muted-text font-mono text-sm mx-auto">
                — empty —
              </p>
            )}

            {queue.map((item, idx) => (
              <div
                key={item.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(item.id, el);
                }}
                className="flex flex-col items-center flex-shrink-0"
                style={{ opacity: 0 }}
              >
                {/* Card */}
                <div
                  className="w-20 h-16 rounded-xl viz-item flex flex-col items-center justify-center gap-0.5 border-2 font-bold shadow-sm"
                  style={{
                    transition: 'background-color 0.15s, box-shadow 0.15s',
                  }}
                >
                  <span className="text-xl leading-none">{item.value}</span>
                </div>
                {/* Index label */}
                <span className="text-[10px] font-mono mt-1 muted-text">
                  [
                  {selectedAlgo === 'circular queue'
                    ? item.id % MAX_QUEUE_SIZE
                    : idx}
                  ]
                </span>
              </div>
            ))}
          </div>

          {/* Arrows label row */}
          {queue.length > 0 && (
            <div className="text-[10px] font-mono muted-text">
              ← dequeue from front &nbsp;&nbsp;|&nbsp;&nbsp; enqueue to back →
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="shrink-0 border-t panel-bg">
          <div className="flex justify-between items-center px-8 py-4">
            <span className="text-xs font-mono muted-text capitalize">
              {selectedAlgo}
            </span>
            <span className="text-xs font-mono text-brand">
              {activeLen} / {MAX_QUEUE_SIZE} items
            </span>
          </div>
          {/* Legend stays in the layout flow so it can never cover the queue */}
          <ColorLegend entries={QUEUE_LEGEND} className="px-4 py-1.5" />
        </footer>
      </div>
    </AlgoBookShell>
  );
};

export default QueuePage;
