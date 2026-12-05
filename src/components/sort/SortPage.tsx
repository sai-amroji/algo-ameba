import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import gsap from '@/gsapSetup';
import Flip from 'gsap/Flip';
import { useGSAP } from '@gsap/react';
import SharedLayout from '@/components/SharedLayout';
import { toast } from 'sonner';
import AlgoBookShell from '@/components/AlgoBookShell';
import { SORT_ALGO_INFO } from '@/constants/algoInfo';
import {
  SORT_BASIC_LEGEND,
  SORT_MERGE_LEGEND,
  SORT_QUICK_LEGEND,
} from '@/components/ColorLegend';
import {
  sortAlgorithmBuilders,
  type SortFrame,
  type SortAlgorithmKey,
  type SortBar,
  type SortBarState,
} from './SortAlgos';

gsap.registerPlugin(Flip, useGSAP);

const createBarId = () =>
  `bar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const algoMap = [
  { name: 'Bubble Sort', value: 'bubble' },
  { name: 'Selection Sort', value: 'selection' },
  { name: 'Insertion Sort', value: 'insertion' },
  { name: 'Merge Sort', value: 'merge' },
  { name: 'Quick Sort', value: 'quick' },
] as const;

const getBarColor = (state: SortBarState | undefined) => {
  switch (state) {
    case 'pivot':
      // gold — the chosen pivot, visually distinct from everything else
      return 'viz-bar-pivot border-2 border-transparent font-bold';
    case 'checking':
      return 'viz-bar-checking shadow-sm border-2 border-transparent font-bold';
    case 'comparing':
      return 'viz-bar-comparing shadow-sm border-2 border-transparent font-bold';
    case 'swapping':
      return 'viz-bar-swapping border-2 border-transparent font-bold';
    case 'placed':
      return 'viz-bar-placed border-2 border-transparent font-bold';
    case 'active':
      // active range background (dimmed) in quick sort
      return 'viz-bar-active border-2 border-transparent';
    case 'splitting':
      return 'viz-bar-splitting shadow-sm border-2 border-transparent font-bold';
    case 'merging':
      return 'viz-bar-merging shadow-sm border-2 border-transparent font-bold';
    case 'sorted':
      return 'viz-bar-sorted border-2 border-transparent font-bold';
    default:
      return 'viz-bar border-2 border-transparent';
  }
};

const SortPage = () => {
  const [, setSearchParams] = useSearchParams();
  const initialMode: SortAlgorithmKey = 'bubble';
  const [mode, setMode] = useState<SortAlgorithmKey>(initialMode);
  const [bars, setBars] = useState<SortBar[]>([]);
  const [barStates, setBarStates] = useState<Record<string, SortBarState>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.75);
  const [inputValue, setInputValue] = useState('');
  const [phaseLabel, setPhaseLabel] = useState(' ');
  const [currentStep, setCurrentStep] = useState<string | null>(null);

  const barsContainerRef = useRef<HTMLDivElement>(null);
  const isClearedRef = useRef(false); // true when user explicitly cleared — skip auto-regen
  const barRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  // Invalidates animation callbacks scheduled by a previous run so a frame
  // queued in a rAF can never move bars after the algorithm was switched.
  const animationTokenRef = useRef(0);
  const pendingFrameRef = useRef<number | null>(null);
  const [labels, setLabels] = useState<string[]>([]);

  const getExistingBarElements = (ids: string[]) =>
    ids
      .map((id) => barRefs.current[id])
      .filter((el): el is HTMLDivElement => Boolean(el));

  const getAllBarElements = () =>
    Object.values(barRefs.current).filter((el): el is HTMLDivElement =>
      Boolean(el)
    );

  // ── Merge sort frame animator ───────────────────────────────────────────────
  // Translates frame.offsets {xFraction, yLevel} into real pixel GSAP tweens.
  //
  // SPREAD_PX: how far bars spread at xFraction=±1. Scales with container width
  //            so it looks the same on any screen. Caps so bars don't fly off-screen.
  // LIFT_PX:   how far a bar rises when selected during a merge step.
  const animateMergeFrame = (frame: SortFrame) => {
    if (!barsContainerRef.current) return;

    const container = barsContainerRef.current;
    const containerW = container.getBoundingClientRect().width;
    const barCount = frame.bars.length;
    // Spread factor: at barCount=15, SPREAD_PX ≈ 160px. Scales with bar count.
    const SPREAD_PX = Math.min(
      containerW * 0.45,
      (containerW / barCount) * 3.2
    );
    const LIFT_PX = 52; // how high a selected bar rises

    const { offsets, bars: frameBars } = frame;

    frameBars.forEach((bar) => {
      const el = barRefs.current[bar.id];
      if (!el) return;

      const off = offsets?.[bar.id];
      const targetX = off ? off.xFraction * SPREAD_PX : 0;
      const targetY = off ? -(off.yLevel * LIFT_PX) : 0;

      gsap.to(el, {
        x: targetX,
        y: targetY,
        duration: Math.max(0.35, frame.duration * 0.7),
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
    });
  };

  // ── Timeline ────────────────────────────────────────────────────────────────
  useGSAP(() => {
    timelineRef.current = gsap.timeline({ paused: true });
    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
    };
  }, []);

  useEffect(() => {
    timelineRef.current?.timeScale(speed);
  }, [speed]);

  useEffect(() => {
    if (bars.length > 0) return;
    if (isClearedRef.current) {
      // User hit Clear — show empty canvas, don't auto-generate.
      isClearedRef.current = false;
      return;
    }
    const randomBars = Array.from({ length: 12 }, () => ({
      id: createBarId(),
      value: Math.floor(Math.random() * 50) + 1,
    }));
    setBars(randomBars);
  }, [bars.length]);

  // Subtle fade+lift on the bars canvas when the algorithm switches
  useGSAP(
    () => {
      if (!barsContainerRef.current) return;
      gsap.fromTo(
        barsContainerRef.current,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }
      );
    },
    { dependencies: [mode], scope: barsContainerRef, revertOnUpdate: true }
  );

  const clampSpeed = (v: number) => Math.min(3, Math.max(0.25, v));

  const validModes = new Set<SortAlgorithmKey>([
    'bubble',
    'selection',
    'insertion',
    'merge',
    'quick',
  ]);
  const updateMode = (next: string) => {
    const normalised: SortAlgorithmKey = validModes.has(
      next as SortAlgorithmKey
    )
      ? (next as SortAlgorithmKey)
      : 'bubble';
    setMode(normalised);
    setSearchParams({ mode: normalised }, { replace: true });
    resetTimeline();
  };

  const resetTimeline = () => {
    timelineRef.current?.clear().pause(0);
    animationTokenRef.current += 1;
    if (pendingFrameRef.current !== null) {
      cancelAnimationFrame(pendingFrameRef.current);
      pendingFrameRef.current = null;
    }
    const all = getAllBarElements();
    if (all.length > 0) {
      // Kill both GSAP tweens and any in-flight Flip tween, then remove the
      // inline transform entirely. Leaving a stale translate is what made
      // bars hang in mid-air when the algorithm was switched mid-run.
      Flip.killFlipsOf(all);
      gsap.killTweensOf(all);
      gsap.set(all, { clearProps: 'transform' });
    }
    setLabels([]);
    setIsPlaying(false);
    setBarStates({});
    setPhaseLabel('');
    setCurrentStep(null);
  };

  const handleInsert = () => {
    if (inputValue.includes(',')) {
      const numbers = inputValue
        .split(',')
        .map((num) => parseInt(num.trim(), 10));
      if (numbers.some(isNaN)) {
        toast('Please enter a valid number', {
          position: 'bottom-right',
          closeButton: true,
        });
        return;
      }
      if (numbers.some((num) => num < -50 || num > 50)) {
        toast('Enter a value between -50 and 50', {
          position: 'bottom-right',
          closeButton: true,
        });
        return;
      }
      setBars((prev) => [
        ...prev,
        ...numbers.map((num) => ({ id: createBarId(), value: num })),
      ]);
      setInputValue('');
      resetTimeline();
      return;
    }

    const parsed = Number.parseInt(inputValue.trim(), 10);

    if (Number.isNaN(parsed)) {
      toast('Please enter a valid number', {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }
    if (parsed < -50 || parsed > 50) {
      toast('Enter a value between -50 and 50', {
        position: 'bottom-right',
        closeButton: true,
      });
      return;
    }
    setBars((prev) => [...prev, { id: createBarId(), value: parsed }]);
    setInputValue('');
    resetTimeline();
  };

  const generateRandomArray = () => {
    const randomBars = Array.from({ length: 12 }, () => ({
      id: createBarId(),
      value: Math.floor(Math.random() * 50) + 1,
    }));
    setBars(randomBars);
    resetTimeline();
  };

  const buildSortTimeline = () => {
    const timeline = timelineRef.current;
    if (!timeline || bars.length === 0) return;

    const frames = sortAlgorithmBuilders[mode](bars);
    if (frames.length === 0) return;

    const animationToken = ++animationTokenRef.current;
    if (pendingFrameRef.current !== null) {
      cancelAnimationFrame(pendingFrameRef.current);
      pendingFrameRef.current = null;
    }
    // Starting a fresh run must not inherit half-finished Floating / Flip
    // transforms from the previous run.
    const allBars = getAllBarElements();
    if (allBars.length > 0) {
      Flip.killFlipsOf(allBars);
      gsap.killTweensOf(allBars);
      gsap.set(allBars, { clearProps: 'transform' });
    }

    timeline.clear().pause(0);
    timeline.eventCallback('onComplete', () => {
      setIsPlaying(false);
      setPhaseLabel('');
      setCurrentStep(null);
    });
    timeline.eventCallback('onInterrupt', () => {
      setIsPlaying(false);
      setPhaseLabel('');
      setCurrentStep(null);
    });

    const nextLabels: string[] = [];

    frames.forEach((frame, index) => {
      const label = `step-${index}`;
      nextLabels.push(label);
      timeline.addLabel(label);

      timeline.call(
        () => {
          setBars(frame.bars);
          setBarStates(frame.states);
          if (frame.phaseLabel !== undefined) setPhaseLabel(frame.phaseLabel);
          if (frame.stepKey !== undefined) setCurrentStep(frame.stepKey);

          pendingFrameRef.current = requestAnimationFrame(() => {
            pendingFrameRef.current = null;
            if (animationTokenRef.current !== animationToken) return;

            if (mode === 'merge') {
              animateMergeFrame(frame);
              return;
            }

            // Other algorithms: use Flip for position-swap animation
            const targets = getAllBarElements();
            if (targets.length > 0) gsap.killTweensOf(targets);
            const flipState = Flip.getState(targets);
            Flip.from(flipState, {
              targets: getExistingBarElements(frame.bars.map((b) => b.id)),
              duration: Math.max(0.2, frame.duration * 0.45),
              ease: 'power2.inOut',
              absolute: false,
              overwrite: true,
            });
          });
        },
        undefined,
        label
      );

      timeline.to({}, { duration: frame.duration }, label);
    });

    setLabels(nextLabels);
    setIsPlaying(true);
    timeline.play(0);
  };

  const playSteps = () => {
    if (!isPlaying) {
      timelineRef.current?.play();
      setIsPlaying(true);
    }
  };
  const pauseSteps = () => {
    if (isPlaying) {
      timelineRef.current?.pause();
      setIsPlaying(false);
    }
  };

  const nextStep = () => {
    const tl = timelineRef.current;
    if (!tl || isPlaying || labels.length === 0) return;
    const ci = labels.indexOf(tl.currentLabel());
    tl.seek(labels[Math.min(ci < 0 ? 0 : ci + 1, labels.length - 1)]);
  };

  const prevStep = () => {
    const tl = timelineRef.current;
    if (!tl || isPlaying || labels.length === 0) return;
    const ci = labels.indexOf(tl.currentLabel());
    tl.seek(labels[Math.max(ci <= 0 ? 0 : ci - 1, 0)]);
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <AlgoBookShell
      algoInfo={SORT_ALGO_INFO[mode] ?? null}
      helper={{ text: phaseLabel, defaultVisible: true }}
      currentStep={currentStep}
    >
      <SharedLayout
        inputValue={inputValue}
        setInputValue={setInputValue}
        handleInsert={handleInsert}
        handleSearch={buildSortTimeline}
        actionLabel="Sort"
        generateRandomArray={generateRandomArray}
        handleClear={() => {
          isClearedRef.current = true;
          setBars([]);
          resetTimeline();
        }}
        algoMap={algoMap.map((a) => ({ name: a.name, value: a.value }))}
        isPlaying={isPlaying}
        onPlay={playSteps}
        onPause={pauseSteps}
        onNext={nextStep}
        onPrev={prevStep}
        selectedAlgorithm={mode}
        onAlgorithmChange={updateMode}
        speed={speed}
        onSpeedChange={(v) => setSpeed(clampSpeed(v))}
        onSpeedIncrease={() => setSpeed((p) => clampSpeed(p + 0.25))}
        onSpeedDecrease={() => setSpeed((p) => clampSpeed(p - 0.25))}
        legend={
          mode === 'merge'
            ? SORT_MERGE_LEGEND
            : mode === 'quick'
              ? SORT_QUICK_LEGEND
              : SORT_BASIC_LEGEND
        }
      >
        <div
          className="w-full flex flex-col justify-center items-center max-w-[1600px] px-4 sm:px-6 md:px-12 py-3 sm:py-4 overflow-visible"
          style={{
            minHeight:
              mode === 'merge' || mode === 'quick'
                ? 'clamp(220px, 52vh, 600px)'
                : 'clamp(160px, 42vh, 400px)',
          }}
        >
          {/* Phase label — merge sort split/merge context + quick sort pivot announcement */}
          {(mode === 'merge' || mode === 'quick') && (
            <div
              className="mb-2 text-sm font-mono tracking-wide transition-all duration-500 min-h-[1.5rem]"
              style={{ color: 'var(--brand)', opacity: phaseLabel ? 1 : 0 }}
            >
              {phaseLabel}
            </div>
          )}

          <div
            ref={barsContainerRef}
            className="relative bar-container flex gap-1 sm:gap-2 justify-center items-end p-3 sm:p-4 overflow-visible"
            style={{
              minHeight:
                mode === 'merge' || mode === 'quick'
                  ? 'clamp(140px, 36vh, 360px)'
                  : 'clamp(100px, 26vh, 260px)',
            }}
          >
            {bars.map((bar) => (
              <div
                key={bar.id}
                data-barid={bar.id}
                ref={(node) => {
                  barRefs.current[bar.id] = node;
                }}
                className={`bar w-5 sm:w-7 md:w-10 rounded-t-[5px] rounded-b-[2px] flex items-center justify-center font-mono text-[8px] sm:text-xs md:text-sm ${getBarColor(barStates[bar.id])}`}
                style={{ height: `${Math.max(Math.abs(bar.value) * 4, 30)}px` }}
              >
                {bar.value}
              </div>
            ))}
          </div>
        </div>
      </SharedLayout>
    </AlgoBookShell>
  );
};

export default SortPage;
