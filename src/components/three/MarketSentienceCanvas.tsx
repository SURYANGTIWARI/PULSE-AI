import React, { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { CrystallineCreature } from './CrystallineCreature';
import { CircularArenaDais } from './CircularArenaDais';
import { GoldDustParticles } from './GoldDustParticles';
import { FallbackEmblem } from './FallbackEmblem';
import { SentienceState } from '../../types';
import { useMarket } from '../../context/MarketContext';

interface MarketSentienceCanvasProps {
  sentienceMode?: SentienceState;
  sentiment?: 'NEUTRAL';
  interactiveControls?: boolean;
  currentInstrument?: string;
  onModeChange?: (mode: SentienceState) => void;
  probUp?: number;
  probDown?: number;
  transitionTime?: number;
  transitionTimeRef?: React.MutableRefObject<number | undefined>;
  isPreTransition?: boolean;
  paused?: boolean;
}

const FrameLoopController: React.FC<{ paused: boolean }> = ({ paused }) => {
  const { setFrameloop, invalidate } = useThree();

  useEffect(() => {
    setFrameloop(paused ? 'never' : 'always');
    if (!paused) {
      invalidate();
    }
  }, [paused, setFrameloop, invalidate]);

  return null;
};

// Camera controller with smooth mouse parallax
const CameraRig: React.FC<{
  sentienceMode: SentienceState;
  dominanceDelta: number;
  transitionTime?: number;
  transitionTimeRef?: React.MutableRefObject<number | undefined>;
}> = ({ sentienceMode, dominanceDelta, transitionTime, transitionTimeRef }) => {
  const mouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  useFrame((state) => {
    let targetX = mouse.current.x * 0.5;
    let targetY = 2.2 + mouse.current.y * 0.25;
    let targetZ = 6.8;

    const tt = transitionTimeRef ? transitionTimeRef.current : transitionTime;

    // Brief camera impact shudder on collision moment (t = 1.4s to 1.65s)
    if (tt !== undefined && tt >= 1.4 && tt < 1.65) {
      const dt = tt - 1.4;
      const shudderPhase = dt * 48;
      const decay = Math.exp(-dt * 12);
      targetY += Math.sin(shudderPhase) * decay * 0.16;
      targetX += Math.cos(shudderPhase * 0.7) * decay * 0.09;
    }

    if (sentienceMode === 'BULLISH_PROFIT' || dominanceDelta > 0.15) {
      targetX = -0.4 + mouse.current.x * 0.3;
      targetZ = 6.4;
    } else if (sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING' || dominanceDelta < -0.15) {
      targetX = 0.4 + mouse.current.x * 0.3;
      targetZ = 6.4;
    }

    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetX, 0.04);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetY, 0.04);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, 0.04);
    state.camera.lookAt(0, 1.0, 0);
  });

  return null;
};

// 3D Velocity-Driven Horn Friction Spark Streaks Anchored at Contact Zone [clashX, headContactY, ±0.12]
const SPARK_COUNT = 96;

interface SparkStreakParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  isLeftSource: boolean;
}

