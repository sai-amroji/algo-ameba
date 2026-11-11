import {
  FastForwardIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RewindIcon,
} from 'lucide-react';
import { Slider } from '@/components/ui/slider.tsx';

type ControllerFooterProps = {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  isPlaying: boolean;
  speed?: number;
  onSpeedChange?: (value: number) => void;
  onSpeedIncrease?: () => void;
  onSpeedDecrease?: () => void;
};

const ControllerFooter = ({
  onPlay,
  onPause,
  onNext,
  onPrev,
  isPlaying,
  speed = 1,
  onSpeedChange,
  onSpeedIncrease,
  onSpeedDecrease,
}: ControllerFooterProps) => {
  const handlePlayPause = () => {
    if (isPlaying) {
      onPause();
    } else {
      onPlay();
    }
  };

  return (
    <div className="flex w-full items-center justify-between gap-4 px-4 py-3 sm:px-6">
      {/* Speed Controls */}
      <div className="flex items-center gap-2.5">
        <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
          Speed
        </span>
        <button
          onClick={onSpeedDecrease}
          disabled={!onSpeedDecrease}
          className="controller-btn"
          aria-label="Decrease speed"
        >
          <MinusIcon className="size-3.5" strokeWidth={1.5} />
        </button>

        <Slider
          value={[Math.round(speed * 100)]}
          onValueChange={(values) => {
            const next = (values[0] ?? 100) / 100;
            onSpeedChange?.(next);
          }}
          min={25}
          max={300}
          step={5}
          className="w-20 sm:w-32 md:w-44 controller-slider"
        />

        <button
          onClick={onSpeedIncrease}
          disabled={!onSpeedIncrease}
          className="controller-btn"
          aria-label="Increase speed"
        >
          <PlusIcon className="size-3.5" strokeWidth={1.5} />
        </button>

        <span className="min-w-[3rem] text-right font-mono text-[11px] tabular-nums text-muted-foreground">
          {speed.toFixed(2)}x
        </span>
      </div>

      {/* Playback Controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onPrev}
          className="controller-btn"
          aria-label="Previous step"
          title="Previous step"
        >
          <RewindIcon className="size-3.5" strokeWidth={1.5} />
        </button>

        <button
          onClick={handlePlayPause}
          className="controller-play-btn"
          aria-label={isPlaying ? 'Pause' : 'Play'}
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <PauseIcon className="size-4" strokeWidth={1.5} />
          ) : (
            <PlayIcon className="ml-0.5 size-4" strokeWidth={1.5} />
          )}
        </button>

        <button
          onClick={onNext}
          className="controller-btn"
          aria-label="Next step"
          title="Next step"
        >
          <FastForwardIcon className="size-3.5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
};

export default ControllerFooter;
