import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SentienceState } from '../../types';

interface BearMeshProps {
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
  wireColor = '#FF453A',
  metalness = 0.92,
  roughness = 0.18,
  emissive = '#FF453A',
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

export const BearMesh: React.FC<BearMeshProps> = ({ sentienceMode }) => {
  const groupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const leftPawRef = useRef<THREE.Group>(null);

  const isExitAlert = sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING';
  const isBullishProfit = sentienceMode === 'BULLISH_PROFIT';

  // Geometry definitions for anatomical roaring bear
  const geometries = useMemo(() => ({
    torso: new THREE.CylinderGeometry(0.72, 0.95, 1.85, 7),
    hunchedBack: new THREE.IcosahedronGeometry(0.92, 0),
    pelvis: new THREE.IcosahedronGeometry(0.82, 0),
    neck: new THREE.ConeGeometry(0.65, 0.75, 6),
    skull: new THREE.DodecahedronGeometry(0.55, 0),
    upperSnout: new THREE.BoxGeometry(0.44, 0.3, 0.52),
    lowerJaw: new THREE.BoxGeometry(0.38, 0.18, 0.48),
    ear: new THREE.SphereGeometry(0.18, 5, 5),
    upperArm: new THREE.CylinderGeometry(0.26, 0.22, 0.9, 6),
    forearm: new THREE.CylinderGeometry(0.22, 0.18, 0.85, 6),
    paw: new THREE.BoxGeometry(0.32, 0.2, 0.38),
    claw: new THREE.ConeGeometry(0.06, 0.35, 4),
    thigh: new THREE.CylinderGeometry(0.38, 0.28, 1.0, 6),
    hindLeg: new THREE.CylinderGeometry(0.24, 0.2, 0.8, 5),
    hindFoot: new THREE.BoxGeometry(0.35, 0.22, 0.5),
  }), []);

  // Emissive dynamic intensity based on ML signal
  const wireColor = isExitAlert ? '#FF453A' : isBullishProfit ? '#D6A344' : '#FF453A';
  const emissiveColor = isExitAlert ? '#FF453A' : isBullishProfit ? '#332008' : '#C42018';
  const intensity = isExitAlert ? 0.85 : isBullishProfit ? 0.15 : 0.35;

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;

    // Menacing rhythmic breathing pulse
    const breathe = Math.cos(t * 1.6) * 0.04;
    groupRef.current.position.y = breathe;

    if (isExitAlert) {
      // Menacing reared swipe posture
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, 1.8, 0.06);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, 0.55, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, -0.38, 0.06);
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, -0.22 + Math.sin(t * 3.5) * 0.04, 0.08);
      }
      if (leftPawRef.current) {
        leftPawRef.current.rotation.x = THREE.MathUtils.lerp(leftPawRef.current.rotation.x, -0.65 + Math.sin(t * 4) * 0.15, 0.08);
      }
    } else if (isBullishProfit) {
      // Suppressed stance
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, 2.5, 0.06);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, -0.25, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, -0.15, 0.06);
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, 0.05, 0.08);
      }
    } else {
      // Balanced confrontation stance
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, 2.2, 0.06);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, 0.1, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, -0.25, 0.06);
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = THREE.MathUtils.lerp(headGroupRef.current.rotation.x, -0.08, 0.08);
      }
    }
  });

  return (
    <group ref={groupRef} position={[2.2, 0, 0]} rotation={[0, -0.25, 0]}>
      {/* 1. Reared Heavy Ribcage & Torso */}
      <CrystallinePart
        geometry={geometries.torso}
        position={[0, 1.45, 0]}
        rotation={[0.22, 0, 0]}
        wireColor={wireColor}
        emissive={emissiveColor}
        emissiveIntensity={intensity}
      />

      {/* 2. Massive Arched Shoulders & Hunched Upper Back */}
      <CrystallinePart
        geometry={geometries.hunchedBack}
        position={[0, 2.12, -0.25]}
        scale={[1.1, 1.15, 1.25]}
        wireColor="#D6A344"
        emissive="#D6A344"
        emissiveIntensity={intensity * 0.75}
      />

      {/* 3. Pelvis & Heavy Rump */}
      <CrystallinePart
        geometry={geometries.pelvis}
        position={[0, 0.95, -0.38]}
        scale={[1.05, 1.1, 1.1]}
        wireColor={wireColor}
        emissive={emissiveColor}
        emissiveIntensity={intensity}
      />

      {/* 4. Roaring Head, Snout & Open Jaw Assembly */}
      <group ref={headGroupRef} position={[0, 2.45, 0.42]} rotation={[-0.08, 0, 0]}>
        {/* Neck */}
        <CrystallinePart
          geometry={geometries.neck}
          position={[0, -0.15, -0.2]}
          rotation={[-0.5, 0, 0]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity}
        />

        {/* Skull */}
        <CrystallinePart
          geometry={geometries.skull}
          position={[0, 0.05, 0.15]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity * 1.2}
        />

        {/* Upper Snout */}
        <CrystallinePart
          geometry={geometries.upperSnout}
          position={[0, 0.02, 0.58]}
          rotation={[0.08, 0, 0]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity}
        />

        {/* Open Roaring Lower Jaw */}
        <CrystallinePart
          geometry={geometries.lowerJaw}
          position={[0, -0.22, 0.54]}
          rotation={[0.35, 0, 0]}
          wireColor={wireColor}
          emissive={emissiveColor}
          emissiveIntensity={intensity}
        />

        {/* Gold Rounded Ears */}
        <CrystallinePart
          geometry={geometries.ear}
          position={[-0.48, 0.45, -0.05]}
          rotation={[0, 0, -0.4]}
          coreColor="#1C1810"
          wireColor="#D6A344"
          emissive="#D6A344"
          emissiveIntensity={isExitAlert ? 0.9 : 0.4}
        />
        <CrystallinePart
          geometry={geometries.ear}
          position={[0.48, 0.45, -0.05]}
          rotation={[0, 0, 0.4]}
          coreColor="#1C1810"
          wireColor="#D6A344"
          emissive="#D6A344"
          emissiveIntensity={isExitAlert ? 0.9 : 0.4}
        />
      </group>

      {/* 5. Powerful Reared Forelegs & Gold Claws */}
      {/* Foreleg Left (Swipe Arm) */}
      <group ref={leftPawRef} position={[-0.65, 1.7, 0.45]} rotation={[-0.35, 0, -0.2]}>
        <CrystallinePart geometry={geometries.upperArm} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.forearm} position={[0, -0.65, 0.15]} rotation={[-0.45, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.paw} position={[0, -1.05, 0.35]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
        {/* Claws */}
        {[-0.1, 0, 0.1].map((cx, ci) => (
          <CrystallinePart
            key={ci}
            geometry={geometries.claw}
            position={[cx, -1.18, 0.52]}
            rotation={[0.6, 0, 0]}
            coreColor="#1C1810"
            wireColor="#D6A344"
            emissive="#D6A344"
            emissiveIntensity={isExitAlert ? 0.95 : 0.4}
          />
        ))}
      </group>

      {/* Foreleg Right (Planted Forward Arm) */}
      <group position={[0.65, 1.7, 0.35]} rotation={[-0.1, 0, 0.15]}>
        <CrystallinePart geometry={geometries.upperArm} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.forearm} position={[0, -0.65, 0.1]} rotation={[-0.25, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.paw} position={[0, -1.02, 0.22]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
        {/* Claws */}
        {[-0.1, 0, 0.1].map((cx, ci) => (
          <CrystallinePart
            key={ci}
            geometry={geometries.claw}
            position={[cx, -1.14, 0.38]}
            rotation={[0.45, 0, 0]}
            coreColor="#1C1810"
            wireColor="#D6A344"
            emissive="#D6A344"
            emissiveIntensity={isExitAlert ? 0.95 : 0.4}
          />
        ))}
      </group>

      {/* 6. Heavy Planted Hind Legs */}
      {/* Hind Leg Left */}
      <group position={[-0.55, 0.7, -0.28]} rotation={[-0.1, 0, -0.1]}>
        <CrystallinePart geometry={geometries.thigh} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hindLeg} position={[0, -0.6, 0.1]} rotation={[0.25, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hindFoot} position={[0, -0.92, 0.2]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
      </group>

      {/* Hind Leg Right */}
      <group position={[0.55, 0.7, -0.28]} rotation={[-0.08, 0, 0.1]}>
        <CrystallinePart geometry={geometries.thigh} position={[0, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hindLeg} position={[0, -0.6, 0.1]} rotation={[0.22, 0, 0]} wireColor={wireColor} emissive={emissiveColor} emissiveIntensity={intensity} />
        <CrystallinePart geometry={geometries.hindFoot} position={[0, -0.92, 0.2]} coreColor="#1C1810" wireColor="#D6A344" emissive="#D6A344" emissiveIntensity={intensity} />
      </group>
    </group>
  );
};