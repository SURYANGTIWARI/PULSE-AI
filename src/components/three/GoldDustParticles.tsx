import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export const GoldDustParticles: React.FC<{ count?: number }> = ({ count = 96 }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // Pre-generate particle initial states
  const particles = useMemo(() => {
    return Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 14,
      y: Math.random() * 6 - 0.5,
      z: (Math.random() - 0.5) * 8 + 0.5, // bring forward toward camera
      rotX: Math.random() * Math.PI * 2,
      rotY: Math.random() * Math.PI * 2,
      rotZ: Math.random() * Math.PI * 2,
      vRotX: (Math.random() - 0.5) * 0.025,
      vRotY: (Math.random() - 0.5) * 0.025,
      vRotZ: (Math.random() - 0.5) * 0.025,
      vy: 0.003 + Math.random() * 0.0035,
      scale: 0.04 + Math.random() * 0.06,
    }));
  }, [count]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.elapsedTime;

    particles.forEach((p, i) => {
      p.y += p.vy;
      p.x += Math.sin(t * 0.35 + i) * 0.0018;
      p.rotX += p.vRotX;
      p.rotY += p.vRotY;
      p.rotZ += p.vRotZ;

      if (p.y > 5.5) {
        p.y = -0.5;
        p.x = (Math.random() - 0.5) * 14;
      }

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      dummy.scale.set(p.scale, p.scale, p.scale);
      dummy.updateMatrix();

      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      {/* 3D Revolving Golden Square / Cube Geometry */}
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color="#D6A344"
        metalness={0.92}
        roughness={0.18}
        emissive="#C8922A"
        emissiveIntensity={0.35}
        toneMapped={false}
      />
    </instancedMesh>
  );
};
