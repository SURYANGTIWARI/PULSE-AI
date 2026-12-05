import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SentienceState } from '../../types';

interface CircularArenaDaisProps {
  sentienceMode: SentienceState;
  opacity?: number;
}

export const CircularArenaDais: React.FC<CircularArenaDaisProps> = ({ sentienceMode, opacity = 1.0 }) => {
  const rootGroupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const midRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const candlesticksGroupRef = useRef<THREE.Group>(null);

  const isBullish = sentienceMode === 'BULLISH_PROFIT';
  const isExitAlert = sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING';

  // Floating background holographic candlesticks
  const holographicCandles = useMemo(() => {
    const list = [];
    const colors = ['#00D978', '#FF453A', '#00D978', '#D6A344', '#00D978', '#FF453A', '#00D978', '#FF453A'];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI - Math.PI / 2; // Semi-arc in the background
      const radius = 6.2 + (i % 3) * 0.8;
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * 3.5 - 2.5;
      const y = 1.2 + (i % 4) * 0.5;
      const height = 0.6 + (i % 3) * 0.4;
      const isGreen = colors[i] === '#00D978';
      list.push({ x, y, z, height, isGreen, phase: i * 0.8 });
    }
    return list;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    // Concentric tech ring rotations
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.08;
    }
    if (midRingRef.current) {
      midRingRef.current.rotation.z = -t * 0.14;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = t * 0.22;
    }

    // Gentle hover animation for background holographic candlesticks
    if (candlesticksGroupRef.current) {
      candlesticksGroupRef.current.children.forEach((child, idx) => {
        child.position.y += Math.sin(t * 1.5 + idx) * 0.002;
      });
    }

    if (rootGroupRef.current) {
      rootGroupRef.current.visible = opacity > 0.01;
      const s = Math.max(0.001, 0.7 + 0.3 * Math.min(1, opacity));
      rootGroupRef.current.scale.set(s, s, s);
    }
  });

  const centerEnergyColor = isBullish ? '#00D978' : isExitAlert ? '#FF453A' : '#D6A344';
  const centerEnergyIntensity = isBullish || isExitAlert ? 1.4 : 0.8;

  return (
    <group ref={rootGroupRef} position={[0, 0, 0]}>
      {/* 1. Main Stepped Obsidian Pedestal */}
      <mesh position={[0, -0.12, 0]} receiveShadow>
        <cylinderGeometry args={[4.2, 4.4, 0.24, 32]} />
        <meshStandardMaterial
          color="#121212"
          metalness={0.94}
          roughness={0.25}
          flatShading
          transparent={opacity < 0.99}
          opacity={opacity}
        />
      </mesh>

      {/* Gold Beveled Rim Dais */}
      <mesh position={[0, -0.01, 0]}>
        <cylinderGeometry args={[4.0, 4.2, 0.06, 32]} />
        <meshStandardMaterial
          color="#221C12"
          metalness={0.9}
          roughness={0.2}
          emissive="#D6A344"
          emissiveIntensity={0.2 * opacity}
          flatShading
          transparent={opacity < 0.99}
          opacity={opacity}
        />
      </mesh>

      {/* 2. Concentric Glowing Energy Rings */}
      {/* Outer Champagne Gold Energy Ring */}
      <mesh ref={outerRingRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.6, 3.68, 48]} />
        <meshBasicMaterial
          color="#D6A344"
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Mid Polarity Energy Ring (Emerald or Crimson or Gold) */}
      <mesh ref={midRingRef} position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.5, 2.58, 36]} />
        <meshBasicMaterial
          color={centerEnergyColor}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner Central Energy Focus Ring */}
      <mesh ref={innerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.35, 1.42, 24]} />
        <meshBasicMaterial
          color={centerEnergyColor}
          transparent
          opacity={centerEnergyIntensity * 0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Radial Coordinate Tick Marks */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x = Math.cos(rad) * 3.1;
        const z = Math.sin(rad) * 3.1;
        return (
          <mesh key={deg} position={[x, 0.04, z]} rotation={[0, -rad, 0]}>
            <boxGeometry args={[0.3, 0.01, 0.04]} />
            <meshBasicMaterial color="#D6A344" transparent opacity={0.5} />
          </mesh>
        );
      })}

      {/* 3. Deep Background Floating Holographic Candlesticks */}
      <group ref={candlesticksGroupRef}>
        {holographicCandles.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]}>
            {/* Candle Body */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.18, c.height, 0.18]} />
              <meshStandardMaterial
                color={c.isGreen ? '#00D978' : '#FF453A'}
                emissive={c.isGreen ? '#00D978' : '#FF453A'}
                emissiveIntensity={0.65}
                transparent
                opacity={0.35}
                roughness={0.2}
                metalness={0.8}
              />
            </mesh>
            {/* Upper Wick */}
            <mesh position={[0, c.height / 2 + 0.15, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.3, 4]} />
              <meshBasicMaterial color={c.isGreen ? '#00D978' : '#FF453A'} transparent opacity={0.4} />
            </mesh>
            {/* Lower Wick */}
            <mesh position={[0, -c.height / 2 - 0.15, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.3, 4]} />
              <meshBasicMaterial color={c.isGreen ? '#00D978' : '#FF453A'} transparent opacity={0.4} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};