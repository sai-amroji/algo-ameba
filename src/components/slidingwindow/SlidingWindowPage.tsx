import { useState } from 'react';
import LibraryBackButton from '@/components/LibraryBackButton';
import ControllerFooter from '@/components/ControllerFooter';

const SlidingWindowPage = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.75);

  return (
    <div className="flex flex-col h-screen bg-background shell">
      <div className="sticky w-full backdrop-blur z-10 border-b border-border/40">
        <div className="flex flex-wrap items-center gap-2 px-4 py-2">
          <LibraryBackButton />
          <h1 className="text-sm font-semibold tracking-wide px-2">Sliding Window</h1>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="rounded-xl border border-dashed border-border p-8 max-w-md">
          <h2 className="text-lg font-medium text-foreground mb-2">Sliding Window Visualizer</h2>
          <p className="text-sm text-muted-foreground">
            Visualizer stub ready for fixed window, variable window, and sliding window maximum.
          </p>
        </div>
      </div>

      <footer className="footer flex flex-col gap-0 w-full">
        <ControllerFooter
          isPlaying={isPlaying}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onNext={() => {}}
          onPrev={() => {}}
          speed={speed}
          onSpeedChange={(v) => setSpeed(v)}
          onSpeedIncrease={() => setSpeed((s) => Math.min(3, s + 0.25))}
          onSpeedDecrease={() => setSpeed((s) => Math.max(0.25, s - 0.25))}
        />
      </footer>
    </div>
  );
};

export default SlidingWindowPage;
