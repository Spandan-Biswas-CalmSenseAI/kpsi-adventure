import { useEffect, useRef } from 'react';
import type { GameId } from '../games/markingSchemes';
import type { QualityTier } from '../lib/quality';

interface BasecampAtmosphereProps {
  focusedGame: GameId | null;
  appTheme?: string;
  quality: QualityTier;
  paused?: boolean;
  contained?: boolean;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  shape: 'orb' | 'spark';
  depth: number;
}

const WORLD_THEMES: Record<
  string,
  {
    primary: string;
    secondary: string;
    glowLeft: string;
    glowCenter: string;
    glowRight: string;
    particleMode: 'spark' | 'streak' | 'leaf';
  }
> = {
  saffron: {
    primary: 'rgba(255, 107, 0, 0.92)',
    secondary: 'rgba(250, 204, 21, 0.85)',
    glowLeft: 'rgba(154, 52, 18, 0.45)',
    glowCenter: 'rgba(255, 107, 0, 0.2)',
    glowRight: 'rgba(180, 83, 9, 0.38)',
    particleMode: 'spark',
  },
  monsoon: {
    primary: 'rgba(52, 211, 153, 0.9)',
    secondary: 'rgba(56, 189, 248, 0.8)',
    glowLeft: 'rgba(6, 78, 59, 0.46)',
    glowCenter: 'rgba(52, 211, 153, 0.18)',
    glowRight: 'rgba(15, 118, 110, 0.36)',
    particleMode: 'leaf',
  },
  crimson: {
    primary: 'rgba(244, 63, 94, 0.92)',
    secondary: 'rgba(251, 146, 60, 0.82)',
    glowLeft: 'rgba(136, 19, 55, 0.44)',
    glowCenter: 'rgba(244, 63, 94, 0.18)',
    glowRight: 'rgba(124, 45, 18, 0.36)',
    particleMode: 'streak',
  },
  vapor: {
    primary: 'rgba(168, 85, 247, 0.92)',
    secondary: 'rgba(244, 114, 182, 0.85)',
    glowLeft: 'rgba(88, 28, 135, 0.46)',
    glowCenter: 'rgba(168, 85, 247, 0.2)',
    glowRight: 'rgba(157, 23, 77, 0.38)',
    particleMode: 'spark',
  },
  'gold-vip': {
    primary: 'rgba(250, 204, 21, 0.94)',
    secondary: 'rgba(253, 224, 71, 0.82)',
    glowLeft: 'rgba(113, 63, 18, 0.42)',
    glowCenter: 'rgba(250, 204, 21, 0.18)',
    glowRight: 'rgba(133, 77, 14, 0.36)',
    particleMode: 'spark',
  },
  'kpc-cosmos': {
    primary: 'rgba(232, 121, 249, 0.95)',
    secondary: 'rgba(250, 204, 21, 0.9)',
    glowLeft: 'rgba(112, 26, 117, 0.48)',
    glowCenter: 'rgba(56, 189, 248, 0.22)',
    glowRight: 'rgba(161, 98, 7, 0.4)',
    particleMode: 'spark',
  },
  default: {
    primary: 'rgba(56, 189, 248, 0.85)',
    secondary: 'rgba(250, 204, 21, 0.68)',
    glowLeft: 'rgba(30, 64, 138, 0.42)',
    glowCenter: 'rgba(56, 189, 248, 0.14)',
    glowRight: 'rgba(16, 86, 108, 0.34)',
    particleMode: 'spark',
  },
  'kelu-adventure': {
    primary: 'rgba(250, 204, 21, 0.9)',
    secondary: 'rgba(52, 211, 153, 0.78)',
    glowLeft: 'rgba(22, 101, 68, 0.34)',
    glowCenter: 'rgba(250, 204, 21, 0.16)',
    glowRight: 'rgba(20, 83, 62, 0.32)',
    particleMode: 'spark',
  },
  'sachins-drive': {
    primary: 'rgba(251, 146, 60, 0.92)',
    secondary: 'rgba(56, 189, 248, 0.78)',
    glowLeft: 'rgba(154, 52, 18, 0.3)',
    glowCenter: 'rgba(251, 146, 60, 0.15)',
    glowRight: 'rgba(37, 99, 235, 0.32)',
    particleMode: 'streak',
  },
  'hanish-trees': {
    primary: 'rgba(52, 211, 153, 0.9)',
    secondary: 'rgba(125, 211, 252, 0.78)',
    glowLeft: 'rgba(17, 94, 89, 0.34)',
    glowCenter: 'rgba(52, 211, 153, 0.16)',
    glowRight: 'rgba(49, 46, 129, 0.3)',
    particleMode: 'leaf',
  },
  'atharva-mendhak': {
    primary: 'rgba(132, 204, 22, 0.9)',
    secondary: 'rgba(250, 204, 21, 0.76)',
    glowLeft: 'rgba(20, 83, 45, 0.36)',
    glowCenter: 'rgba(132, 204, 22, 0.16)',
    glowRight: 'rgba(15, 118, 110, 0.34)',
    particleMode: 'leaf',
  },
  'rudra-maid': {
    primary: 'rgba(244, 114, 182, 0.9)',
    secondary: 'rgba(250, 204, 21, 0.78)',
    glowLeft: 'rgba(112, 26, 117, 0.35)',
    glowCenter: 'rgba(244, 114, 182, 0.16)',
    glowRight: 'rgba(88, 28, 135, 0.34)',
    particleMode: 'spark',
  },
  'modi-chaiwala': {
    primary: 'rgba(245, 158, 11, 0.92)',
    secondary: 'rgba(132, 204, 22, 0.8)',
    glowLeft: 'rgba(124, 45, 18, 0.36)',
    glowCenter: 'rgba(245, 158, 11, 0.16)',
    glowRight: 'rgba(54, 83, 20, 0.34)',
    particleMode: 'spark',
  },
  'vivek-exercise': {
    primary: 'rgba(34, 211, 238, 0.92)',
    secondary: 'rgba(250, 204, 21, 0.8)',
    glowLeft: 'rgba(14, 116, 144, 0.38)',
    glowCenter: 'rgba(34, 211, 238, 0.18)',
    glowRight: 'rgba(16, 185, 129, 0.32)',
    particleMode: 'streak',
  },
  'tanishq-andhbhakt': {
    primary: 'rgba(255, 107, 0, 0.94)',
    secondary: 'rgba(250, 204, 21, 0.84)',
    glowLeft: 'rgba(154, 52, 18, 0.42)',
    glowCenter: 'rgba(255, 107, 0, 0.2)',
    glowRight: 'rgba(180, 83, 9, 0.36)',
    particleMode: 'spark',
  },
  'spandan-coder': {
    primary: 'rgba(168, 85, 247, 0.92)',
    secondary: 'rgba(56, 189, 248, 0.82)',
    glowLeft: 'rgba(88, 28, 135, 0.38)',
    glowCenter: 'rgba(168, 85, 247, 0.18)',
    glowRight: 'rgba(30, 64, 175, 0.34)',
    particleMode: 'spark',
  },
};

