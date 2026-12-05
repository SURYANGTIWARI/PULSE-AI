import React, { useEffect, useRef, useState } from 'react';

interface SmokeRevealOverlayProps {
  durationMs?: number;
  onComplete?: () => void;
}

interface SmokeTendril {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  rotation: number;
  vRot: number;
  colorType: 'obsidian' | 'charcoal' | 'gold' | 'ivory';
}

export const SmokeRevealOverlay: React.FC<SmokeRevealOverlayProps> = ({
  durationMs = 1800,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Generate organic smoke tendril puffs
    const tendrilCount = 55;
    const tendrils: SmokeTendril[] = [];
    const centerX = width / 2;
    const centerY = height / 2;

    for (let i = 0; i < tendrilCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 2.4;
      const dist = Math.random() * (Math.min(width, height) * 0.35);

      const colorRoll = Math.random();
      const colorType: SmokeTendril['colorType'] =
        colorRoll < 0.65 ? 'obsidian' : colorRoll < 0.85 ? 'charcoal' : colorRoll < 0.95 ? 'gold' : 'ivory';

      tendrils.push({
        x: centerX + Math.cos(angle) * dist,
        y: centerY + Math.sin(angle) * dist,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 0.8,
        vy: Math.sin(angle) * speed + (Math.random() - 0.5) * 0.8,
        radius: 80 + Math.random() * 160,
        maxRadius: 240 + Math.random() * 280,
        alpha: 0.85 + Math.random() * 0.15,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.02,
        colorType,
      });
    }

    const render = (now: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = now;
      }

      const elapsed = now - startTimeRef.current;
      const progress = Math.min(1, elapsed / durationMs);

      // Smooth ease-out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 2.5);

      // Clear with progressive reveal
      ctx.clearRect(0, 0, width, height);

      // Overall overlay curtain fade
      const curtainOpacity = Math.max(0, 1 - Math.pow(progress, 1.8));

      // Draw dark background base layer that dissolves
      ctx.fillStyle = `rgba(10, 10, 10, ${curtainOpacity * 0.98})`;
      ctx.fillRect(0, 0, width, height);

      // Draw turbulent smoke tendrils
      tendrils.forEach((t, i) => {
        // Expand outwards with slight curl noise
        t.x += t.vx * (1 + easeProgress * 1.5);
        t.y += t.vy * (1 + easeProgress * 1.5);
        t.rotation += t.vRot;

        const currentRadius = t.radius + (t.maxRadius - t.radius) * easeProgress;
        const fadeMultiplier = Math.max(0, 1 - easeProgress * 1.25);
        const currentAlpha = t.alpha * fadeMultiplier;

        if (currentAlpha <= 0.01) return;

        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.rotation);

        const grad = ctx.createRadialGradient(0, 0, currentRadius * 0.1, 0, 0, currentRadius);

        if (t.colorType === 'obsidian') {
          grad.addColorStop(0, `rgba(8, 8, 8, ${currentAlpha * 0.95})`);
          grad.addColorStop(0.5, `rgba(16, 16, 16, ${currentAlpha * 0.7})`);
          grad.addColorStop(1, 'rgba(16, 16, 16, 0)');
        } else if (t.colorType === 'charcoal') {
          grad.addColorStop(0, `rgba(26, 26, 26, ${currentAlpha * 0.85})`);
          grad.addColorStop(0.6, `rgba(18, 18, 18, ${currentAlpha * 0.5})`);
          grad.addColorStop(1, 'rgba(18, 18, 18, 0)');
        } else if (t.colorType === 'gold') {
          grad.addColorStop(0, `rgba(214, 163, 68, ${currentAlpha * 0.35})`);
          grad.addColorStop(0.4, `rgba(180, 130, 45, ${currentAlpha * 0.18})`);
          grad.addColorStop(1, 'rgba(214, 163, 68, 0)');
        } else {
          // ivory filament rim
          grad.addColorStop(0, `rgba(240, 235, 220, ${currentAlpha * 0.22})`);
          grad.addColorStop(0.5, `rgba(180, 175, 160, ${currentAlpha * 0.1})`);
          grad.addColorStop(1, 'rgba(240, 235, 220, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (progress < 1) {
        animId = requestAnimationFrame(render);
      } else {
        setIsFinished(true);
        if (onComplete) onComplete();
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [durationMs, onComplete]);

  if (isFinished) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-50 pointer-events-none select-none transition-opacity duration-500"
      style={{ opacity: 1 }}
    />
  );
};
