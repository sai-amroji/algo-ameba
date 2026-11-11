import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from '@/gsapSetup';

const MIN_SPEED = 0.25;
const MAX_SPEED = 3;

/**
 * How far before a step's end the playhead is parked when that step is
 * selected.
 *
 * GSAP renders a tween that starts at a label at ratio 0, so landing exactly
 * on the next label would erase the state the selected step produced. A
 * hair's breadth earlier keeps the finished step on screen.
 */
const STEP_EPSILON = 1e-4;

/**
 * One seekable step of an animation.
 *
 * `apply` re-applies the step's visual state. It exists because GSAP's
 * `seek()` suppresses callbacks by default — stepping to a label would
 * otherwise move the playhead but leave the canvas showing the previous
 * step's state.
 *
 * A step's label marks the point where the step *begins*. GSAP renders the
 * tween that starts at a label at ratio 0, so seeking straight to a label
 * shows the step *about to happen*, not the one that just finished. The
 * transport therefore seeks to the start of the *next* step, which is the
 * moment the current one has completed.
 */
export type PlaybackStep = {
  label: string;
  apply?: () => void;
};

/**
 * Shared playback controls for every visualizer: play, pause, step
 * forward/back, and speed — matching the interface ControllerFooter expects.
 *
 * Pages own the timeline content; this hook owns the transport.
 *
 * `onComplete` fires when the timeline reaches its end, so pages can clear
 * their phase label or announce the final state.
 */
export const usePlaybackControls = (
  initialSpeed = 0.75,
  onComplete?: () => void
) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);

  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const stepsRef = useRef<PlaybackStep[]>([]);
  const isPlayingRef = useRef(false);
  // Held in a ref so the timeline is never rebuilt just because the page
  // passed a new callback identity.
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Create the master timeline once and tear it down on unmount.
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

  // Keep the timeline pace in sync with the speed slider.
  useEffect(() => {
    timelineRef.current?.timeScale(speed);
  }, [speed]);

  const setPlaying = useCallback((next: boolean) => {
    isPlayingRef.current = next;
    setIsPlaying(next);
  }, []);

  /**
   * The moment step `index` has finished.
   *
   * A step runs from its own label up to the next one, so it is complete
   * once the playhead reaches the following label. The last step ends with
   * the timeline itself.
   */
  const stepEndTime = useCallback(
    (tl: gsap.core.Timeline, steps: PlaybackStep[], index: number) => {
      if (index + 1 < steps.length) return tl.labels[steps[index + 1].label];
      return tl.duration();
    },
    []
  );

  /**
   * The index of the step the playhead is currently on.
   *
   * A step's label marks where it starts and the playhead stays between that
   * label and the next one for the step's duration. Comparing the playhead
   * time against the label times therefore answers "which step am I on"
   * directly — and unlike a label *name* it stays correct when the playhead
   * sits between two labels.
   */
  const currentStepIndex = useCallback(() => {
    const tl = timelineRef.current;
    const steps = stepsRef.current;
    if (!tl || steps.length === 0) return -1;

    const time = tl.time();
    let index = -1;
    for (let i = 0; i < steps.length; i++) {
      const labelTime = tl.labels[steps[i].label];
      if (labelTime !== undefined && time >= labelTime) index = i;
    }
    return index;
  }, []);

  /**
   * Play the recorded timeline. If the playhead is already at the last step,
   * rewind to the first one and play from there — otherwise pressing play on a
   * finished run would only idle through the final step's hold.
   *
   * The first step's `apply` is deliberately not called here: seeking to a
   * label suppresses its callback, but the callback fires as soon as the
   * playhead moves off that position, so the timeline applies it for us.
   */
  const play = useCallback(() => {
    const tl = timelineRef.current;
    const steps = stepsRef.current;
    if (!tl || steps.length === 0) return;
    if (currentStepIndex() >= steps.length - 1) {
      tl.seek(steps[0].label, true);
    }
    tl.play();
    setPlaying(true);
  }, [currentStepIndex, setPlaying]);

  const pause = useCallback(() => {
    const tl = timelineRef.current;
    if (!tl) return;
    tl.pause();
    setPlaying(false);
  }, [setPlaying]);

  /**
   * Move the playhead to a step with callbacks suppressed, then apply that
   * step's state by hand. Suppressing the callbacks avoids replaying every
   * intermediate step's animation on the way to the target.
   *
   * The seek lands just *before* the end of the step. Seeking exactly to the
   * next label would start that label's tween at ratio 0, wiping out the
   * state the step just produced; stopping a hair earlier keeps the finished
   * step on screen and leaves the next one untouched.
   */
  const gotoStep = useCallback(
    (index: number) => {
      const tl = timelineRef.current;
      const steps = stepsRef.current;
      if (!tl || index < 0 || index >= steps.length) return;

      const endTime = stepEndTime(tl, steps, index);
      if (endTime === undefined) return;

      // The last step has no following step to protect, so it can sit
      // exactly on the end of the timeline.
      const isLast = index === steps.length - 1;
      tl.seek(isLast ? endTime : Math.max(0, endTime - STEP_EPSILON), true);

      steps[index].apply?.();
    },
    [stepEndTime]
  );

  const next = useCallback(() => {
    if (isPlayingRef.current) return;
    const index = currentStepIndex();
    if (index < 0) return;
    gotoStep(Math.min(index + 1, stepsRef.current.length - 1));
  }, [currentStepIndex, gotoStep]);

  const prev = useCallback(() => {
    if (isPlayingRef.current) return;
    const index = currentStepIndex();
    if (index < 0) return;
    gotoStep(Math.max(index - 1, 0));
  }, [currentStepIndex, gotoStep]);

  /** Register the seekable steps of the current animation. */
  const registerSteps = useCallback((steps: PlaybackStep[]) => {
    stepsRef.current = steps;
  }, []);

  /** Clear the timeline and every piece of playback state. */
  const reset = useCallback(() => {
    timelineRef.current?.clear().pause(0);
    stepsRef.current = [];
    setPlaying(false);
  }, [setPlaying]);

  const clampSpeed = useCallback(
    (value: number) => Math.min(MAX_SPEED, Math.max(MIN_SPEED, value)),
    []
  );

  const setPlaybackSpeed = useCallback(
    (value: number) => setSpeed(clampSpeed(value)),
    [clampSpeed]
  );

  const increaseSpeed = useCallback(
    () => setSpeed((prev) => clampSpeed(prev + 0.25)),
    [clampSpeed]
  );

  const decreaseSpeed = useCallback(
    () => setSpeed((prev) => clampSpeed(prev - 0.25)),
    [clampSpeed]
  );

  return {
    isPlaying,
    setIsPlaying: setPlaying,
    speed,
    setPlaybackSpeed,
    increaseSpeed,
    decreaseSpeed,
    clampSpeed,
    timelineRef,
    stepsRef,
    registerSteps,
    reset,
    play,
    pause,
    next,
    prev,
  };
};

export default usePlaybackControls;
