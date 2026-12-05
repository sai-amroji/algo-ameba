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
import { STACK_ALGO_INFO } from '@/constants/algoInfo';
import ColorLegend, { STACK_LEGEND } from '../ColorLegend';
import LibraryBackButton from '@/components/LibraryBackButton';

type Status = 'popping' | 'pushing';
type StackItem = { id: number; value: number; status: Status };

let uid = 0;

const makeItem = (value: number): StackItem => ({
  id: ++uid,
  value,
  status: 'pushing',
});

const ALGO_OPTIONS: string[] = [
  'stack',
  'monotonic inc stack',
  'monotonic dec stack',
];

const ALGO_LABELS: Record<string, string> = {
  stack: 'Standard Stack (LIFO)',
  'monotonic inc stack': 'Monotonic Increasing Stack',
  'monotonic dec stack': 'Monotonic Decreasing Stack',
};

const OPERATION_LABELS: Record<string, string> = {
  push: 'Push',
  pop: 'Pop',
  peek: 'Peek',
  clear: 'Clear',
};

const StackPage = () => {
  const [algo, setAlgo] = useState('stack');
  const [input, setInput] = useState('');
  const [stack, setStack] = useState<StackItem[]>([]);
  const [phaseLabel, setPhaseLabel] = useState('');
  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP({ scope: containerRef });

  const options = ['pop', 'push', 'clear', 'peek'];
  const activeS = stack.filter((i) => i.status === 'pushing');
  const MAX_STACK_SIZE = 15;
  const isFull = activeS.length >= MAX_STACK_SIZE;
  const isEmpty = activeS.length === 0;

  const getRef = (id: number) => itemRefs.current.get(id);
  const removeFromState = (id: number) =>
    setStack((prev) => prev.filter((i) => i.id !== id));
  const markExiting = (id: number) =>
    setStack((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: 'popping' as Status } : i))
    );

  useEffect(() => {
    generateRandom();
  }, []);

  const generateRandom = () => {
    setPhaseLabel(`Generated a random ${ALGO_LABELS[algo] ?? 'stack'}.`);
    setStack([]);
    itemRefs.current.clear();
    uid = 0;

    let size = Math.floor(Math.random() * 8) + 2; // Generate 2-9 items
    let nums: number[] = [];
    for (let i = 0; i < size; i++) {
      nums.push(Math.floor(Math.random() * 100));
    }

    if (algo === 'monotonic inc stack') {
      nums.sort((a, b) => b - a);
    } else if (algo === 'monotonic dec stack') {
      nums.sort((a, b) => a - b);
    }

    const newItems = nums.map((value) => ({
      id: ++uid,
      value,
      status: 'pushing' as Status,
    }));

    setStack(newItems);

    setTimeout(() => {
      newItems.forEach((item, i) => {
        const el = getRef(item.id);
        if (!el) return;
        const staggerIndex = newItems.length - 1 - i;
        gsap.fromTo(
          el,
          { opacity: 0, y: -60, scale: 0.85 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.45,
            delay: staggerIndex * 0.1,
            ease: 'back.out(1.7)',
          }
        );
      });
    }, 20);
  };

  const push = (value: number, forceBase = false) => {
    if (!forceBase && algo != 'stack') {
      monotonicStack(value, algo == 'monotonic inc stack');
      return;
    }

    if (isFull) {
      setPhaseLabel('Cannot push: Stack has reached maximum capacity (15 items).');
      return toast('Stack is full!', {
        position: 'bottom-right',
        closeButton: true,
      });
    }

    setPhaseLabel(`Push: Adding ${value} to the top of the stack (LIFO: Last-In, First-Out).`);
    const item = makeItem(value);
    setStack((prev) => [item, ...prev]);
    setTimeout(() => {
      const el = getRef(item.id);
      if (!el) return;
      gsap.fromTo(
        el,
        { opacity: 0, y: -60, scale: 0.85 },
        { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.7)' }
      );
    }, 20);
  };

  const pop = () => {
    if (isEmpty) {
      setPhaseLabel('Cannot pop: Stack is currently empty (underflow).');
      return toast('Stack is empty!', {
        position: 'bottom-right',
        closeButton: true,
      });
    }
    const target = activeS[0];
    setPhaseLabel(`Pop: Removing ${target.value} from the top of the stack.`);
    const el = getRef(target.id);
    if (!el) return;
    markExiting(target.id);
    gsap.to(el, {
      opacity: 0,
      y: -60,
      scale: 0.85,
      duration: 0.38,
      ease: 'power2.in',
      onComplete: () => {
        removeFromState(target.id);
        itemRefs.current.delete(target.id);
        toast(`Popped ${target.value}`, {
          position: 'bottom-right',
          closeButton: true,
        });
      },
    });
  };

  const peek = () => {
    if (isEmpty) {
      setPhaseLabel('Cannot peek: Stack is currently empty.');
      return toast('Stack is empty!', {
        position: 'bottom-right',
        closeButton: true,
      });
    }
    const target = activeS[0];
    setPhaseLabel(`Peek: Inspecting top element (${target.value}) without removing it.`);
    const el = getRef(target.id);
    if (el) {
      // 1. Lift the top card and flash the brand border
      gsap.to(el, {
        x: 10,
        scale: 1.06,
        borderColor: 'var(--brand)',
        backgroundColor:
          'color-mix(in srgb, var(--brand) 18%, var(--viz-item-bg))',
        duration: 0.28,
        ease: 'back.out(2)',
      });
      // 2. Hold
      // 3. Settle back cleanly
      gsap.to(el, {
        x: 0,
        scale: 1,
        borderColor: 'var(--viz-item-border)',
        backgroundColor: 'var(--viz-item-bg)',
        delay: 0.7,
        duration: 0.32,
        ease: 'power2.out',
        onComplete: () => setPhaseLabel(''),
      });
    }
    toast(`Top: ${target.value}`, {
      position: 'bottom-right',
      closeButton: true,
    });
  };

  const clear = () => {
    if (isEmpty) {
      setPhaseLabel('Cannot clear: Stack is already empty');
      return toast('Stack is already empty!', {
        position: 'bottom-right',
        closeButton: true,
      });
    }
    setPhaseLabel('Clearing all elements from the stack');
    activeS.forEach((item, i) => {
      const el = getRef(item.id);
      if (!el) return;
      markExiting(item.id);
      gsap.to(el, {
        opacity: 0,
        scale: 0.4,
        y: -50,
        duration: 0.3,
        delay: i * 0.06,
        ease: 'back.in(1.7)',
        onComplete: () => {
          removeFromState(item.id);
          itemRefs.current.delete(item.id);
          if (i === activeS.length - 1)
            toast('Stack cleared', {
              position: 'bottom-right',
              closeButton: true,
            });
        },
      });
    });
  };

  const compare = (a: number, b: number, isIncreasing: boolean) => {
    return isIncreasing ? a > b : a < b;
  };

  const monotonicStack = (value: number, isInc: boolean) => {
    if (activeS.length === 0) {
      setPhaseLabel(`Stack is empty. Pushing first element (${value}) to baseline.`);
      push(value, true);
      return;
    }

    if (isFull) {
      setPhaseLabel('Cannot push: Stack has reached maximum capacity.');
      return toast('Stack full', {
        position: 'bottom-right',
        closeButton: true,
      });
    }

    let popCount = 0;
    while (
      popCount < activeS.length &&
      compare(activeS[popCount].value, value, isInc)
    ) {
      popCount++;
    }

    if (popCount === 0) {
      const mode = isInc ? 'increasing' : 'decreasing';
      setPhaseLabel(
        `Pushing ${value}: Maintains monotonic ${mode} property (no elements need to be popped).`
      );
      push(value, true);
      return;
    }

    const mode = isInc ? 'increasing' : 'decreasing';
    setPhaseLabel(
      `Popping ${popCount} element(s) that violate the monotonic ${mode} invariant, then pushing ${value}.`
    );

    // 2. Animate the pops sequentially
    const itemsToPop = activeS.slice(0, popCount);

    const processPops = async () => {
      for (const target of itemsToPop) {
        const symbol = isInc ? '≥' : '≤';
        setPhaseLabel(
          `Monotonic violation: Top element ${target.value} ${symbol} ${value}. Popping ${target.value} to restore order.`
        );

        const el = getRef(target.id);
        if (el) {
          gsap.to(el, {
            backgroundColor: 'var(--viz-bar-swapping-bg)',
            duration: 0.3,
          });
          await new Promise((r) => setTimeout(r, 600)); // Breathing space

          markExiting(target.id);
          await new Promise<void>((resolve) => {
            gsap.to(el, {
              opacity: 0,
              y: -60,
              scale: 0.85,
              duration: 0.38,
              ease: 'power2.in',
              onComplete: () => {
                removeFromState(target.id);
                itemRefs.current.delete(target.id);
                resolve();
              },
            });
          });
        }
      }

      setPhaseLabel(`Push: Placed ${value} onto the stack.`);
      const item = makeItem(value);
      setStack((prev) => [item, ...prev]);

      setTimeout(() => {
        const el = getRef(item.id);
        if (!el) return;
        gsap.fromTo(
          el,
          { opacity: 0, y: -60, scale: 0.85 },
          { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.7)' }
        );
      }, 20); // Small DOM render delay
    };

    processPops();
  };

  const handleAlgoChange = (next: string) => {
    setAlgo(next);
    setStack([]);
    itemRefs.current.clear();
    toast(`Switched to ${next}`, {
      position: 'bottom-right',
      closeButton: true,
    });
  };

  const handleOperation = (op: string) => {
    if (op === 'push') {
      const vals = input
        .split(',')
        .map((v) => parseInt(v.trim()))
        .filter((v) => !isNaN(v));
      if (vals.length === 0) {
        return toast('Enter a valid number', {
          position: 'bottom-right',
          closeButton: true,
        });
      }

      const availableSpace = MAX_STACK_SIZE - activeS.length;
      if (vals.length > availableSpace) {
        toast('Stack is full or not enough space!', {
          position: 'bottom-right',
          closeButton: true,
        });
      }

      const toPush = vals.slice(0, availableSpace);
      if (algo !== 'stack' && toPush.length > 1) {
        toast(
          'Monotonic animations work best one at a time. Processing first item only.',
          {
            position: 'bottom-right',
          }
        );
        push(toPush[0]);
        setInput(toPush.slice(1).join(', '));
      } else {
        toPush.forEach((num, index) => {
          setTimeout(() => push(num), index * 150);
        });
        setInput('');
      }
    } else if (op === 'pop') pop();
    else if (op === 'peek') peek();
    else if (op === 'clear') clear();
  };

  return (
    <AlgoBookShell
      algoInfo={STACK_ALGO_INFO[algo] ?? null}
      helper={{
        text: phaseLabel || '',
        defaultVisible: true,
      }}
    >
      <div className="flex h-full min-h-0 flex-col bg-background">
        {/* Navbar */}
        <div className="algo-toolbar shrink-0">
          <div className="flex items-center gap-3">
            <LibraryBackButton />
            <Input
              className="input w-32"
              placeholder="Value"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyUp={(e) => {
                if (e.key === 'Enter') handleOperation('push');
              }}
            />
            <button
              className="btn-primary"
              onClick={() => handleOperation('push')}
            >
              Push
            </button>
            <div className="w-px h-6 bg-border" />
            <div className="flex flex-wrap gap-2">
              {options
                .filter((o) => o !== 'push')
                .map((op) => (
                  <button
                    key={op}
                    className={
                      op === 'pop' || op === 'clear'
                        ? 'btn-danger'
                        : 'btn-neutral'
                    }
                    onClick={() => handleOperation(op)}
                  >
                    {OPERATION_LABELS[op] ?? op}
                  </button>
                ))}
            </div>
            <button className="btn-neutral" onClick={generateRandom}>
              Generate random
            </button>
          </div>

          <Select value={algo} onValueChange={handleAlgoChange}>
            <SelectTrigger className="w-56 select-trigger">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent className="select-content">
              <SelectGroup>
                <SelectLabel>Stack Type</SelectLabel>
                {ALGO_OPTIONS.map((a) => (
                  <SelectItem key={a} value={a}>
                    {ALGO_LABELS[a] ?? a}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/* Main canvas */}
        <div className="flex min-h-0 flex-1 canvas border-0 justify-center items-stretch px-4 pt-6 sm:px-8">
          <div className="flex h-full min-h-0 w-full max-w-xs flex-col items-center gap-2">
            {/* TOP label */}
            <span className="text-[11px] font-mono mb-1 muted-text">Top ↓</span>

            {/* Stack column — fills the space left between toolbar and
                footer so every pushed item stays inside the card. */}
            <div
              ref={containerRef}
              className="w-full flex flex-1 min-h-0 flex-col items-center gap-2 overflow-y-auto
              border-2 rounded-2xl viz-canvas px-4 py-5"
            >
              {stack.length === 0 && (
                <p className="muted-text font-mono text-sm mt-auto mb-auto">
                  — empty —
                </p>
              )}

              {stack.map((item, idx) => (
                <div
                  key={item.id}
                  ref={(el) => {
                    if (el) itemRefs.current.set(item.id, el);
                  }}
                  className="w-full flex items-center justify-between rounded-xl viz-item px-4 py-0 flex-shrink-0 border-2 shadow-sm"
                  style={{
                    height: 52,
                    opacity: 0,
                    transition: 'background-color 0.15s, box-shadow 0.15s',
                  }}
                >
                  {/* Index badge */}
                  <span className="text-[12px] font-mono w-6 text-center rounded opacity-100">
                    {activeS.length - 1 - idx}
                  </span>
                  {/* Value */}
                  <span className="text-xl font-bold">{item.value}</span>
                  {/* Top indicator */}
                  <span
                    className="text-[10px] font-mono w-8 text-right font-bold"
                    style={{
                      color: idx === 0 ? 'var(--brand)' : 'transparent',
                    }}
                  >
                    top
                  </span>
                </div>
              ))}
            </div>

            {/* BOTTOM label */}
            <span className="text-[11px] font-mono mt-1 muted-text">
              Bottom
            </span>
          </div>
        </div>

        {/* Footer */}
        <footer className="shrink-0 border-0 panel-bg">
          <div className="flex justify-between items-center px-8 py-4">
            <span className="text-xs font-mono muted-text">
              {algo.toUpperCase()}
            </span>
            <span className="text-xs font-mono text-brand">
              {activeS.length} / {MAX_STACK_SIZE} items
            </span>
          </div>
          {/* Legend stays in the layout flow so it can never cover the card */}
          <ColorLegend entries={STACK_LEGEND} className="px-4 py-1.5" />
        </footer>
      </div>
    </AlgoBookShell>
  );
};

export default StackPage;
