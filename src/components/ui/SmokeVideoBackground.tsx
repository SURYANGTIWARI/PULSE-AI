import React, { useRef, useEffect, useState } from 'react';

interface SmokeVideoBackgroundProps {
  opacity?: number;
  visible?: boolean;
  paused?: boolean;
  onSmokeFullChange?: (isFull: boolean) => void;
}

export const SmokeVideoBackground: React.FC<SmokeVideoBackgroundProps> = ({
  opacity = 1.0,
  visible = true,
  paused = false,
  onSmokeFullChange,
}) => {
  const videoARef = useRef<HTMLVideoElement>(null);
  const videoBRef = useRef<HTMLVideoElement>(null);

  const [isSmokeFull, setIsSmokeFull] = useState(false);

  // Crossfade state machine in refs for jitter-free 60/120fps playback
  const activeSlotRef = useRef<'A' | 'B'>('A');
  const crossfadeStateRef = useRef<'IDLE' | 'FADING_A_TO_B' | 'FADING_B_TO_A'>('IDLE');
  const crossfadeStartRef = useRef<number>(0);
  const isSmokeFullRef = useRef<boolean>(false);
  const pausedRef = useRef<boolean>(paused);
  const rafIdRef = useRef<number | null>(null);

  const loopRef = useRef<((now: number) => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    const vA = videoARef.current;
    const vB = videoBRef.current;
    if (!vA || !vB) return;
    if (paused) {
      vA.pause();
      vB.pause();
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    } else {
      const activeVideo = activeSlotRef.current === 'A' ? vA : vB;
      activeVideo.play().catch(() => {});
      if (rafIdRef.current === null && loopRef.current) {
        rafIdRef.current = requestAnimationFrame(loopRef.current);
      }
    }
  }, [paused]);

  useEffect(() => {
    const vA = videoARef.current;
    const vB = videoBRef.current;
    if (!vA || !vB) return;

    // Reset initial states
    vA.style.opacity = '1';
    vB.style.opacity = '0';
    activeSlotRef.current = 'A';
    crossfadeStateRef.current = 'IDLE';

    // Start Video A from 0s
    vA.currentTime = 0;
    vA.play().catch(() => {});

    const CROSSFADE_SEC = 2.0; // 2.0s smooth overlapping crossfade
    const LOOP_START = 4.0; // Deep dark swirling smoke tendrils active from 3.5s onwards

    const loop = (now: number) => {
      if (pausedRef.current || !vA || !vB) {
        rafIdRef.current = null;
        return;
      }

      const duration = vA.duration || vB.duration;
      if (!duration || isNaN(duration) || duration <= 6.0) {
        loopRef.current = loop;
    if (!pausedRef.current) {
      rafIdRef.current = requestAnimationFrame(loop);
    }
        return;
      }

      const handoffThreshold = duration - CROSSFADE_SEC - 0.5; // e.g. 15.04 - 2.5 = 12.54s

      // 1. Initial smoke saturation: once dark smoke fills the screen (~3.2s)
      if (!isSmokeFullRef.current && vA.currentTime >= 3.2) {
        isSmokeFullRef.current = true;
        setIsSmokeFull(true);
        if (onSmokeFullChange) onSmokeFullChange(true);
      }

      // 2. Continuous Dual-Video Crossfade State Machine
      const state = crossfadeStateRef.current;

      if (state === 'IDLE') {
        if (activeSlotRef.current === 'A') {
          if (vA.currentTime >= handoffThreshold) {
            // Trigger crossfade A -> B
            crossfadeStateRef.current = 'FADING_A_TO_B';
            crossfadeStartRef.current = now;
            vB.currentTime = LOOP_START;
            vB.play().catch(() => {});
          }
        } else {
          // Active slot is B
          if (vB.currentTime >= handoffThreshold) {
            // Trigger crossfade B -> A
            crossfadeStateRef.current = 'FADING_B_TO_A';
            crossfadeStartRef.current = now;
            vA.currentTime = LOOP_START;
            vA.play().catch(() => {});
          }
        }
      } else if (state === 'FADING_A_TO_B') {
        const elapsed = (now - crossfadeStartRef.current) / 1000;
        const progress = Math.min(1.0, elapsed / CROSSFADE_SEC);
        // Smooth ease-in-out cosine curve
        const ease = 0.5 - 0.5 * Math.cos(Math.PI * progress);

        const opA = 1.0 - ease;
        const opB = ease;
        vA.style.opacity = opA.toFixed(4);
        vB.style.opacity = opB.toFixed(4);

        if (progress >= 1.0) {
          // Hand-off complete: B is now fully active, A is paused & pre-buffered
          vA.style.opacity = '0';
          vB.style.opacity = '1';
          vA.pause();
          vA.currentTime = LOOP_START; // Pre-buffer for return
          activeSlotRef.current = 'B';
          crossfadeStateRef.current = 'IDLE';
        }
      } else if (state === 'FADING_B_TO_A') {
        const elapsed = (now - crossfadeStartRef.current) / 1000;
        const progress = Math.min(1.0, elapsed / CROSSFADE_SEC);
        const ease = 0.5 - 0.5 * Math.cos(Math.PI * progress);

        const opB = 1.0 - ease;
        const opA = ease;
        vA.style.opacity = opA.toFixed(4);
        vB.style.opacity = opB.toFixed(4);

        if (progress >= 1.0) {
          // Hand-off complete: A is now fully active, B is paused & pre-buffered
          vB.style.opacity = '0';
          vA.style.opacity = '1';
          vB.pause();
          vB.currentTime = LOOP_START; // Pre-buffer for return
          activeSlotRef.current = 'A';
          crossfadeStateRef.current = 'IDLE';
        }
      }

      loopRef.current = loop;
    if (!pausedRef.current) {
      rafIdRef.current = requestAnimationFrame(loop);
    }
    };

    loopRef.current = loop;
    if (!pausedRef.current) {
      rafIdRef.current = requestAnimationFrame(loop);
    }

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      vA.pause();
      vB.pause();
    };
  }, [onSmokeFullChange]);

  if (!visible && opacity <= 0.01) return null;

  return (
    <div
      className="absolute inset-0 pointer-events-none select-none overflow-hidden"
      style={{
        opacity,
        visibility: opacity <= 0.01 ? 'hidden' : 'visible',
      }}
    >
      {/* Container with overflow-hidden to crop bottom-right watermark */}
      <div className="absolute inset-0 w-full h-full overflow-hidden">
        {/* Video A (Initial entrance sweep + continuous loop partner) */}
        <video
          ref={videoARef}
          src="/videos/smoke-reveal.mp4"
          autoPlay
          muted
          playsInline
          preload="auto"
          className="absolute inset-0 w-full h-full object-cover scale-[1.08] origin-top-left pointer-events-none"
          style={{
            mixBlendMode: isSmokeFull ? 'normal' : 'multiply',
            filter: isSmokeFull ? 'brightness(0.96) contrast(1.15)' : 'contrast(1.25)',
          }}
        />

        {/* Video B (Seamless overlapping staggered crossfade partner) */}
        <video
          ref={videoBRef}
          src="/videos/smoke-reveal.mp4"
          muted
          playsInline
          preload="auto"
          className="absolute inset-0 w-full h-full object-cover scale-[1.08] origin-top-left pointer-events-none"
          style={{
            mixBlendMode: isSmokeFull ? 'normal' : 'multiply',
            filter: isSmokeFull ? 'brightness(0.96) contrast(1.15)' : 'contrast(1.25)',
          }}
        />
      </div>
    </div>
  );
};
