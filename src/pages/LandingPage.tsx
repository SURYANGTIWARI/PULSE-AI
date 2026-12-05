import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MarketSentienceCanvas } from '../components/three/MarketSentienceCanvas';
import { SmokeVideoBackground } from '../components/ui/SmokeVideoBackground';
import { GoldCubesOverlay } from '../components/ui/GoldCubesOverlay';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import {
  ArrowRight,
  Sparkles,
  BellRing,
  Terminal,
  Award,
  BarChart2,
  X,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

type LandingSection = 1 | 2 | 3;

const SILKY_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const TRANSITION_MS = 750;
const WHEEL_LOCK_MS = 650;
const WHEEL_THRESHOLD = 35;

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [activePage, setActivePage] = useState<LandingSection>(1);
  const [isPreTransition, setIsPreTransition] = useState<boolean>(true);
  const [isArenaHidden, setIsArenaHidden] = useState<boolean>(true);
  const [isVideoPaused, setIsVideoPaused] = useState<boolean>(false);
  const [isSmokeFull, setIsSmokeFull] = useState<boolean>(false);
  const [showDemoPreview, setShowDemoPreview] = useState<boolean>(false);
  const [demoSelectedCandle, setDemoSelectedCandle] = useState<number | null>(4);

  // Ref-driven timeline for Three.js useFrame (0 React re-renders during Bull & Bear sprint!)
  const transitionTimeRef = useRef<number | undefined>(0.0);
  const activePageRef = useRef<LandingSection>(1);
  const isAnimatingRef = useRef<boolean>(false);
  const lastWheelTriggerRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const arenaHideTimerRef = useRef<number | null>(null);
  const transitionDoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    activePageRef.current = activePage;
  }, [activePage]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (wheelResetTimerRef.current !== null) window.clearTimeout(wheelResetTimerRef.current);
      if (pauseTimerRef.current !== null) window.clearTimeout(pauseTimerRef.current);
      if (arenaHideTimerRef.current !== null) window.clearTimeout(arenaHideTimerRef.current);
      if (transitionDoneTimerRef.current !== null) window.clearTimeout(transitionDoneTimerRef.current);
    };
  }, []);

  const goToPage = useCallback((target: LandingSection) => {
    const current = activePageRef.current;
    if (target === current || isAnimatingRef.current) return;

    isAnimatingRef.current = true;
    lastWheelTriggerRef.current = performance.now();
    wheelAccumRef.current = 0;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (arenaHideTimerRef.current !== null) {
      window.clearTimeout(arenaHideTimerRef.current);
      arenaHideTimerRef.current = null;
    }
    if (transitionDoneTimerRef.current !== null) {
      window.clearTimeout(transitionDoneTimerRef.current);
      transitionDoneTimerRef.current = null;
    }

    if (current === 1 && target === 2) {
      // Page 1 -> Page 2: Reveal z-10 3D arena immediately while opaque z-20 Page 1 curtain lifts cleanly out
      setIsArenaHidden(false);
      setIsPreTransition(false);
      setActivePage(2);
      activePageRef.current = 2;

      // Pause Page 1 ink-splash video & gold cubes once curtain has lifted off-screen
      pauseTimerRef.current = window.setTimeout(() => {
        setIsVideoPaused(true);
      }, TRANSITION_MS);

      const start = performance.now();
      const duration = 1.65;

      const tick = (now: number) => {
        const elapsed = (now - start) / 1000;
        transitionTimeRef.current = elapsed;
        if (elapsed < duration) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          transitionTimeRef.current = undefined;
          isAnimatingRef.current = false;
        }
      };
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    if (current === 2 && target === 1) {
      // Page 2 -> Page 1: Resume ink-splash video & slide opaque bg-black curtain cleanly back down at z-20
      setIsVideoPaused(false);
      setActivePage(1);
      activePageRef.current = 1;

      // Hide Page 2's 3D arena cleanly once opaque Page 1 curtain finishes sliding down (750ms)
      arenaHideTimerRef.current = window.setTimeout(() => {
        setIsArenaHidden(true);
        setIsPreTransition(true);
        transitionTimeRef.current = 0.0;
        isAnimatingRef.current = false;
      }, TRANSITION_MS);
      return;
    }

    // Page 2 <-> Page 3: Pure GPU-accelerated 750ms slide + opacity cross-fade over shared 3D arena
    setIsArenaHidden(false);
    setIsVideoPaused(true);
    setActivePage(target);
    activePageRef.current = target;
    transitionDoneTimerRef.current = window.setTimeout(() => {
      isAnimatingRef.current = false;
    }, TRANSITION_MS);
  }, []);

  // Normalized macOS trackpad wheel + touch + keyboard listener
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (showDemoPreview) return;
      const now = performance.now();

      // Strict 650ms transition lock against macOS trackpad inertia tails
      if (isAnimatingRef.current || now - lastWheelTriggerRef.current < WHEEL_LOCK_MS) {
        wheelAccumRef.current = 0;
        return;
      }

      wheelAccumRef.current += e.deltaY;
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
      }, 150);

      const triggeredByInstant = Math.abs(e.deltaY) >= WHEEL_THRESHOLD;
      const triggeredByAccum = Math.abs(wheelAccumRef.current) >= WHEEL_THRESHOLD;

      if (!triggeredByInstant && !triggeredByAccum) return;

      const delta = triggeredByInstant ? e.deltaY : wheelAccumRef.current;
      const cur = activePageRef.current;

      if (delta > 0) {
        if (cur === 1) goToPage(2);
        else if (cur === 2) goToPage(3);
      } else if (delta < 0) {
        if (cur === 3) goToPage(2);
        else if (cur === 2) goToPage(1);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (showDemoPreview) {
        if (e.code === 'Escape') setShowDemoPreview(false);
        return;
      }
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (e.code === 'Enter' && targetTag === 'BUTTON') return;

      const cur = activePageRef.current;
      if (['ArrowDown', 'PageDown', 'Space', 'Enter'].includes(e.code)) {
        if (e.code === 'Space') e.preventDefault();
        if (cur === 1) goToPage(2);
        else if (cur === 2) goToPage(3);
      } else if (['ArrowUp', 'PageUp'].includes(e.code)) {
        if (cur === 3) goToPage(2);
        else if (cur === 2) goToPage(1);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0].clientY;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (showDemoPreview || touchStartYRef.current === null || isAnimatingRef.current) return;
      const diff = touchStartYRef.current - e.touches[0].clientY;
      const cur = activePageRef.current;
      if (diff > WHEEL_THRESHOLD) {
        touchStartYRef.current = null;
        if (cur === 1) goToPage(2);
        else if (cur === 2) goToPage(3);
      } else if (diff < -WHEEL_THRESHOLD) {
        touchStartYRef.current = null;
        if (cur === 3) goToPage(2);
        else if (cur === 2) goToPage(1);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [goToPage, showDemoPreview]);

  const demoCandles = [
    { time: '14:15', open: 24310, high: 24335, low: 24305, close: 24328, type: 'past', outcome: 'Verified Up +0.38%' },
    { time: '14:20', open: 24328, high: 24342, low: 24322, close: 24338, type: 'past', outcome: 'Verified Up +0.22%' },
    { time: '14:25', open: 24338, high: 24345, low: 24325, close: 24330, type: 'past', outcome: 'Sideways Neutral' },
    { time: '14:30', open: 24330, high: 24355, low: 24328, close: 24350, type: 'past', outcome: 'Verified Up +0.44%' },
    { time: '14:35 (Live)', open: 24350, high: 24372, low: 24348, close: 24368, type: 'live' },
  ];

  const isPage1 = activePage === 1;
  const isPage2 = activePage === 2;
  const isPage3 = activePage === 3;

  const gpuLayerStyle: React.CSSProperties = {
    willChange: 'transform, opacity',
    backfaceVisibility: 'hidden',
  };

  const pageContainStyle: React.CSSProperties = {
    contain: 'layout paint',
    backfaceVisibility: 'hidden',
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none bg-black">
      {/* LAYER 1 (z-10): Single Shared 3D Market Sentience Canvas (Page 2 & Page 3; paused completely on Page 1) */}
      <div
        aria-hidden={isArenaHidden}
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          ...pageContainStyle,
          transform: 'translate3d(0, 0, 0)',
          willChange: 'transform, opacity',
          opacity: isArenaHidden ? 0 : 1,
          visibility: isArenaHidden ? 'hidden' : 'visible',
          transition: 'opacity 250ms ease',
        }}
      >
        <MarketSentienceCanvas
          sentienceMode="NEUTRAL_EQUILIBRIUM"
          sentiment="NEUTRAL"
          probUp={0.5}
          probDown={0.5}
          interactiveControls={false}
          transitionTimeRef={transitionTimeRef}
          isPreTransition={isPreTransition}
          paused={isPage1}
        />
      </div>

      {/* ========================================================================
          PAGE 1 (z-20) — OPAQUE BLACK CURTAIN + INK-SPLASH VIDEO & GOLD CUBES (100vh)
          Higher z-index than shared 3D arena (z-10) & Page 2 overlay (z-[15]),
          so scrolling 2 -> 1 slides an opaque bg-black curtain cleanly back down
          with zero 3D arena bleed-through.
         ======================================================================== */}
      <section
        aria-label="Hero Intro"
        className="absolute inset-0 h-screen w-full z-20 bg-black flex flex-col justify-between items-center overflow-hidden py-10"
        style={{
          backfaceVisibility: 'hidden',
          willChange: 'transform',
          transform: isPage1 ? 'translate3d(0, 0, 0)' : 'translate3d(0, -100%, 0)',
          opacity: 1,
          pointerEvents: isPage1 ? 'auto' : 'none',
          visibility: isPage1 ? 'visible' : 'hidden',
          transition: `transform ${TRANSITION_MS}ms ${SILKY_EASING}, visibility 0ms linear ${isPage1 ? '0ms' : `${TRANSITION_MS}ms`}`,
        }}
      >
        {/* Opaque initial ink-bloom paper underlay (only while initial splash fills < 3.2s; exposes solid bg-black once full) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[#F7F5F0]"
          style={{
            opacity: isSmokeFull ? 0 : 1,
            visibility: isSmokeFull ? 'hidden' : 'visible',
            transition: `opacity 750ms ${SILKY_EASING}, visibility 0ms linear ${isSmokeFull ? '750ms' : '0ms'}`,
          }}
        />

        {/* Living Ink-Smoke Dual Video inside opaque Page 1 curtain (Paused off-screen on Pages 2 & 3) */}
        <SmokeVideoBackground
          opacity={1.0}
          visible={true}
          paused={isVideoPaused}
          onSmokeFullChange={setIsSmokeFull}
        />

        {/* Floating Revolving 3D Metallic Gold Cubes inside Page 1 curtain */}
        <GoldCubesOverlay paused={isVideoPaused} count={80} />

        {/* Direct sibling hero text (no z-index/transform/contain isolation so mix-blend-difference blends directly with video pixels) */}
        <div className="relative my-auto text-center space-y-4 px-6 max-w-4xl">
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tight uppercase font-sans leading-none flex items-center justify-center">
            <span
              className="inline-block text-white"
              style={{
                mixBlendMode: 'difference',
                WebkitMaskImage:
                  'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 45%, rgba(0,0,0,0.28) 100%)',
                maskImage:
                  'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 45%, rgba(0,0,0,0.28) 100%)',
              }}
            >
              PULSE
            </span>
            <span
              className="inline-block ml-3 sm:ml-5"
              style={{
                mixBlendMode: 'normal',
                background:
                  'linear-gradient(180deg, #E8BD68 0%, #C8922A 55%, rgba(200, 146, 42, 0.35) 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              AI
            </span>
          </h1>

          <p
            className="text-xs sm:text-sm md:text-base font-mono tracking-[0.22em] uppercase max-w-xl mx-auto leading-relaxed text-white"
            style={{
              mixBlendMode: 'difference',
              WebkitMaskImage:
                'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 60%, rgba(0,0,0,0.45) 100%)',
              maskImage:
                'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 60%, rgba(0,0,0,0.45) 100%)',
            }}
          >
            SEE THE MARKET. UNDERSTAND THE SIGNAL. PREDICT THE MOVE.
          </p>
        </div>

        <div
          onClick={() => goToPage(2)}
          className="relative flex flex-col items-center gap-2 cursor-pointer group pb-2"
          style={{
            pointerEvents: isPage1 ? 'auto' : 'none',
          }}
        >
          <span
            className="text-[11px] font-mono tracking-[0.25em] font-semibold transition-transform group-hover:translate-y-0.5 text-white"
            style={{ mixBlendMode: 'difference' }}
          >
            SCROLL FOR MORE
          </span>
          <ChevronDown className="w-4 h-4 text-gold animate-bounce" />
        </div>
      </section>

      {/* ========================================================================
          PAGE 2 (z-[15]) — CLEAN 3D BULL VS. BEAR ARENA OVERLAY (100vh)
         ======================================================================== */}
      <section
        aria-label="Bull vs Bear Arena"
        className="absolute inset-0 h-screen flex flex-col justify-between items-center px-6 pt-12 sm:pt-16 md:pt-20 pb-8 z-[15]"
        style={{
          ...pageContainStyle,
          ...gpuLayerStyle,
          transform: isPage2
            ? 'translate3d(0, 0, 0) scale(1)'
            : isPage1
            ? 'translate3d(0, 48px, 0) scale(0.94)'
            : 'translate3d(0, -64px, 0) scale(0.97)',
          opacity: isPage2 ? 1 : 0,
          pointerEvents: isPage2 ? 'auto' : 'none',
          visibility: isPage2 ? 'visible' : 'hidden',
          transition: `transform ${TRANSITION_MS}ms ${SILKY_EASING}, opacity ${TRANSITION_MS}ms ${SILKY_EASING}, visibility 0ms linear ${isPage2 ? '0ms' : `${TRANSITION_MS}ms`}`,
        }}
      >
        {/* Upper-Center Focal Headline cleanly above Bull & Bear horns */}
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <div
            onClick={() => navigate('/terminal')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') navigate('/terminal');
            }}
            title="Launch Live Forecast Terminal"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/75 hover:bg-black/90 border border-gold/30 hover:border-gold/70 text-gold-light text-xs font-mono cursor-pointer transition-colors shadow-lg shadow-black/75"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-gold animate-ping" />
            <span>INDIAN MARKETS • NIFTY 50 &amp; BANK NIFTY POSITION EXIT GUARD</span>
          </div>

          <h1
            onClick={() => navigate('/terminal')}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-silver-bright uppercase leading-[1.15] font-sans cursor-pointer hover:opacity-95 transition-opacity"
          >
            <span style={{ textShadow: '0 4px 24px rgba(0, 0, 0, 0.96), 0 1px 10px rgba(0, 0, 0, 0.9)' }}>
              PULSE AI — SEE THE MARKET.
            </span>{' '}
            <br />
            <span className="gold-gradient-text">UNDERSTAND THE SIGNAL.</span> <br />
            <span style={{ textShadow: '0 4px 24px rgba(0, 0, 0, 0.96), 0 1px 10px rgba(0, 0, 0, 0.9)' }}>
              PREDICT THE MOVE.
            </span>
          </h1>
        </div>

        {/* Bottom Scroll Prompt -> Page 3 */}
        <div
          onClick={() => goToPage(3)}
          className="flex flex-col items-center gap-1.5 cursor-pointer group pb-1"
        >
          <span
            className="text-[11px] font-mono tracking-[0.25em] font-semibold text-silver-bright/85 group-hover:text-gold transition-colors"
            style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.9)' }}
          >
            SCROLL FOR MORE
          </span>
          <ChevronDown className="w-4 h-4 text-gold animate-bounce" />
        </div>
      </section>

      {/* ========================================================================
          PAGE 3 (z-30) — INTERACTIVE TERMINAL GATEWAY & FEATURE SHOWCASE (100vh over Shared 3D Arena)
         ======================================================================== */}
      <section
        aria-label="Terminal Gateway and Feature Showcase"
        className="absolute inset-0 h-screen w-full z-30 flex flex-col justify-between overflow-y-auto md:overflow-hidden bg-black/50"
        style={{
          ...pageContainStyle,
          ...gpuLayerStyle,
          transform: isPage3 ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          opacity: isPage3 ? 1 : 0,
          pointerEvents: isPage3 ? 'auto' : 'none',
          visibility: isPage3 ? 'visible' : 'hidden',
          transition: `transform ${TRANSITION_MS}ms ${SILKY_EASING}, opacity ${TRANSITION_MS}ms ${SILKY_EASING}, visibility 0ms linear ${isPage3 ? '0ms' : `${TRANSITION_MS}ms`}`,
          backgroundImage:
            'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(10, 10, 10, 0.35) 0%, rgba(10, 10, 10, 0.45) 55%, rgba(8, 8, 8, 0.72) 100%)',
        }}
      >
        {/* Top Header Bar (Visible ONLY on Page 3) */}
        <header className="relative w-full px-6 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 z-20 border-b border-gold/15 bg-black/65">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center font-extrabold text-obsidian text-base shadow-gold-glow">
              P
            </div>
            <div>
              <span className="font-extrabold text-base tracking-wider flex items-center">
                <span className="text-silver-bright">PULSE</span>
                <span
                  className="ml-1.5"
                  style={{
                    background:
                      'linear-gradient(180deg, #E8BD68 0%, #C8922A 60%, rgba(200, 146, 42, 0.45) 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  AI
                </span>
              </span>
              <span className="text-[10px] font-mono block -mt-1 tracking-tight text-silver-muted">
                POSITION EXIT-GUARD TERMINAL
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <DataStatusTag status="CALIBRATION_PREVIEW" note="Exit-Guard Phase 1" />
            <button
              type="button"
              onClick={() => navigate('/terminal')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gold hover:bg-gold-light text-obsidian font-mono font-bold text-xs uppercase tracking-wider transition-all shadow-gold-glow hover:scale-105"
            >
              <Terminal className="w-4 h-4" />
              <span>Launch Terminal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Centered Showcase Content */}
        <div
          className="relative z-20 max-w-4xl mx-auto px-6 text-center space-y-6 my-auto py-6"
          style={{
            ...gpuLayerStyle,
            transform: isPage3 ? 'translate3d(0, 0, 0)' : 'translate3d(0, 24px, 0)',
            opacity: isPage3 ? 1 : 0,
            transition: `transform ${TRANSITION_MS}ms ${SILKY_EASING}, opacity ${TRANSITION_MS}ms ${SILKY_EASING}`,
          }}
        >
          <button
            type="button"
            onClick={() => goToPage(2)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-charcoal/80 border border-charcoal-border hover:border-gold/50 text-[10px] font-mono uppercase tracking-widest text-silver-muted hover:text-gold transition-colors"
          >
            <ChevronUp className="w-3.5 h-3.5 text-gold" />
            <span>Back to 3D Arena</span>
          </button>

          <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-silver-bright uppercase leading-tight font-sans">
            <span style={{ textShadow: '0 4px 20px rgba(0, 0, 0, 0.96)' }}>
              INSTITUTIONAL MARKET INTELLIGENCE &amp;{' '}
            </span>
            <span className="gold-gradient-text">SMART EXIT GUARD</span>
          </h2>

          <p
            className="text-sm md:text-base text-silver-bright/90 max-w-2xl mx-auto font-sans leading-relaxed"
            style={{ textShadow: '0 2px 14px rgba(0, 0, 0, 0.96)' }}
          >
            Tap any candle on our continuous 1m/5m chart to project the AI Trajectory Forecast Cone, or log your active trade for real-time Momentum Exhaustion &amp; Exit Window alerts.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/terminal')}
              className="px-6 py-3.5 rounded-xl bg-gold hover:bg-gold-light text-obsidian font-mono font-bold text-sm uppercase tracking-wider transition-all shadow-gold-glow hover:scale-105 flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Open Live Forecast Terminal</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowDemoPreview(true)}
              className="px-5 py-3.5 rounded-xl bg-charcoal/85 hover:bg-charcoal border border-gold/40 text-gold-light font-mono text-xs uppercase tracking-wider transition-all flex items-center gap-2 hover:scale-105"
            >
              <BarChart2 className="w-4 h-4 text-gold" />
              <span>Click-to-Forecast Demo</span>
            </button>
          </div>
        </div>

        {/* Bottom 3-Column Feature Cards Grid */}
        <footer
          className="relative w-full px-6 sm:px-8 pb-6 pt-2 z-20"
          style={{
            ...gpuLayerStyle,
            transform: isPage3 ? 'translate3d(0, 0, 0)' : 'translate3d(0, 32px, 0)',
            opacity: isPage3 ? 1 : 0,
            transition: `transform ${TRANSITION_MS}ms ${SILKY_EASING}, opacity ${TRANSITION_MS}ms ${SILKY_EASING}`,
          }}
        >
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl p-4 space-y-1.5 bg-black/65 border border-gold/25 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.65)]">
              <div className="flex items-center gap-2 text-gold">
                <Sparkles className="w-4 h-4" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Tap-to-Forecast Engine
                </h3>
              </div>
              <p className="text-[11px] text-silver-muted leading-relaxed font-sans">
                Tap any past candle for historical audit replay, or the latest candle to project AI trajectory upper, median, and risk cones.
              </p>
            </div>

            <div className="rounded-xl p-4 space-y-1.5 bg-black/65 border border-gold/25 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.65)]">
              <div className="flex items-center gap-2 text-gold">
                <BellRing className="w-4 h-4" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Smart Exit Guard Gauge
                </h3>
              </div>
              <p className="text-[11px] text-silver-muted leading-relaxed font-sans">
                Log active positions with real-time reversal risk meters. Get audio/visual optimal exit alerts when momentum exhausts.
              </p>
            </div>

            <div className="rounded-xl p-4 space-y-1.5 bg-black/65 border border-gold/25 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.65)]">
              <div className="flex items-center gap-2 text-gold">
                <Award className="w-4 h-4" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Auditable Prediction Ledger
                </h3>
              </div>
              <p className="text-[11px] text-silver-muted leading-relaxed font-sans">
                Timestamped verification outcomes for each forecast. Zero fake accuracy claims — strictly walk-forward calibrated.
              </p>
            </div>
          </div>
        </footer>
      </section>

      {/* Interactive Click-to-Forecast Demo Modal */}
      {showDemoPreview && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <GlassCard variant="gold" className="w-full max-w-2xl p-6 space-y-4 font-mono pointer-events-auto shadow-2xl [backdrop-filter:none] [-webkit-backdrop-filter:none] bg-[#141414]/95">
            <div className="flex items-center justify-between border-b border-charcoal-border pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gold animate-ping" />
                <h3 className="font-bold text-sm text-silver-bright font-sans">
                  INTERACTIVE TAP-TO-FORECAST PREVIEW (NIFTY 50)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoPreview(false)}
                className="p-1.5 rounded-lg bg-charcoal hover:bg-charcoal-surface text-silver-muted hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-silver-muted">
              Tap any past candle to inspect the model&apos;s historical walk-forward audit, or tap the live candle to trigger the AI Trajectory Cone:
            </p>

            <div className="grid grid-cols-5 gap-2.5">
              {demoCandles.map((c, i) => (
                <div
                  key={i}
                  onClick={() => setDemoSelectedCandle(i)}
                  className={`p-3 rounded-xl border text-center cursor-pointer transition-all ${
                    demoSelectedCandle === i
                      ? 'bg-gold-glow border-gold text-gold-light shadow-gold-glow scale-105'
                      : 'bg-charcoal-surface border-charcoal-border hover:border-gold/30'
                  }`}
                >
                  <span className="text-[10px] text-silver-muted block">{c.time}</span>
                  <span className="text-xs font-bold text-silver-bright block mt-1">₹{c.close}</span>
                  <span className={`text-[9px] font-bold block mt-1 ${c.type === 'live' ? 'text-gold' : 'text-emerald-bull'}`}>
                    {c.type === 'live' ? 'LIVE NOW' : 'AUDIT'}
                  </span>
                </div>
              ))}
            </div>

            {demoSelectedCandle !== null && (
              <div className="p-4 rounded-xl bg-obsidian border border-charcoal-border space-y-2 text-xs">
                {demoCandles[demoSelectedCandle].type === 'live' ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-gold">
                      <span className="font-bold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        AI TRAJECTORY FORECAST CONE ACTIVE
                      </span>
                      <span className="text-[10px] bg-emerald-glow text-emerald-bull px-2 py-0.5 rounded font-bold">
                        66% BULLISH PROBABILITY
                      </span>
                    </div>
                    <p className="text-[11px] text-silver-muted">
                      Projecting Upper Resistance Target at <strong>₹24,420</strong>, Expected Median at <strong>₹24,395</strong>, Lower Risk at <strong>₹24,330</strong> over the next 20 minutes.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-emerald-bull">
                      <span className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        HISTORICAL SIMULATION AUDIT VERIFIED
                      </span>
                      <span className="text-[10px] text-silver-muted font-bold">
                        {demoCandles[demoSelectedCandle].outcome}
                      </span>
                    </div>
                    <p className="text-[11px] text-silver-muted">
                      At {demoCandles[demoSelectedCandle].time}, the ensemble issued a Bullish signal with 72% conviction based on order book absorption. Target achieved within 2 bars.
                    </p>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate('/terminal')}
              className="w-full py-2.5 rounded-xl bg-gold hover:bg-gold-light text-obsidian font-mono font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
            >
              <span>Open Full Terminal Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
