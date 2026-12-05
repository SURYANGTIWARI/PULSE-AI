import React from 'react';

export const GridHorizonPlane: React.FC = () => {
  return (
    <group position={[0, -0.05, 0]}>
      {/* Subtle Gold Grid */}
      <gridHelper
        args={[30, 30, '#D6A344', '#2A2A2A']}
        position={[0, 0, 0]}
      />

      {/* Dark Reflective Obsidian Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color="#101010"
          roughness={0.4}
          metalness={0.9}
        />
      </mesh>
    </group>
  );
};