const QUALITY_PARTICLE_COUNT: Record<QualityTier, number> = {
  potato: 0,
  low: 18,
  medium: 32,
  high: 48,
  xhigh: 68,
};

export function BasecampAtmosphere({
  focusedGame,
  appTheme = 'default',
  quality,
  paused = false,
  contained = false,
}: BasecampAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const focusedRef = useRef<GameId | null>(focusedGame);
  const appThemeRef = useRef<string>(appTheme);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.35,
    active: false,
  });

  useEffect(() => {
    focusedRef.current = focusedGame;
  }, [focusedGame]);

  useEffect(() => {
    appThemeRef.current = appTheme;
  }, [appTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const count = paused ? 0 : QUALITY_PARTICLE_COUNT[quality];
    if (count === 0) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, quality === 'xhigh' ? 2 : 1.25);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles: AmbientParticle[] = Array.from({ length: count }, (_, i) => {
      const depth = 0.45 + Math.random() * 0.9;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 20 * depth,
        vy: (-8 - Math.random() * 18) * depth,
        size: (1.2 + Math.random() * 2.2) * depth,
        phase: i * 0.63 + Math.random() * Math.PI * 2,
        shape: i % 4 === 0 ? 'spark' : 'orb',
        depth,
      };
    });

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX / Math.max(1, width);
      pointerRef.current.y = e.clientY / Math.max(1, height);
      pointerRef.current.active = true;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const theme =
        WORLD_THEMES[focusedRef.current ?? appThemeRef.current] ?? WORLD_THEMES.default;
      const mode = theme.particleMode;
      const px = pointerRef.current.x * width;
      const py = pointerRef.current.y * height;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += dt * (1.35 + p.depth * 0.55);

        if (mode === 'streak') {
          p.x += (110 + p.size * 36) * dt;
          p.y += (p.vy * 0.14 + Math.sin(p.phase) * 5) * dt;
        } else if (mode === 'leaf') {
          p.x += Math.sin(p.phase * 1.05) * 24 * dt;
          p.y += p.vy * 0.85 * dt;
        } else {
          p.x += (p.vx * 0.45 + Math.cos(p.phase * 0.85) * 14) * dt;
          p.y += p.vy * 0.62 * dt;
        }

        if (pointerRef.current.active) {
          const dx = p.x - px;
          const dy = p.y - py;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 28000) {
            const force = (1 - distSq / 28000) * 32 * dt;
            const dist = Math.sqrt(distSq);
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force;
          }
        }

        if (p.x > width + 40) p.x = -30;
        if (p.x < -40) p.x = width + 30;
        if (p.y < -30) p.y = height + 20;
        if (p.y > height + 30) p.y = -20;

        const twinkle = 0.22 + 0.56 * (0.5 + 0.5 * Math.sin(p.phase * 1.45));
        const fillColor = i % 2 === 0 ? theme.primary : theme.secondary;

        ctx.save();
        ctx.globalAlpha = twinkle;

        if (mode === 'streak') {
          const streakLen = 20 + p.size * 11;
          const grad = ctx.createLinearGradient(p.x - streakLen, p.y, p.x, p.y);
          grad.addColorStop(0, 'rgba(251,146,60,0)');
          grad.addColorStop(1, fillColor);
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(1.2, p.size * 0.68);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - streakLen, p.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else if (mode === 'leaf' && i % 3 === 0) {
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase) * 0.7);
          ctx.fillStyle = fillColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 2.1, p.size * 0.9, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'spark') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.phase * 0.35);
          ctx.fillStyle = fillColor;
          const r = p.size * 1.65;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.45, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.45, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          if (quality === 'high' || quality === 'xhigh') {
            ctx.fillStyle = fillColor;
            ctx.globalAlpha = twinkle * 0.22;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 3.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = twinkle;
          }
          ctx.fillStyle = fillColor;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [quality, paused]);

  const theme = WORLD_THEMES[focusedGame ?? appTheme] ?? WORLD_THEMES.default;

  if (quality === 'potato') {
    if (contained) return null;
    return (
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-[#080E1C]"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={`pointer-events-none ${contained ? 'absolute' : 'fixed'} inset-0 z-0 overflow-hidden ${
        contained ? 'bg-transparent' : 'bg-[#080E1C]'
      }`}
      aria-hidden="true"
    >
      <div
        className="absolute -top-[20%] -left-[14%] w-[78vw] h-[72vh] rounded-full transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 40% 45%, ${theme.glowLeft}, rgba(17, 29, 58, 0.35) 48%, transparent 72%)`,
        }}
      />
      <div
        className="absolute top-[12%] left-[22%] w-[68vw] h-[64vh] rounded-full transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${theme.glowCenter}, rgba(20, 35, 68, 0.25) 44%, transparent 70%)`,
        }}
      />
      <div
        className="absolute -bottom-[22%] -right-[12%] w-[74vw] h-[72vh] rounded-full transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 60% 55%, ${theme.glowRight}, rgba(13, 25, 48, 0.35) 50%, transparent 72%)`,
        }}
      />

      {quality !== 'low' && <div className="kpsi-arcade-grid absolute inset-0 opacity-35" />}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
