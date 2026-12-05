import React, { useRef, useMemo, useEffect, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { SentienceState } from '../../types';

export interface CrystallineCreatureProps {
  url: string;
  variant: 'bull' | 'bear';
  sentienceMode: SentienceState;
  position?: [number, number, number];
  rotation?: [number, number, number];
  rotationOffsetY?: number;
  pitch?: number; // Forward charging tilt angle along charging axis in radians
  scale?: number | [number, number, number];
  targetSize?: number;
  dominanceScale?: number; // Live dominance scaling factor (0.78x to 1.32x)
  targetPosX?: number; // Live dynamic push-back X position
}

export const CrystallineCreature: React.FC<CrystallineCreatureProps> = ({
  url,
  variant,
  sentienceMode,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  rotationOffsetY = 0,
  pitch = 0.08,
  scale = 1,
  targetSize = 2.4,
  dominanceScale = 1.0,
  targetPosX,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const primaryLineRefs = useRef<THREE.LineBasicMaterial[]>([]);
  const goldLineRefs = useRef<THREE.LineBasicMaterial[]>([]);

  const { scene } = useGLTF(url);

  // 1. Auto-Bounding-Box Normalization using THREE.Box3
  // Normalizes any exported .glb to uniform targetSize (2.4 units),
  // centers horizontally at (0, 0), and rests feet at y = 0.05
  const normalizedModel = useMemo(() => {
    const clone = scene.clone(true);

    // Initial measurement of raw bounds across all child meshes
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const normScale = targetSize / maxDim;

    // Apply uniform scaling directly to cloned hierarchy
    clone.scale.set(normScale, normScale, normScale);
    clone.updateMatrixWorld(true);

    // Re-compute scaled bounding box
    const scaledBox = new THREE.Box3().setFromObject(clone);
    const center = scaledBox.getCenter(new THREE.Vector3());

    // Offset position so horizontal center (x, z) is at (0, 0)
    // and bottom feet (min.y) rest directly at y = 0.05 on the dais
    clone.position.x = -center.x;
    clone.position.y = -scaledBox.min.y + 0.05;
    clone.position.z = -center.z;
    clone.updateMatrixWorld(true);

    return clone;
  }, [scene, targetSize]);

  const isBull = variant === 'bull';
  const isBullish = sentienceMode === 'BULLISH_PROFIT';
  const isBearish = sentienceMode === 'EXIT_ALERT' || sentienceMode === 'BEARISH_WARNING';

  // Base and active emissive multipliers
  const intensity = isBull
    ? (isBullish ? 1.75 : isBearish ? 0.45 : 1.1)
    : (isBearish ? 1.85 : isBullish ? 0.40 : 1.15);

  // Compute HDR colors for UnrealBloom (toneMapped: false)
  // Upgraded HDR Crimson emissive to Color(4.2, 0.32, 0.28) matching vibrant ruby cut-crystal
  const neonColor = useMemo(() => {
    return isBull
      ? new THREE.Color(0.0, 3.4 * intensity, 1.6 * intensity) // Vibrant Neon Emerald
      : new THREE.Color(4.2 * intensity, 0.32 * intensity, 0.28 * intensity); // Blazing Ruby Crimson
  }, [isBull, intensity]);

  const goldColor = useMemo(() => {
    return new THREE.Color(2.5 * (intensity * 0.7), 1.8 * (intensity * 0.7), 0.55 * (intensity * 0.7));
  }, [intensity]);

  // 2. Holographic Wireframe Edge & Metallic Obsidian setup directly attached to meshes
  // For the red creature (bear): uses 1° threshold angle AND adds a secondary wireframe pass
  // so every single triangle facet shines like cut ruby crystal matching the dense green bull
  useLayoutEffect(() => {
    primaryLineRefs.current = [];
    goldLineRefs.current = [];

    normalizedModel.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        // Layer 1: Shiny Obsidian Metallic Core Material
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#070908'),
          metalness: 0.96,
          roughness: 0.1,
          flatShading: true,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          reflectivity: 0.95,
        });

        // Clean up any existing lines if re-traversing
        const oldLines = mesh.children.filter((c) => c.type === 'LineSegments');
        oldLines.forEach((l) => mesh.remove(l));

        // Layer 2: Extract Facet Edges
        // Right creature uses 1° threshold angle to catch all anatomical creases
        const thresholdAngle = isBull ? 12 : 1;
        const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);

        const primaryMat = new THREE.LineBasicMaterial({
          color: neonColor,
          toneMapped: false,
          transparent: true,
          opacity: 0.94,
          linewidth: 1.3,
        });
        primaryLineRefs.current.push(primaryMat);
        const primaryLines = new THREE.LineSegments(edges, primaryMat);
        mesh.add(primaryLines);

        // For Bear: Secondary full wireframe pass with opacity 0.35 so every triangle facet shines
        if (!isBull) {
          const wireGeo = new THREE.WireframeGeometry(mesh.geometry);
          const wireMat = new THREE.LineBasicMaterial({
            color: neonColor,
            toneMapped: false,
            transparent: true,
            opacity: 0.35,
            linewidth: 1.0,
          });
          primaryLineRefs.current.push(wireMat);
          const wireLines = new THREE.LineSegments(wireGeo, wireMat);
          mesh.add(wireLines);
        }

        // Layer 3: Champagne Gold Rim & Vein Accent
        const goldMat = new THREE.LineBasicMaterial({
          color: goldColor,
          toneMapped: false,
          transparent: true,
          opacity: 0.38,
          linewidth: 1,
        });
        goldLineRefs.current.push(goldMat);
        const goldLines = new THREE.LineSegments(edges, goldMat);
        goldLines.scale.set(1.002, 1.002, 1.002);
        mesh.add(goldLines);
      }
    });
  }, [normalizedModel, isBull]);

  // Update line material colors dynamically on sentiment shift without re-extracting edges
  useEffect(() => {
    primaryLineRefs.current.forEach((mat) => {
      if (mat) mat.color.copy(neonColor);
    });
    goldLineRefs.current.forEach((mat) => {
      if (mat) mat.color.copy(goldColor);
    });
  }, [neonColor, goldColor]);

  // Base Y rotation accounting for model export orientation
  const baseY = (rotation[1] || 0) + (rotationOffsetY || 0);

  // Pitch forward angle along charging axis
  // Bull (facing +X) tilting forward/down is -pitch on Z
  // Bear (facing -X) tilting forward/down is +pitch on Z
  const targetRollZ = isBull ? -pitch : pitch;

  // Base X anchor (fallback to position[0])
  const effectiveBaseX = targetPosX !== undefined ? targetPosX : position[0];

  // Organic Breathing & Dynamic Posture Shift
  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;

    // Smoothly lerp charging forward tilt
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRollZ, 0.05);

    if (isBull) {
      // Natural charging respiratory pulse
      const breathe = Math.sin(t * 1.8) * 0.025;
      groupRef.current.position.y = (position[1] || 0) + breathe;
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, position[2] || 0, 0.05);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, baseY, 0.05);
    } else {
      // Bear aggressive menacing pulse
      const breathe = Math.cos(t * 1.6) * 0.025;
      groupRef.current.position.y = (position[1] || 0) + breathe;
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, position[2] || 0, 0.05);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, baseY, 0.05);
    }
  });

  const s = Array.isArray(scale) ? scale : [scale, scale, scale];
  const initialRotation: [number, number, number] = [
    rotation[0] || 0,
    baseY,
    targetRollZ,
  ];

  return (
    <group
      ref={groupRef}
      position={[effectiveBaseX, position[1] || 0, position[2] || 0]}
      rotation={initialRotation}
      scale={s as [number, number, number]}
    >
      <primitive object={normalizedModel} />
    </group>
  );
};

// Preload models
useGLTF.preload('/models/bull.glb');
useGLTF.preload('/models/bear.glb');

useGLTF.preload('/models/bull.glb');
useGLTF.preload('/models/bear.glb');
