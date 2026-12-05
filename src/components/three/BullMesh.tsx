import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SentienceState } from '../../types';

interface BullMeshProps {
  sentienceMode: SentienceState;
}

// Faceted Wireframe Component helper
const CrystallinePart: React.FC<{
  geometry: THREE.BufferGeometry;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
  coreColor?: string;
  wireColor?: string;
  metalness?: number;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
}> = ({
  geometry,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  coreColor = '#121212',
  wireColor = '#00D978',
  metalness = 0.92,
  roughness = 0.18,
  emissive = '#00D978',
  emissiveIntensity = 0.25,
}) => {
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, 24), [geometry]);
  const s = Array.isArray(scale) ? scale : [scale, scale, scale];

  return (
    <group position={position} rotation={rotation} scale={s as [number, number, number]}>
      {/* 1. Inner dark obsidian metallic core */}
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={coreColor}
          metalness={metalness}
          roughness={roughness}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity * 0.4}
          flatShading
        />
      </mesh>

      {/* 2. Outer glowing crystalline wireframe edge overlay */}
      <lineSegments geometry={edges}>
        <lineBasicMaterial
          color={wireColor}
          transparent
          opacity={0.85}
          linewidth={1}
        />
      </lineSegments>
    </group>
  );
};

export const BullMesh: React.FC<BullMeshProps> = ({ sentienceMode }) => {
  const groupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);

  const isBullishProfit = sentienceMode === 'BULLISH_PROFIT';
  const isExitAlert = sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING';

  // Geometry definitions for anatomical bull
  const geometries = useMemo(() => ({
    torso: new THREE.CylinderGeometry(0.7, 0.55, 1.9, 7),
    shoulders: new THREE.IcosahedronGeometry(0.78, 0),
    neck: new THREE.ConeGeometry(0.55, 0.8, 6),
    head: new THREE.DodecahedronGeometry(0.52, 0),
    snout: new THREE.BoxGeometry(0.42, 0.35, 0.55),
    hornLeft: new THREE.ConeGeometry(0.12, 1.25, 6),
    hornRight: new THREE.ConeGeometry(0.12, 1.25, 6),
    upperLeg: new THREE.CylinderGeometry(0.24, 0.18, 0.85, 6),
    lowerLeg: new THREE.CylinderGeometry(0.18, 0.14, 0.75, 5),
    hoof: new THREE.CylinderGeometry(0.15, 0.18, 0.22, 6),
    flank: new THREE.IcosahedronGeometry(0.68, 0),
    tail: new THREE.CylinderGeometry(0.06, 0.03, 1.0, 5),
  }), []);

  // Emissive dynamic intensity based on ML signal
  const wireColor = isBullishProfit ? '#00D978' : isExitAlert ? '#D6A344' : '#00D978';
  const emissiveColor = isBullishProfit ? '#00D978' : isExitAlert ? '#332008' : '#00A85C';
  const intensity = isBullishProfit ? 0.75 : isExitAlert ? 0.15 : 0.35;

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;

    // Organic breathing & charging ready motion
    const breathe = Math.sin(t * 1.8) * 0.04;
    groupRef.current.position.y = breathe;

    if (isBullishProfit) {
      // Aggressive forward charge posture
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, -1.8, 0.06);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, 0.55, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, 0.35, 0.06);
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, 0.42 + Math.sin(t * 4) * 0.03, 0.08);
      }
    } else if (isExitAlert) {
      // Wary retracted stance
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, -2.5, 0.06);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, -0.25, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, 0.12, 0.06);
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, 0.15, 0.08);
      }
    } else {
      // Grounded equilibrium stance
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, -2.2, 0.06);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, 0.1, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, 0.22, 0.06);
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, 0.28, 0.08);
      }
    }
  });

  return (
    <group ref={groupRef} position={[-2.2, 0, 0]} rotation={[0, 0.22, 0]}>
      {/* 1. Muscular Torso & Ribcage */}
      <CrystallinePart
        geometry={geometries.torso}
        position={[0, 1.25, -0.1]}
        rotation={[Math.PI / 2 + 0.15, 0, 0]}
        wireColor={wireColor}
        emissive={emissiveColor}
        emissiveIntensity={intensity}
      />

      {/* 2. Massive Muscular Shoulder Hump */}
      <CrystallinePart
        geometry={geometries.shoulders}
        position={[0, 1.62, 0.45]}
        scale={[1.15, 1.2, 1.1]}
        wireColor="#D6A344"
        emissive="#D6A344"
        emissiveIntensity={intensity * 0.8}
      />

      {/* 3. Flank & Pelvis */}
      <CrystallinePart
        geometry={geometries.flank}
        position={[0, 1.28, -0.85]}
        scale={[0.95, 1.05, 0.95]}
        wireColor={wireColor}
        emissive={emissiveColor}
        emissiveIntensity={intensity}
      />

      {/* 4. Lowered Charging Head & Horn Assembly */}
      <group ref={headGroupRef} position={[0, 1.35, 0.95]} rotation={[0.28, 0, 0]}>
        {/* Neck */}
        <CrystallinePart
          geometry={geometries.neck}
          position={[0, 0.1, -0.25]}
          rotation={[0.8, 0, 0]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity}
        />

        {/* Head Block */}
        <CrystallinePart
          geometry={geometries.head}
          position={[0, -0.05, 0.22]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity * 1.2}
        />

        {/* Snout */}
        <CrystallinePart
          geometry={geometries.snout}
          position={[0, -0.22, 0.62]}
          rotation={[0.15, 0, 0]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity}
        />

        {/* Crystalline Gold Horns — Left Swept */}
        <CrystallinePart
          geometry={geometries.hornLeft}
          position={[-0.58, 0.42, 0.12]}
          rotation={[0.45, -0.35, -0.68]}
          coreColor="#1C1810"
          wireColor="#D6A344"
          emissive="#D6A344"
          emissiveIntensity={isBullishProfit ? 0.95 : 0.45}
        />

        {/* Crystalline Gold Horns — Right Swept */}
        <CrystallinePart
          geometry={geometries.hornRight}
          position={[0.58, 0.42, 0.12]}
          rotation={[0.45, 0.35, 0.68]}
          coreColor="#1C1810"
          wireColor="#D6A344"
          emissive="#D6A344"
          emissiveIntensity={isBullishProfit ? 0.95 : 0.45}
        />
      </group>

      {/* 5. Forelegs (Planted Front Charging Stance) */}
      {/* Front Left Leg */}
      <group position={[-0.52, 0.8, 0.55]} rotation={[0.1, 0, -0.05]}>
        <CrystallinePart geometry={geometries.upperLeg} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.lowerLeg} position={[0, -0.58, -0.05]} rotation={[-0.1, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hoof} position={[0, -0.92, -0.05]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
      </group>

      {/* Front Right Leg */}
      <group position={[0.52, 0.8, 0.55]} rotation={[-0.05, 0, 0.05]}>
        <CrystallinePart geometry={geometries.upperLeg} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.lowerLeg} position={[0, -0.58, -0.05]} rotation={[-0.08, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hoof} position={[0, -0.92, -0.05]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
      </group>

      {/* 6. Hind Legs (Planted Back Power Stance) */}
      {/* Hind Left Leg */}
      <group position={[-0.48, 0.85, -0.85]} rotation={[-0.15, 0, -0.05]}>
        <CrystallinePart geometry={geometries.upperLeg} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.lowerLeg} position={[0, -0.58, 0.08]} rotation={[0.2, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hoof} position={[0, -0.92, 0.12]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
      </group>

      {/* Hind Right Leg */}
      <group position={[0.48, 0.85, -0.85]} rotation={[-0.12, 0, 0.05]}>
        <CrystallinePart geometry={geometries.upperLeg} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.lowerLeg} position={[0, -0.58, 0.08]} rotation={[0.18, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hoof} position={[0, -0.92, 0.12]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
      </group>

      {/* 7. Tail */}
      <CrystallinePart
        geometry={geometries.tail}
        position={[0, 1.15, -1.35]}
        rotation={[-0.55, 0, 0]}
        coreColor="#181818"
        wireColor="#D6A344"
        emissive="#D6A344"
        emissiveIntensity={intensity * 0.6}
      />
    </group>
  );
};