import React, { useEffect, useRef } from 'react';

interface GoldCubesOverlayProps {
  paused?: boolean;
  count?: number;
}

interface CubeParticle {
  x: number;
  y: number;
  z: number;
  size: number;
  vy: number;
  vxPhase: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
}

const CUBE_VERTS: [number, number, number][] = [
  [-0.5, -0.5, -0.5],
  [0.5, -0.5, -0.5],
  [0.5, 0.5, -0.5],
  [-0.5, 0.5, -0.5],
  [-0.5, -0.5, 0.5],
  [0.5, -0.5, 0.5],
  [0.5, 0.5, 0.5],
  [-0.5, 0.5, 0.5],
];

const CUBE_FACES: [number, number, number, number][] = [
  [0, 3, 2, 1], // back
  [4, 5, 6, 7], // front
  [0, 1, 5, 4], // top/bottom
  [2, 3, 7, 6],
  [1, 2, 6, 5],
  [3, 0, 4, 7],
];

/**
 * Lightweight 2D-canvas 3D-projected floating champagne-gold cubes for Page 1.
 * Keeps Page 1 visually crisp inside its own opaque z-20 stacking context
 * without requiring a second WebGL context.
 */
export const GoldCubesOverlay: React.FC<GoldCubesOverlayProps> = ({
  paused = false,
  count = 80,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef<boolean>(paused);
  const rafIdRef = useRef<number | null>(null);
  const drawFrameRef = useRef<((now: number) => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    } else if (rafIdRef.current === null && drawFrameRef.current) {
      rafIdRef.current = requestAnimationFrame(drawFrameRef.current);
    }
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const particles: CubeParticle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      z: 0.45 + Math.random() * 0.75,
      size: 6 + Math.random() * 8.5,
      vy: 0.22 + Math.random() * 0.34,
      vxPhase: i * 0.7 + Math.random() * Math.PI * 2,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 0.022,
      vry: (Math.random() - 0.5) * 0.022,
      vrz: (Math.random() - 0.5) * 0.022,
    }));

    const lx = 0.28;
    const ly = -0.78;
    const lz = 0.56;

    const projected: [number, number, number][] = Array.from({ length: 8 }, () => [0, 0, 0]);

    const renderFrame = (now: number) => {
      if (pausedRef.current) {
        rafIdRef.current = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.y -= p.vy * p.z;
          p.x += Math.sin(t * 0.55 + p.vxPhase) * 0.16;
          p.rx += p.vrx;
          p.ry += p.vry;
          p.rz += p.vrz;

          if (p.y < -24) {
            p.y = height + 24;
            p.x = Math.random() * width;
          }
        }

        const cx = Math.cos(p.rx);
        const sx = Math.sin(p.rx);
        const cy = Math.cos(p.ry);
        const sy = Math.sin(p.ry);
        const cz = Math.cos(p.rz);
        const sz = Math.sin(p.rz);
        const scale = p.size * p.z;

        for (let v = 0; v < 8; v++) {
          const [vx0, vy0, vz0] = CUBE_VERTS[v];
          // Rotate X
          const y1 = vy0 * cx - vz0 * sx;
          const z1 = vy0 * sx + vz0 * cx;
          // Rotate Y
          const x2 = vx0 * cy + z1 * sy;
          const z2 = -vx0 * sy + z1 * cy;
          // Rotate Z
          const x3 = x2 * cz - y1 * sz;
          const y3 = x2 * sz + y1 * cz;

          projected[v][0] = p.x + x3 * scale;
          projected[v][1] = p.y + y3 * scale;
          projected[v][2] = z2;
        }

        for (let f = 0; f < 6; f++) {
          const [i0, i1, i2, i3] = CUBE_FACES[f];
          const p0 = projected[i0];
          const p1 = projected[i1];
          const p2 = projected[i2];
          const p3 = projected[i3];

          const ax = p1[0] - p0[0];
          const ay = p1[1] - p0[1];
          const az = p1[2] - p0[2];
          const bx = p2[0] - p0[0];
          const by = p2[1] - p0[1];
          const bz = p2[2] - p0[2];

          // Screen-space 2D cross product z for front-face culling
          const nz2d = ax * by - ay * bx;
          if (nz2d <= 0) continue;

          // Approximate 3D face normal for metallic directional lighting
          const nx = ay * bz - az * by;
          const ny = az * bx - ax * bz;
          const nz = nz2d;
          const invLen = 1 / (Math.hypot(nx, ny, nz) || 1);
          const dot = Math.max(-1, Math.min(1, (nx * lx + ny * ly + nz * lz) * invLen));
          const shade = Math.max(0.15, Math.min(1, 0.55 + dot * 0.45));

          const r = Math.round(135 + shade * 112);
          const g = Math.round(92 + shade * 116);
          const b = Math.round(24 + shade * 92);

          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.72 + p.z * 0.2).toFixed(2)})`;
          ctx.fill();

          if (shade > 0.72) {
            ctx.strokeStyle = 'rgba(255, 240, 190, 0.35)';
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }

      drawFrameRef.current = renderFrame;
      if (!pausedRef.current && !prefersReducedMotion) {
        rafIdRef.current = requestAnimationFrame(renderFrame);
      }
    };

    drawFrameRef.current = renderFrame;
    if (!pausedRef.current) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [count]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
};