const HornCollisionSparks: React.FC<{
  clashX: number;
  headContactY: number;
  sentienceMode: SentienceState;
  dominanceDelta: number;
  shudder: number;
  active?: boolean;
  impactBoost?: boolean;
  transitionTimeRef?: React.MutableRefObject<number | undefined>;
}> = ({ clashX, headContactY, sentienceMode, dominanceDelta, shudder, active = true, impactBoost = false, transitionTimeRef }) => {
  const groupRef = useRef<THREE.Group>(null);
  const pointLightRef = useRef<THREE.PointLight>(null);
  const lineMeshRef = useRef<THREE.LineSegments>(null);

  const isBullish = sentienceMode === 'BULLISH_PROFIT' || dominanceDelta > 0.05;
  const isBearish = sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING' || dominanceDelta < -0.05;

  // Pre-allocate geometry buffers for line streaks: 2 vertices per streak, 3 floats each
  const { linePositions, lineColors, particles } = useMemo(() => {
    const pos = new Float32Array(SPARK_COUNT * 2 * 3);
    const col = new Float32Array(SPARK_COUNT * 2 * 3);
    const parts: SparkStreakParticle[] = [];

    for (let i = 0; i < SPARK_COUNT; i++) {
      parts.push({
        x: clashX,
        y: headContactY,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: Math.random() * 0.6,
        maxAge: 0.35 + Math.random() * 0.45,
        isLeftSource: i % 2 === 0,
      });
    }

    return { linePositions: pos, lineColors: col, particles: parts };
  }, []);

  // Colors
  const emeraldColor = useMemo(() => new THREE.Color(0.0, 4.2, 1.8), []);
  const crimsonColor = useMemo(() => new THREE.Color(4.8, 0.35, 0.28), []);
  const goldWhiteColor = useMemo(() => new THREE.Color(3.8, 3.2, 1.2), []);

  useFrame((state, delta) => {
    const tt = transitionTimeRef ? transitionTimeRef.current : undefined;
    const isVisible = transitionTimeRef ? (tt === undefined || tt >= 1.4) : active;
    const isBoost = transitionTimeRef ? (tt !== undefined && tt >= 1.4 && tt < 1.65) : impactBoost;

    if (groupRef.current) {
      groupRef.current.visible = isVisible;
    }
    if (pointLightRef.current) {
      pointLightRef.current.intensity = isBoost ? 9.5 : isBullish || isBearish ? 4.2 : 3.0;
      pointLightRef.current.distance = isBoost ? 5.5 : 3.2;
    }
    if (!isVisible) return;

    const dt = Math.min(delta, 0.05);
    const lineMesh = lineMeshRef.current;
    if (!lineMesh) return;

    const posAttr = lineMesh.geometry.attributes.position as THREE.BufferAttribute;
    const colAttr = lineMesh.geometry.attributes.color as THREE.BufferAttribute;
    if (!posAttr || !colAttr) return;

    const contactX = clashX + shudder;
    const contactY = headContactY;

    for (let i = 0; i < SPARK_COUNT; i++) {
      const p = particles[i];
      p.age += dt;

      // Respawn particle if expired or fallen onto ground dais
      if (p.age >= p.maxAge || p.y < 0.05) {
        p.age = 0;
        p.maxAge = 0.35 + Math.random() * 0.45;
        // Spawn directly in the front horn/head collision zone [clashX, headContactY, ±0.12]
        p.x = contactX + (Math.random() - 0.5) * 0.03;
        p.y = contactY + (Math.random() - 0.5) * 0.10;
        p.z = (Math.random() - 0.5) * 0.24; // ±0.12 in depth across width of colliding horns

        if (isBullish) {
          // 100% intense Neon Emerald + Gold-white sparks blasting forward across Red creature
          p.vx = Math.random() * 4.2 + 1.8;
          p.vy = Math.random() * 3.6 + 1.2;
          p.vz = (Math.random() - 0.5) * 2.2;
        } else if (isBearish) {
          // 100% intense Molten Crimson + Gold-white sparks blasting forward across Green Bull
          p.vx = -(Math.random() * 4.2 + 1.8);
          p.vy = Math.random() * 3.6 + 1.2;
          p.vz = (Math.random() - 0.5) * 2.2;
        } else {
          // Neutral Equilibrium: balanced dual-stream
          if (p.isLeftSource) {
            // Bursting from left Bull's horns toward center/right
            p.vx = Math.random() * 3.2 + 0.8;
            p.vy = Math.random() * 4.2 + 1.4;
            p.vz = (Math.random() - 0.5) * 2.2;
          } else {
            // Bursting from right creature's head toward center/left
            p.vx = -(Math.random() * 3.2 + 0.8);
            p.vy = Math.random() * 4.2 + 1.4;
            p.vz = (Math.random() - 0.5) * 2.2;
          }
        }
      }

      // Physics flight integration with real gravity (vy -= 9.8 * dt)
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Color mapping
      let sparkCol: THREE.Color;
      if (isBullish) {
        sparkCol = (i % 4 === 0) ? goldWhiteColor : emeraldColor;
      } else if (isBearish) {
        sparkCol = (i % 4 === 0) ? goldWhiteColor : crimsonColor;
      } else {
        if (i % 5 === 0) {
          sparkCol = goldWhiteColor;
        } else {
          sparkCol = p.isLeftSource ? emeraldColor : crimsonColor;
        }
      }

      // Fade factor over lifetime
      const lifeRatio = p.age / p.maxAge;
      const alphaHead = Math.max(0.1, 1 - lifeRatio);
      const alphaTail = alphaHead * 0.35;

      const v1 = i * 2;
      const v2 = i * 2 + 1;

      // Vertex 1: Head of the spark
      posAttr.setXYZ(v1, p.x, p.y, p.z);
      colAttr.setXYZ(
        v1,
        sparkCol.r * alphaHead,
        sparkCol.g * alphaHead,
        sparkCol.b * alphaHead
      );

      // Vertex 2: Tail of the spark streak (velocity vector trail)
      const streakLen = 0.032 * (1 - lifeRatio * 0.5);
      const tailX = p.x - p.vx * streakLen;
      const tailY = p.y - p.vy * streakLen;
      const tailZ = p.z - p.vz * streakLen;

      posAttr.setXYZ(v2, tailX, tailY, tailZ);
      colAttr.setXYZ(
        v2,
        sparkCol.r * alphaTail,
        sparkCol.g * alphaTail,
        sparkCol.b * alphaTail
      );
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  const flareColor = isBullish
    ? emeraldColor
    : isBearish
    ? crimsonColor
    : goldWhiteColor;

  if (!active && !transitionTimeRef) {
    return null;
  }

  return (
    <group ref={groupRef}>
      {/* Dynamic Velocity-Driven Horn Friction Line Streaks (ZERO center sphere/orb) */}
      <lineSegments ref={lineMeshRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={SPARK_COUNT * 2}
            array={linePositions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            count={SPARK_COUNT * 2}
            array={lineColors}
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial
          vertexColors
          toneMapped={false}
          transparent
          opacity={impactBoost ? 1.0 : 0.92}
          linewidth={impactBoost ? 2.0 : 1.2}
        />
      </lineSegments>

      {/* Dynamic Horn Contact Zone Glow Light (NO center sphere/orb) */}
      <pointLight
        ref={pointLightRef}
        position={[clashX + shudder, headContactY, 0.15]}
        intensity={impactBoost ? 9.5 : isBullish || isBearish ? 4.2 : 3.0}
        distance={impactBoost ? 5.5 : 3.2}
        color={flareColor}
      />
    </group>
  );
};

// Zero-Gap Exact Nose-to-Nose Bounding Box Lock Stage
const ClashBattleStage: React.FC<{
  sentienceMode: SentienceState;
  sentiment?: 'NEUTRAL';
  interactiveControls: boolean;
  propProbUp?: number;
  propProbDown?: number;
  transitionTime?: number;
  transitionTimeRef?: React.MutableRefObject<number | undefined>;
}> = ({ sentienceMode, sentiment, interactiveControls, propProbUp, propProbDown, transitionTime, transitionTimeRef }) => {
  const { probUp: ctxProbUp, probDown: ctxProbDown } = useMarket();

  const bullGroupRef = useRef<THREE.Group>(null);
  const bearGroupRef = useRef<THREE.Group>(null);

  const clashXRef = useRef(0.0);
  const bullScaleRef = useRef(1.0);
  const bearScaleRef = useRef(1.0);

  // Determine effective probabilities driving dominance
  let effectiveUp = propProbUp ?? ctxProbUp ?? 0.5;
  let effectiveDown = propProbDown ?? ctxProbDown ?? 0.5;

  if (sentiment === 'NEUTRAL') {
    effectiveUp = 0.5;
    effectiveDown = 0.5;
  } else if (sentienceMode === 'BULLISH_PROFIT') {
    effectiveUp = Math.max(effectiveUp, 0.82);
    effectiveDown = Math.min(effectiveDown, 0.10);
  } else if (sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING') {
    effectiveUp = Math.min(effectiveUp, 0.08);
    effectiveDown = Math.max(effectiveDown, 0.85);
  } else if (sentienceMode === 'NEUTRAL_EQUILIBRIUM' && interactiveControls) {
    effectiveUp = 0.40;
    effectiveDown = 0.40;
  }

  // Dominance delta ranges from -1.0 (bearish) to +1.0 (bullish)
  const dominanceDelta = effectiveUp - effectiveDown;

  // Exact target values per user specification:
  // Neutral: clashX = 0.0, bullScale = 1.0, bearScale = 1.0
  // Bullish: clashX = +0.35, bullScale = 1.28, bearScale = 0.78
  // Bearish: clashX = -0.35, bearScale = 1.28, bullScale = 0.78
  let targetClashX = 0.0;
  let targetBullScale = 1.0;
  let targetBearScale = 1.0;

  if (dominanceDelta > 0.05) {
    const t = Math.min(1.0, dominanceDelta / 0.5);
    targetClashX = THREE.MathUtils.lerp(0.0, 0.35, t);
    targetBullScale = THREE.MathUtils.lerp(1.0, 1.28, t);
    targetBearScale = THREE.MathUtils.lerp(1.0, 0.78, t);
  } else if (dominanceDelta < -0.05) {
    const t = Math.min(1.0, Math.abs(dominanceDelta) / 0.5);
    targetClashX = THREE.MathUtils.lerp(0.0, -0.35, t);
    targetBearScale = THREE.MathUtils.lerp(1.0, 1.28, t);
    targetBullScale = THREE.MathUtils.lerp(1.0, 0.78, t);
  }

  // Exact front-edge offsets measured from normalized bounding boxes:
  const bullFrontOffset = 1.20;
  const bearFrontOffset = 1.20;

  // Micro-shudder reference
  const shudderRef = useRef(0.0);
  const headContactYRef = useRef(1.02);

  useFrame((state) => {
    const tt = transitionTimeRef ? transitionTimeRef.current : transitionTime;
    const isCharging = tt !== undefined && tt < 1.4;
    const isInitialHidden = tt !== undefined && tt < 0.4;
    const isImpactMoment = tt !== undefined && tt >= 1.4 && tt < 1.65;

    // Smooth heavy cinematic lerp for scale and contact point
    clashXRef.current = THREE.MathUtils.lerp(clashXRef.current, targetClashX, 0.05);
    bullScaleRef.current = THREE.MathUtils.lerp(bullScaleRef.current, targetBullScale, 0.05);
    bearScaleRef.current = THREE.MathUtils.lerp(bearScaleRef.current, targetBearScale, 0.05);

    const t = state.clock.elapsedTime;
    let shudder = Math.sin(t * 28) * 0.012; // Forceful micro-vibration shudder

    if (isImpactMoment && tt !== undefined) {
      const dt = tt - 1.4;
      shudder = Math.sin(dt * 45) * Math.exp(-dt * 12) * 0.08;
    }
    shudderRef.current = shudder;

    // Contact Y scales with the average creature size so sparks spawn right at horn level
    const avgScale = (bullScaleRef.current + bearScaleRef.current) / 2;
    headContactYRef.current = 1.02 * avgScale;

    // EXACT NOSE-TO-NOSE BOUNDING BOX LOCK:
    const effectiveClashX = clashXRef.current + shudder;
    const lockedBullX = effectiveClashX - (bullFrontOffset * bullScaleRef.current) + 0.08;
    const lockedBearX = effectiveClashX + (bearFrontOffset * bearScaleRef.current) - 0.08;

    if (isInitialHidden) {
      if (bullGroupRef.current) {
        bullGroupRef.current.position.set(-9.5, 0, 0);
        bullGroupRef.current.visible = false;
      }
      if (bearGroupRef.current) {
        bearGroupRef.current.position.set(9.5, 0, 0);
        bearGroupRef.current.visible = false;
      }
    } else if (isCharging && tt !== undefined) {
      // Step B: Charging Sprint from outside edges toward center (t = 0.4s to 1.4s)
      const p = Math.min(1.0, Math.max(0, (tt - 0.4) / 1.0));
      const pEase = Math.pow(p, 1.35); // Acceleration into impact
      const strideY = Math.abs(Math.sin(p * Math.PI * 6)) * 0.14; // Energetic galloping bounce
      const pitchTilt = 0.12 * (1 - p * 0.2); // Forward sprint lean

      const currentBullX = THREE.MathUtils.lerp(-9.5, lockedBullX, pEase);
      const currentBearX = THREE.MathUtils.lerp(9.5, lockedBearX, pEase);

      if (bullGroupRef.current) {
        bullGroupRef.current.position.set(currentBullX, strideY, 0);
        bullGroupRef.current.rotation.z = -pitchTilt;
        bullGroupRef.current.scale.set(1.0, 1.0, 1.0);
        bullGroupRef.current.visible = true;
      }

      if (bearGroupRef.current) {
        bearGroupRef.current.position.set(currentBearX, strideY, 0);
        bearGroupRef.current.rotation.z = pitchTilt;
        bearGroupRef.current.scale.set(1.0, 1.0, 1.0);
        bearGroupRef.current.visible = true;
      }
    } else {
      // Step C & D: Settled / Locked Battle State (t >= 1.4s or default)
      if (bullGroupRef.current) {
        bullGroupRef.current.position.x = lockedBullX;
        bullGroupRef.current.position.y = Math.sin(t * 1.8) * 0.025;
        bullGroupRef.current.rotation.z = 0;
        bullGroupRef.current.scale.set(
          bullScaleRef.current,
          bullScaleRef.current,
          bullScaleRef.current
        );
        bullGroupRef.current.visible = true;
      }

      if (bearGroupRef.current) {
        bearGroupRef.current.position.x = lockedBearX;
        bearGroupRef.current.position.y = Math.cos(t * 1.6) * 0.025;
        bearGroupRef.current.rotation.z = 0;
        bearGroupRef.current.scale.set(
          bearScaleRef.current,
          bearScaleRef.current,
          bearScaleRef.current
        );
        bearGroupRef.current.visible = true;
      }
    }
  });

  const isBullish = sentienceMode === 'BULLISH_PROFIT' || dominanceDelta > 0.05;
  const isExitAlert = sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING' || dominanceDelta < -0.05;

  return (
    <>
      {/* Dynamic Rim Spotlights: Emerald on Bull, Crimson on Bear */}
      <spotLight
        position={[-4.5, 3.8, 2]}
        angle={0.65}
        penumbra={0.8}
        intensity={isBullish ? 7.0 : 2.8}
        color="#00D978"
        target-position={[-1.12, 1.0, 0]}
      />
      <spotLight
        position={[4.5, 3.8, 2]}
        angle={0.65}
        penumbra={0.8}
        intensity={isExitAlert ? 7.5 : 3.2}
        color="#FF453A"
        target-position={[1.12, 1.0, 0]}
      />

      {/* Dedicated Crimson specular pointLight illuminating Bear's ruby facets */}
      <pointLight position={[1.3, 1.8, 0.8]} intensity={3.5} color="#FF453A" distance={6} />

      {/* 1. Green Bull Group (position.x and scale locked to clashX with zero gap) */}
      <group ref={bullGroupRef} position={[-1.12, 0, 0]}>
        <CrystallineCreature
          url="/models/bull.glb"
          variant="bull"
          sentienceMode={sentienceMode}
          position={[0, 0, 0]}
          rotation={[0, 0, 0]}
          rotationOffsetY={Math.PI}
          pitch={0.08}
          targetSize={2.4}
        />
      </group>

      {/* 2. Red Creature Group (position.x and scale locked to clashX with zero gap) */}
      <group ref={bearGroupRef} position={[1.12, 0, 0]}>
        <CrystallineCreature
          url="/models/bear.glb"
          variant="bear"
          sentienceMode={sentienceMode}
          position={[0, 0, 0]}
          rotation={[0, 0, 0]}
          rotationOffsetY={-Math.PI / 2}
          pitch={0.08}
          targetSize={2.4}
        />
      </group>

      {/* 3. Dynamic Velocity-Driven Horn Collision Sparks (ZERO center sphere/orb) */}
      <HornCollisionSparks
        clashX={clashXRef.current}
        headContactY={headContactYRef.current}
        sentienceMode={sentienceMode}
        dominanceDelta={dominanceDelta}
        shudder={shudderRef.current}
        active={transitionTime === undefined || transitionTime >= 1.4}
        impactBoost={transitionTime !== undefined && transitionTime >= 1.4 && transitionTime < 1.65}
        transitionTimeRef={transitionTimeRef}
      />
    </>
  );
};

// Dark Architectural Skyline Monoliths in Background
const SkylineSilhouettes: React.FC = () => {
  const towers = useMemo(() => {
    const list = [];
    const heights = [6, 9.5, 7.5, 12, 8.5, 11, 7, 10.5, 8];
    for (let i = 0; i < heights.length; i++) {
      const x = -16 + i * 4;
      const h = heights[i];
      const z = -12 - (i % 3) * 2;
      list.push({ x, h, z });
    }
    return list;
  }, []);

  return (
    <group>
      {towers.map((t, i) => (
        <mesh key={i} position={[t.x, t.h / 2 - 0.1, t.z]}>
          <boxGeometry args={[2.5, t.h, 2.5]} />
          <meshStandardMaterial
            color="#080808"
            roughness={0.8}
            metalness={0.2}
            emissive="#D6A344"
            emissiveIntensity={0.03}
          />
        </mesh>
      ))}
    </group>
  );
};

export const MarketSentienceCanvas: React.FC<MarketSentienceCanvasProps> = ({
  sentienceMode = 'NEUTRAL_EQUILIBRIUM',
  sentiment,
  interactiveControls = false,
  currentInstrument,
  onModeChange,
  probUp: propProbUp,
  probDown: propProbDown,
  transitionTime,
  transitionTimeRef,
  isPreTransition: isPreTransitionProp,
  paused = false,
}) => {
  const [hasWebGL, setHasWebGL] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const { probUp: ctxProbUp, probDown: ctxProbDown } = useMarket();

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleVisibilityChange = () => {
      setIsDocumentHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) setHasWebGL(false);
    } catch {
      setHasWebGL(false);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const isLoopPaused = paused || isDocumentHidden;

  if (!hasWebGL || prefersReducedMotion) {
    return (
      <FallbackEmblem
        pulseState={
          sentienceMode === 'BULLISH_PROFIT'
            ? 'BULLISH'
            : sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING'
            ? 'BEARISH'
            : 'NEUTRAL'
        }
      />
    );
  }

  // Dominance delta for camera framing
  const effectiveUp = sentiment === 'NEUTRAL' ? 0.5 : (propProbUp ?? ctxProbUp ?? 0.5);
  const effectiveDown = sentiment === 'NEUTRAL' ? 0.5 : (propProbDown ?? ctxProbDown ?? 0.5);
  const dominanceDelta = effectiveUp - effectiveDown;

  const isPreTransition =
    isPreTransitionProp !== undefined
      ? isPreTransitionProp
      : transitionTime !== undefined && transitionTime < 0.4;
  const arenaOpacity = isPreTransition
    ? 0.0
    : transitionTime === undefined || transitionTime >= 1.4
    ? 1.0
    : Math.min(1.0, (transitionTime - 0.4) / 0.4);

  return (
    <div className="w-full h-full relative overflow-hidden select-none bg-transparent">
      <Canvas
        dpr={[1, 1.5]}
        shadows={false}
        frameloop={isLoopPaused ? 'never' : 'always'}
        camera={{ position: [0, 2.2, 6.8], fov: 44 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          stencil: false,
          depth: true,
        }}
        onCreated={({ gl }) => {
          gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          gl.shadowMap.enabled = false;
        }}
      >
        <FrameLoopController paused={isLoopPaused} />
        <Suspense fallback={null}>
          <CameraRig
            sentienceMode={sentienceMode}
            dominanceDelta={dominanceDelta}
            transitionTime={transitionTime}
            transitionTimeRef={transitionTimeRef}
          />

          {/* Atmospheric Horizon Fog (only during dark arena stage) */}
          {!isPreTransition && <fog attach="fog" args={['#101010', 5, 22]} />}

          {/* Key Warm Gold Illumination & Ambient Fill */}
          <ambientLight intensity={isPreTransition ? 0.9 : 0.4} />
          <directionalLight
            position={[0, 8, 4]}
            intensity={isPreTransition ? 2.4 : 1.8}
            color="#D6A344"
          />

          {/* High-Impact Warm Gold Rear Rim Light to Outline Sculptural Silhouettes */}
          <directionalLight
            position={[0, 5, -4]}
            intensity={3.2}
            color="#D6A344"
          />

          {/* Lateral Gold Accent Fill Lights */}
          <pointLight position={[-4, 2.5, 1]} intensity={2.0} color="#D6A344" />
          <pointLight position={[4, 2.5, 1]} intensity={2.0} color="#D6A344" />

          {/* Subtle Rear Gold Rim Accent */}
          <pointLight position={[0, 4, -4]} intensity={2.0} color="#D6A344" />

          {/* 1. Zero-Gap Kinematic Stage locked head-to-head at clashX */}
          <ClashBattleStage
            sentienceMode={sentienceMode}
            sentiment={sentiment}
            interactiveControls={interactiveControls}
            propProbUp={propProbUp}
            propProbDown={propProbDown}
            transitionTime={transitionTime}
            transitionTimeRef={transitionTimeRef}
          />

          {/* 2. Crystalline Tech Dais & Concentric Glowing Energy Rings */}
          <CircularArenaDais sentienceMode={sentienceMode} opacity={arenaOpacity} />

          {/* 3. Floating Revolving 3D Metallic Champagne-Gold Square Cubes */}
          <GoldDustParticles count={110} />

          {/* 4. Dark Obsidian Mirror Reflection Floor (emerges at t = 0.4s) */}
          {!isPreTransition && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.13, 0]}>
              <planeGeometry args={[32, 32]} />
              <MeshReflectorMaterial
                blur={[150, 50]}
                resolution={256}
                mixBlur={1}
                mixStrength={40}
                roughness={0.35}
                depthScale={1.2}
                minDepthThreshold={0.4}
                maxDepthThreshold={1.4}
                color="#0a0a0a"
                metalness={0.85}
                mirror={0.45}
              />
            </mesh>
          )}

          {/* 5. Background Skyline Silhouettes (emerges at t = 0.4s) */}
          {!isPreTransition && <SkylineSilhouettes />}

          {/* 6. AAA UnrealBloom Post-Processing Pass (active during clash stage) */}
          {!isPreTransition && (
            <EffectComposer enableNormalPass={false}>
              <Bloom
                intensity={1.35}
                luminanceThreshold={0.25}
                luminanceSmoothing={0.9}
                mipmapBlur
              />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>

      {/* Interactive Controls Overlay (when requested on Landing Page / Debug) */}
      {interactiveControls && onModeChange && (
        <div className="absolute bottom-52 sm:bottom-48 md:bottom-44 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#141414]/95 backdrop-blur-xl border border-charcoal-border shadow-2xl">
            <button
              onClick={() => onModeChange('BULLISH_PROFIT')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all ${
                sentienceMode === 'BULLISH_PROFIT'
                  ? 'bg-emerald-glow text-emerald-bull border border-emerald-bull/50 shadow-bull-glow font-bold'
                  : 'text-silver-muted hover:text-silver'
              }`}
            >
              Simulate Bullish Profit
            </button>
            <button
              onClick={() => onModeChange('NEUTRAL_EQUILIBRIUM')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all ${
                sentienceMode === 'NEUTRAL_EQUILIBRIUM'
                  ? 'bg-charcoal-surface text-gold border border-gold/40 font-bold'
                  : 'text-silver-muted hover:text-silver'
              }`}
            >
              Neutral Equilibrium
            </button>
            <button
              onClick={() => onModeChange('EXIT_ALERT')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all ${
                sentienceMode === 'EXIT_ALERT'
                  ? 'bg-crimson-glow text-crimson-bear border border-crimson-bear/50 shadow-bear-glow font-bold'
                  : 'text-silver-muted hover:text-silver'
              }`}
            >
              Simulate Exit Alert Warning
            </button>
          </div>
          <span className="text-[10px] font-mono text-silver-muted/80 tracking-wider uppercase">
            3D Market Sentience • Dynamic Bull / Bear Dominance & Clash
          </span>
        </div>
      )}
    </div>
  );
};
