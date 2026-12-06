import { useEffect, useRef, useState } from 'react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteBursts, type RemoteBurst } from '../../lib/multiplayerCanvas';

interface HanishTree {
  index: number;
  label: string;
  x: number;
  baseY: number;
  hp: number;
  maxHp: number;
  growth: number;
  bloomReady: boolean;
  alive: boolean;
  bounce: number;
  shoutTimer: number;
  leafTint: string;
}

interface SunOrb {
  id: number;
  x: number;
  y: number;
  vy: number;
  r: number;
  targetTree: number;
  kind: 'sun' | 'rain';
  collected: boolean;
}

interface AtharvaBat {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  targetTree: number;
  swatted: boolean;
  wobble: number;
  flapSpeed: number;
  fastVariant: boolean;
}

interface LeafParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface ShoutBubble {
  x: number;
  y: number;
  text: string;
  scale: number;
  life: number;
  color: string;
}

const TREE_PROFILES = [
  { label: 'Sprout Hanish', x: 150, tint: '#34D399' },
  { label: 'Tall Hanish', x: 325, tint: '#2FB37B' },
  { label: 'Wise Hanish', x: 500, tint: '#10B981' },
  { label: 'Golden Hanish', x: 675, tint: '#65A30D' },
  { label: 'Chill Hanish', x: 850, tint: '#22C55E' },
];

const WAVE_DURATION_SEC = 18;
const MAX_LEAVES = 110;

export function HanishTreesGame({
  phase,
  quality,
  runKey,
  multiplayer,
  onGameOver,
  finishRunRef,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const qualityRef = useRef(quality);
  const multiplayerRef = useRef(multiplayer);
  const onGameOverRef = useRef(onGameOver);

  phaseRef.current = phase;
  qualityRef.current = quality;
  multiplayerRef.current = multiplayer;
  onGameOverRef.current = onGameOver;

  const [hud, setHud] = useState({
    blooms: 0,
    batsSwatted: 0,
    wave: 1,
    waveTimeLeft: WAVE_DURATION_SEC,
    waveProgressPct: 100,
    batSpeedPct: 100,
    aliveTrees: 5,
    combo: 0,
    kuhhPreview: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const WORLD_W = 1000;
    const WORLD_H = 600;
    const GROUND_Y = 480;

    const trees: HanishTree[] = TREE_PROFILES.map((p, idx) => ({
      index: idx,
      label: p.label,
      x: p.x,
      baseY: GROUND_Y + (idx % 2 === 0 ? 12 : -8),
      hp: 100,
      maxHp: 100,
      growth: 35 + idx * 10,
      bloomReady: false,
      alive: true,
      bounce: 0,
      shoutTimer: 0,
      leafTint: p.tint,
    }));

    const orbs: SunOrb[] = [];
    const bats: AtharvaBat[] = [];
    const shouts: ShoutBubble[] = [];
    const tapRipples: { x: number; y: number; r: number; color: string; life: number }[] = [];

    const groveFireflies = Array.from({ length: 20 }, (_, i) => ({
      x: (i * 157 + 60) % WORLD_W,
      y: 190 + ((i * 73) % 300),
      r: 1.8 + (i % 3) * 0.9,
      phase: i * 1.1,
    }));

    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 197 + 43) % WORLD_W,
      y: 22 + ((i * 89) % 210),
      r: 0.9 + (i % 3) * 0.65,
      phase: i * 0.85,
    }));

    const leaves: LeafParticle[] = Array.from({ length: MAX_LEAVES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      color: '#F5C84B',
      size: 5,
    }));

    const emitLeaves = (x: number, y: number, color: string, count: number, speed = 220) => {
      const q = getQualityConfig(qualityRef.current);
      const total = Math.round(count * q.particleScale);
      if (total <= 0) return;
      let made = 0;
      for (let i = 0; i < MAX_LEAVES && made < total; i++) {
        if (!leaves[i].active) {
          const ang = Math.random() * Math.PI * 2;
          const mag = speed * (0.35 + Math.random() * 0.85);
          leaves[i].active = true;
          leaves[i].x = x;
          leaves[i].y = y;
          leaves[i].vx = Math.cos(ang) * mag;
          leaves[i].vy = Math.sin(ang) * mag - 90;
          leaves[i].life = 0.5 + Math.random() * 0.35;
          leaves[i].maxLife = leaves[i].life;
          leaves[i].color = color;
          leaves[i].size = 4 + Math.random() * 5;
          made++;
        }
      }
    };

    let nextEntityId = 1;
    let blooms = 0;
    let batsSwatted = 0;
    let combo = 0;
    let maxCombo = 0;
    let comboTimer = 0;
    let wave = 1;
    let waveTimer = WAVE_DURATION_SEC;
    let wavesCleared = 0;
    let orbSpawnTimer = 0.6;
    let batSpawnTimer = 1.9;
    let shake = 0;
    let elapsed = 0;
    let ended = false;
    let hudTick = 0;

    let viewScale = 1;
    let viewOffsetX = 0;
    let viewOffsetY = 0;

    const triggerHanishScream = (
      x: number,
      y: number,
      intensity: 'normal' | 'big' | 'mega' = 'normal',
      customLabel?: string,
    ) => {
      soundEngine.screamHanish(intensity);
      const text =
        customLabel ||
        (intensity === 'mega'
          ? 'MEGA HANISH!!'
          : intensity === 'big'
            ? 'HANISH!!'
            : 'HANISH!');
      shouts.push({
        x,
        y,
        text,
        scale: intensity === 'mega' ? 1.52 : intensity === 'big' ? 1.24 : 1.0,
        life: 0.95,
        color: intensity === 'mega' ? '#FDE047' : intensity === 'big' ? '#FACC15' : '#A7F3D0',
      });
    };

    const harvestTree = (tree: HanishTree) => {
      if (!tree.alive) return;
      if (tree.bloomReady) {
        tree.bloomReady = false;
        tree.growth = 15;
        tree.hp = Math.min(tree.maxHp, tree.hp + 15);
        tree.bounce = 1.0;
        tree.shoutTimer = 0.8;
        blooms++;
        combo++;
        comboTimer = 4.2;
        if (combo > maxCombo) maxCombo = combo;
        shake = combo >= 4 ? 10 : 6;
        const level = combo >= 5 ? 'mega' : 'big';
        triggerHanishScream(
          tree.x,
          tree.baseY - 175,
          level,
          combo >= 3 ? `HANISH!! x${combo}` : 'HANISH BLOOM!!',
        );
        tapRipples.push({ x: tree.x, y: tree.baseY - 120, r: 22, color: '#FDE047', life: 0.45 });
        emitLeaves(tree.x, tree.baseY - 125, '#FDE047', 20, 290);
        emitLeaves(tree.x, tree.baseY - 125, tree.leafTint, 12, 230);
      } else {
        tree.growth = Math.min(100, tree.growth + 14);
        tree.bounce = 0.65;
        tree.shoutTimer = 0.55;
        if (tree.growth >= 100) {
          tree.bloomReady = true;
          soundEngine.playBloomChord();
        }
        triggerHanishScream(tree.x, tree.baseY - 150, 'normal', 'HANISH!');
        emitLeaves(tree.x, tree.baseY - 110, tree.leafTint, 8, 170);
      }
    };

    const getAliveTrees = () => trees.filter((t) => t.alive);

    let localActionSeq = 0;
    let lastRemoteActionSeq = 0;
    const remoteBursts: RemoteBurst[] = [];

    const handleWorldTap = (wx: number, wy: number) => {
      if (phaseRef.current !== 'PLAYING' || ended) return;
      tapRipples.push({ x: wx, y: wy, r: 8, color: 'rgba(110, 231, 183, 0.75)', life: 0.34 });
      localActionSeq += 1;
      multiplayerRef.current?.sendState({
        action: 'click',
        actionX: wx / WORLD_W,
        actionY: wy / WORLD_H,
        actionSeq: localActionSeq,
      });
      // Extra forgiveness when the grove is scaled down on narrow portrait phones
      const touchBonus = Math.min(34, Math.max(0, (1 - viewScale) * 42));

      // Priority 1: Swat incoming Atharva bats (generous tap radius for faster waves!)
      for (const b of bats) {
        if (!b.swatted && Math.hypot(wx - b.x, wy - b.y) < b.r + 44 + touchBonus) {
          b.swatted = true;
          batsSwatted++;
          combo++;
          comboTimer = 4.0;
          if (combo > maxCombo) maxCombo = combo;
          shake = 5;
          triggerHanishScream(b.x, b.y - 22, combo >= 4 ? 'big' : 'normal', 'ATHARVA SWATTED!');
          emitLeaves(b.x, b.y, '#FB7185', 16, 260);
          return;
        }
      }

      // Priority 2: Catch Sun & Rain orbs
      for (const o of orbs) {
        if (!o.collected && Math.hypot(wx - o.x, wy - o.y) < o.r + 38 + touchBonus) {
          o.collected = true;
          const t = trees[o.targetTree];
          if (t && t.alive) {
            t.growth = Math.min(100, t.growth + 36);
            if (o.kind === 'rain') t.hp = Math.min(t.maxHp, t.hp + 18);
            t.bounce = 0.75;
            t.shoutTimer = 0.6;
            if (t.growth >= 100 && !t.bloomReady) {
              t.bloomReady = true;
              soundEngine.playBloomChord();
            }
          }
          triggerHanishScream(o.x, o.y - 16, 'normal', 'HANISH!');
          emitLeaves(o.x, o.y, o.kind === 'sun' ? '#FDE047' : '#38BDF8', 10, 190);
          return;
        }
      }

      // Priority 3: Harvest / boost Hanish trees
      for (const t of trees) {
        if (!t.alive) continue;
        if (Math.abs(wx - t.x) < 68 + touchBonus * 0.45 && wy > t.baseY - 205 && wy < t.baseY + 35) {
          harvestTree(t);
          return;
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / Math.max(1, rect.width);
      const px = (e.clientX - rect.left) * dpr;
      const py = (e.clientY - rect.top) * dpr;
      const wx = (px - viewOffsetX) / viewScale;
      const wy = (py - viewOffsetY) / viewScale;
      handleWorldTap(wx, wy);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING' || ended) return;
      if (e.key >= '1' && e.key <= '5') {
        const idx = Number(e.key) - 1;
        if (trees[idx]) harvestTree(trees[idx]);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    const resizeCanvas = () => {
      const q = getQualityConfig(qualityRef.current);
      const dpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const finishRun = () => {
      if (ended) return;
      ended = true;
      const kuhhPoints = MARKING_SCHEMES['hanish-trees'].computeKuhhPoints({
        blooms,
        maxCombo,
        beetlesSwatted: batsSwatted,
        wavesCleared,
      });
      onGameOverRef.current({
        gameId: 'hanish-trees',
        rawScore: blooms * 120 + batsSwatted * 45 + wavesCleared * 200,
        kuhhPoints,
        summaryMetric: `${blooms} Hanish Blooms · ${batsSwatted} Atharvas · Wave ${wave}`,
        breakdown: [
          { label: 'Hanish Blooms', value: `${blooms}` },
          { label: 'Max Scream Combo', value: `${maxCombo}x` },
          { label: 'Atharvas Swatted', value: `${batsSwatted}` },
          { label: 'Waves Survived', value: `${wavesCleared}` },
        ],
        metrics: {
          blooms,
          maxCombo,
          beetlesSwatted: batsSwatted,
          wavesCleared,
        },
      });
    };

    // Helper: draw animated swooping Atharva bat
    const drawAtharvaBat = (b: AtharvaBat) => {
      const flap = Math.sin(elapsed * b.flapSpeed + b.wobble);
      const wingTipY = flap * 16 - 4;
      const facing = b.vx >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(facing, 1);

      // Wing membrane glow for faster higher-wave bats
      if (b.fastVariant) {
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
        aura.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
        aura.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();
      }

      const wingFill = b.fastVariant ? '#4C1D4F' : '#1E1B3A';
      const wingStroke = b.fastVariant ? '#FB7185' : '#6366F1';

      // Left scalloped bat wing
      ctx.fillStyle = wingFill;
      ctx.strokeStyle = wingStroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.quadraticCurveTo(-18, -16 + wingTipY * 0.5, -32, wingTipY);
      ctx.quadraticCurveTo(-22, 6 + wingTipY * 0.3, -15, 7);
      ctx.quadraticCurveTo(-10, 4, -5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right scalloped bat wing
      ctx.beginPath();
      ctx.moveTo(4, -2);
      ctx.quadraticCurveTo(18, -16 + wingTipY * 0.5, 32, wingTipY);
      ctx.quadraticCurveTo(22, 6 + wingTipY * 0.3, 15, 7);
      ctx.quadraticCurveTo(10, 4, 5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Furry bat body & pointed ears
      ctx.fillStyle = b.fastVariant ? '#3B0764' : '#0F172A';
      ctx.beginPath();
      ctx.ellipse(0, 1, 10.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.beginPath();
      ctx.moveTo(-7, -7);
      ctx.lineTo(-10, -17);
      ctx.lineTo(-2, -10);
      ctx.moveTo(7, -7);
      ctx.lineTo(10, -17);
      ctx.lineTo(2, -10);
      ctx.fill();

      // Glowing nocturnal eyes & tiny fangs
      ctx.fillStyle = b.fastVariant ? '#FDE047' : '#FB7185';
      ctx.beginPath();
      ctx.arc(-3.5, -2, 2.2, 0, Math.PI * 2);
      ctx.arc(3.5, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(-3, 4);
      ctx.lineTo(-2, 7.5);
      ctx.lineTo(-1, 4);
      ctx.moveTo(1, 4);
      ctx.lineTo(2, 7.5);
      ctx.lineTo(3, 4);
      ctx.fill();

      ctx.restore();

      // Crisp "Atharva" nameplate directly above every bat!
      ctx.save();
      ctx.font = '800 11.5px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const pillW = 58;
      const pillY = b.y - b.r - 18;
      ctx.fillStyle = 'rgba(11, 17, 28, 0.84)';
      ctx.beginPath();
      ctx.roundRect(b.x - pillW / 2, pillY, pillW, 17, 7);
      ctx.fill();
      ctx.strokeStyle = b.fastVariant ? '#FB7185' : '#F472B6';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFE4E6';
      ctx.fillText('Atharva', b.x, pillY + 12.2);
      ctx.restore();
    };

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      rafId = requestAnimationFrame(step);
      resizeCanvas();

      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(rawDt, 0.05);

      if (phaseRef.current === 'PLAYING' && !ended) {
        elapsed += dt;
        if (shake > 0) shake = Math.max(0, shake - dt * 26);
        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) combo = 0;
        }

        const alive = getAliveTrees();
        if (alive.length === 0) {
          finishRun();
        } else {
          // Wave countdown timer
          waveTimer -= dt;
          if (waveTimer <= 0) {
            wavesCleared++;
            wave++;
            waveTimer = WAVE_DURATION_SEC;
            for (const t of alive) {
              t.hp = Math.min(t.maxHp, t.hp + 18);
            }
            triggerHanishScream(WORLD_W / 2, 155, 'mega', `WAVE ${wave} · FASTER BATS!!`);
            emitLeaves(WORLD_W / 2, 190, '#FACC15', 26, 310);
          }

          orbSpawnTimer -= dt;
          if (orbSpawnTimer <= 0) {
            const target = alive[Math.floor(Math.random() * alive.length)];
            orbs.push({
              id: nextEntityId++,
              x: target.x + (Math.random() - 0.5) * 90,
              y: -25,
              vy: 96 + Math.random() * 44 + (wave - 1) * 8,
              r: 21,
              targetTree: target.index,
              kind: Math.random() > 0.3 ? 'sun' : 'rain',
              collected: false,
            });
            orbSpawnTimer = Math.max(0.6, 1.32 - (wave - 1) * 0.06);
          }

          // Bats get noticeably faster with EVERY wave!
          batSpawnTimer -= dt;
          if (batSpawnTimer <= 0) {
            const target = alive[Math.floor(Math.random() * alive.length)];
            const fromLeft = Math.random() > 0.5;
            const startX = fromLeft ? -34 : WORLD_W + 34;
            const startY = 72 + Math.random() * 215;
            const dx = target.x - startX;
            const dy = target.baseY - 96 - startY;
            const len = Math.max(1, Math.hypot(dx, dy));

            // Steep, exhilarating speed ramp every wave (+34 px/s per wave)
            const waveBaseSpeed = 118 + (wave - 1) * 34;
            const fastVariant = wave >= 3 && Math.random() > 0.45;
            const speed = waveBaseSpeed + Math.random() * 26 + (fastVariant ? 28 : 0);

            bats.push({
              id: nextEntityId++,
              x: startX,
              y: startY,
              vx: (dx / len) * speed,
              vy: (dy / len) * speed,
              r: 23,
              targetTree: target.index,
              swatted: false,
              wobble: Math.random() * Math.PI * 2,
              flapSpeed: 13 + Math.min(14, (wave - 1) * 1.6) + (fastVariant ? 3 : 0),
              fastVariant,
            });
            batSpawnTimer = Math.max(0.54, 1.92 - (wave - 1) * 0.16);
          }

          for (const t of trees) {
            if (!t.alive) continue;
            t.bounce = Math.max(0, t.bounce - dt * 3.5);
            t.shoutTimer = Math.max(0, t.shoutTimer - dt);
            if (!t.bloomReady) {
              t.growth = Math.min(100, t.growth + dt * 5.4);
              if (t.growth >= 100) {
                t.bloomReady = true;
                soundEngine.playBloomChord();
              }
            }
          }

          for (let i = orbs.length - 1; i >= 0; i--) {
            const o = orbs[i];
            o.y += o.vy * dt;
            const target = trees[o.targetTree];
            if (!o.collected && target && target.alive && o.y >= target.baseY - 105) {
              o.collected = true;
              target.growth = Math.min(100, target.growth + 18);
              if (o.kind === 'rain') target.hp = Math.min(target.maxHp, target.hp + 10);
              target.bounce = 0.45;
              if (target.growth >= 100 && !target.bloomReady) {
                target.bloomReady = true;
                soundEngine.playBloomChord();
              }
              emitLeaves(target.x, target.baseY - 110, o.kind === 'sun' ? '#FDE047' : '#38BDF8', 6, 130);
            }
            if (o.collected || o.y > WORLD_H + 40) orbs.splice(i, 1);
          }

          for (let i = bats.length - 1; i >= 0; i--) {
            const b = bats[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt + Math.sin(elapsed * 8.5 + b.wobble) * 24 * dt;
            const target = trees[b.targetTree];
            if (!b.swatted && target && target.alive) {
              if (Math.hypot(b.x - target.x, b.y - (target.baseY - 92)) < 46) {
                b.swatted = true;
                target.hp = Math.max(0, target.hp - 26);
                target.bounce = 0.8;
                combo = 0;
                shake = 9;
                soundEngine.playHit();
                emitLeaves(target.x, target.baseY - 92, '#FB7185', 14, 210);
                shouts.push({
                  x: target.x,
                  y: target.baseY - 155,
                  text: 'OUCH HANISH!',
                  scale: 1.0,
                  life: 0.85,
                  color: '#FB7185',
                });
                if (target.hp <= 0) {
                  target.alive = false;
                  target.bloomReady = false;
                }
              }
            }
            if (b.swatted || b.x < -90 || b.x > WORLD_W + 90 || b.y > WORLD_H + 90) {
              bats.splice(i, 1);
            }
          }

          for (let i = 0; i < MAX_LEAVES; i++) {
            const p = leaves[i];
            if (!p.active) continue;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 320 * dt;
            p.life -= dt;
            if (p.life <= 0) p.active = false;
          }
          for (let i = shouts.length - 1; i >= 0; i--) {
            shouts[i].y -= 52 * dt;
            shouts[i].life -= dt;
            if (shouts[i].life <= 0) shouts.splice(i, 1);
          }
          for (let i = tapRipples.length - 1; i >= 0; i--) {
            tapRipples[i].r += 160 * dt;
            tapRipples[i].life -= dt;
            if (tapRipples[i].life <= 0) tapRipples.splice(i, 1);
          }

          hudTick += dt;
          if (hudTick >= 0.1) {
            hudTick = 0;
            const kuhhPreview = MARKING_SCHEMES['hanish-trees'].computeKuhhPoints({
              blooms,
              maxCombo,
              beetlesSwatted: batsSwatted,
              wavesCleared,
            });
            setHud({
              blooms,
              batsSwatted,
              wave,
              waveTimeLeft: Math.max(0, waveTimer),
              waveProgressPct: Math.max(0, Math.min(100, (waveTimer / WAVE_DURATION_SEC) * 100)),
              batSpeedPct: Math.round(((118 + (wave - 1) * 34) / 118) * 100),
              aliveTrees: getAliveTrees().length,
              combo,
              kuhhPreview,
            });
            multiplayerRef.current?.sendState({
              score: blooms + batsSwatted,
              kuhh: kuhhPreview,
              alive: getAliveTrees().length > 0,
            });
          }

          // Check for incoming Player 2 click bursts
          const mpCheck = multiplayerRef.current;
          if (mpCheck?.active && mpCheck.remoteState.actionSeq > lastRemoteActionSeq) {
            lastRemoteActionSeq = mpCheck.remoteState.actionSeq;
            remoteBursts.push({
              x: (mpCheck.remoteState.actionX || 0.5) * WORLD_W,
              y: (mpCheck.remoteState.actionY || 0.5) * WORLD_H,
              color: mpCheck.remoteColor,
              label: `${mpCheck.remoteName} TAP!`,
              life: 0.55,
              maxLife: 0.55,
            });
          }
          for (let i = remoteBursts.length - 1; i >= 0; i--) {
            remoteBursts[i].life -= dt;
            if (remoteBursts[i].life <= 0) remoteBursts.splice(i, 1);
          }
        }
      }

      // === RENDER ENCHANTED TWILIGHT GROVE ===
      const q = getQualityConfig(qualityRef.current);
      const cw = canvas.width;
      const ch = canvas.height;

      const sky = ctx.createLinearGradient(0, 0, 0, ch);
      sky.addColorStop(0, '#081021');
      sky.addColorStop(0.55, '#13253D');
      sky.addColorStop(1, '#14322B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, cw, ch);

      viewScale = Math.min(cw / WORLD_W, ch / WORLD_H);
      viewOffsetX = (cw - WORLD_W * viewScale) / 2;
      viewOffsetY = (ch - WORLD_H * viewScale) / 2;

      ctx.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      ctx.translate(viewOffsetX + sx * viewScale, viewOffsetY + sy * viewScale);
      ctx.scale(viewScale, viewScale);

      ctx.beginPath();
      ctx.rect(0, 0, WORLD_W, WORLD_H);
      ctx.clip();

      // Twinkling night sky stars
      if (q.enableExtraParallax) {
        for (const st of stars) {
          const alpha = 0.3 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + st.phase));
          ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Glowing crescent moon
      if (q.enableExtraParallax) {
        const moonGlow = ctx.createRadialGradient(870, 86, 12, 870, 86, 86);
        moonGlow.addColorStop(0, 'rgba(186, 230, 253, 0.32)');
        moonGlow.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(870, 86, 86, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.arc(870, 86, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0D192D';
        ctx.beginPath();
        ctx.arc(881, 80, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft rolling twilight hills & distant pine silhouettes
      ctx.fillStyle = '#122A28';
      ctx.beginPath();
      ctx.moveTo(0, WORLD_H);
      ctx.lineTo(0, 442);
      ctx.quadraticCurveTo(WORLD_W * 0.25, 408, WORLD_W * 0.5, 444);
      ctx.quadraticCurveTo(WORLD_W * 0.78, 474, WORLD_W, 432);
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.closePath();
      ctx.fill();

      if (q.enableExtraParallax) {
        ctx.fillStyle = '#0D2121';
        for (let px = 40; px < WORLD_W; px += 95) {
          const ph = 38 + ((px * 17) % 34);
          ctx.beginPath();
          ctx.moveTo(px - 18, 448);
          ctx.lineTo(px, 448 - ph);
          ctx.lineTo(px + 18, 448);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Mossy grove floor with soft gradient + swaying grass blades & glowing mushrooms
      const floorGrad = ctx.createLinearGradient(0, GROUND_Y - 6, 0, WORLD_H);
      floorGrad.addColorStop(0, '#1D4637');
      floorGrad.addColorStop(0.45, '#133128');
      floorGrad.addColorStop(1, '#0A1E19');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, GROUND_Y - 4, WORLD_W, WORLD_H - GROUND_Y + 4);

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.38)';
      ctx.lineWidth = 2;
      for (let gx = 24; gx < WORLD_W; gx += 46) {
        const sway = Math.sin(elapsed * 2.1 + gx * 0.03) * 4;
        ctx.beginPath();
        ctx.moveTo(gx, GROUND_Y + 2);
        ctx.quadraticCurveTo(gx + sway * 0.5, GROUND_Y - 8, gx + sway, GROUND_Y - 13);
        ctx.stroke();
      }

      // Small glowing grove mushrooms between trees
      for (let mx = 85; mx < WORLD_W - 60; mx += 175) {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(mx - 2, GROUND_Y + 2, 4, 8);
        ctx.fillStyle = mx % 2 === 0 ? '#34D399' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(mx, GROUND_Y + 2, 7, Math.PI, 0);
        ctx.fill();
      }

      // Living Hanish Trees
      for (const t of trees) {
        ctx.save();
        ctx.translate(t.x, t.baseY);

        // Ground shadow
        ctx.fillStyle = 'rgba(5, 16, 14, 0.5)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 44, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        if (!t.alive) {
          ctx.fillStyle = '#4B3621';
          ctx.beginPath();
          ctx.roundRect(-18, -18, 36, 18, 5);
          ctx.fill();
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText(`${t.label} (Resting)`, 0, 20);
          ctx.restore();
          continue;
        }

        const scalePop = 1 + t.bounce * 0.18;
        const growthRatio = 0.68 + (t.growth / 100) * 0.42;
        const breathe = Math.sin(elapsed * 2.4 + t.index) * 0.02;
        const lowHpTremble = t.hp < 40 ? Math.sin(elapsed * 28 + t.index) * 1.6 : 0;
        ctx.translate(lowHpTremble, 0);
        ctx.scale(scalePop * (1 + breathe), (2 - scalePop) * growthRatio * (1 - breathe * 0.6));

        // Organic flared tree trunk with root curves
        const trunkGrad = ctx.createLinearGradient(-18, 0, 18, 0);
        trunkGrad.addColorStop(0, '#4E2E14');
        trunkGrad.addColorStop(0.5, '#7C4B24');
        trunkGrad.addColorStop(1, '#3E2410');
        ctx.fillStyle = trunkGrad;
        ctx.beginPath();
        ctx.moveTo(-24, 2);
        ctx.quadraticCurveTo(-15, -24, -14, -98);
        ctx.lineTo(14, -98);
        ctx.quadraticCurveTo(15, -24, 24, 2);
        ctx.closePath();
        ctx.fill();

        // Bark highlight lines
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -12);
        ctx.quadraticCurveTo(-4, -36, -6, -78);
        ctx.moveTo(7, -8);
        ctx.quadraticCurveTo(9, -32, 6, -68);
        ctx.stroke();

        // Waving leafy twig-arms!
        const armWave =
          t.shoutTimer > 0 || t.bloomReady
            ? Math.sin(elapsed * 14 + t.index) * 0.42 - 0.5
            : Math.sin(elapsed * 2.6 + t.index) * 0.14;
        const drawBranchArm = (side: -1 | 1) => {
          ctx.save();
          ctx.translate(side * 14, -64);
          ctx.rotate(side * (-0.35 + armWave));
          ctx.strokeStyle = '#653D1C';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(side * 12, -6, side * 21, -14);
          ctx.stroke();
          // Little leaf mitten on twig tip
          ctx.fillStyle = t.bloomReady ? '#FACC15' : t.leafTint;
          ctx.beginPath();
          ctx.arc(side * 23, -15, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        drawBranchArm(-1);
        drawBranchArm(1);

        if (t.bloomReady) {
          const pulse = 68 + Math.sin(elapsed * 8 + t.index) * 8;
          const aura = ctx.createRadialGradient(0, -124, 14, 0, -124, pulse);
          aura.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
          aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, -124, pulse, 0, Math.PI * 2);
          ctx.fill();
        }

        // Layered lush leafy canopy with subtle highlight
        const sway = Math.sin(elapsed * 1.9 + t.index) * 2.8;
        ctx.fillStyle = t.bloomReady ? '#EAB308' : t.leafTint;
        ctx.beginPath();
        ctx.arc(sway, -126, 48, 0, Math.PI * 2);
        ctx.arc(-34 + sway * 0.7, -104, 34, 0, Math.PI * 2);
        ctx.arc(34 + sway * 0.7, -104, 34, 0, Math.PI * 2);
        ctx.fill();

        // Highlight leaf tufts
        ctx.fillStyle = t.bloomReady ? '#FEF08A' : 'rgba(167, 243, 208, 0.35)';
        ctx.beginPath();
        ctx.arc(-10 + sway, -138, 22, 0, Math.PI * 2);
        ctx.arc(20 + sway, -118, 16, 0, Math.PI * 2);
        ctx.fill();

        // Sprouting canopy buds & blossoms based on growth %
        const blossomCount = t.bloomReady ? 5 : Math.floor(t.growth / 25);
        const blossomCoords = [
          [-22, -118],
          [22, -120],
          [0, -148],
          [-34, -98],
          [32, -98],
        ];
        for (let bIdx = 0; bIdx < blossomCount; bIdx++) {
          const [bx, by] = blossomCoords[bIdx];
          ctx.fillStyle = t.bloomReady ? '#FFFBEB' : bIdx % 2 === 0 ? '#F472B6' : '#FDE047';
          ctx.beginPath();
          ctx.arc(bx + sway * 0.8, by, t.bloomReady ? 6.5 : 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(bx + sway * 0.8, by, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Find nearest incoming bat so tree eyes track danger!
        let lookX = 0;
        let lookY = 0;
        let threatDist = Infinity;
        for (const b of bats) {
          if (b.targetTree === t.index) {
            const d = Math.hypot(b.x - t.x, b.y - (t.baseY - 64));
            if (d < threatDist) {
              threatDist = d;
              lookX = Math.max(-1.6, Math.min(1.6, (b.x - t.x) / 90));
              lookY = Math.max(-1.6, Math.min(1.6, (b.y - (t.baseY - 64)) / 90));
            }
          }
        }

        // Rosy cheeks
        ctx.fillStyle = t.bloomReady || t.shoutTimer > 0 ? 'rgba(251, 113, 133, 0.55)' : 'rgba(251, 113, 133, 0.32)';
        ctx.beginPath();
        ctx.ellipse(-13, -55, 4.5, 2.5, 0, 0, Math.PI * 2);
        ctx.ellipse(13, -55, 4.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Expressive Hanish tree eyes (happy ^ ^ on shout/bloom, tracking pupils, natural blink!)
        const treeBlink = ((elapsed + t.index * 0.75) % 4.1) > 3.94;
        if (t.shoutTimer > 0 || t.bloomReady) {
          ctx.strokeStyle = '#0B111C';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-8, -63, 4.5, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(8, -63, 4.5, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else if (treeBlink) {
          ctx.strokeStyle = '#0B111C';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-11, -64);
          ctx.lineTo(-4, -64);
          ctx.moveTo(4, -64);
          ctx.lineTo(11, -64);
          ctx.stroke();
        } else {
          // Bright expressive eyes tracking nearest bat
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(-7.5, -64, 4.4, 0, Math.PI * 2);
          ctx.arc(7.5, -64, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0B111C';
          ctx.beginPath();
          ctx.arc(-7.5 + lookX, -64 + lookY, 2.4, 0, Math.PI * 2);
          ctx.arc(7.5 + lookX, -64 + lookY, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-8.3 + lookX * 0.5, -65.2 + lookY * 0.5, 0.9, 0, Math.PI * 2);
          ctx.arc(6.7 + lookX * 0.5, -65.2 + lookY * 0.5, 0.9, 0, Math.PI * 2);
          ctx.fill();

          // Worried eyebrows when low HP or bat is very close
          if (t.hp < 45 || threatDist < 170) {
            ctx.strokeStyle = '#0B111C';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-12, -71);
            ctx.lineTo(-4, -69);
            ctx.moveTo(12, -71);
            ctx.lineTo(4, -69);
            ctx.stroke();
          }
        }

        if (t.shoutTimer > 0 || t.bloomReady) {
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(0, -50, 7, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (t.hp < 40) {
          ctx.strokeStyle = '#0B111C';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, -47, 6, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#0B111C';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, -54, 7, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }

        ctx.restore();

        // Crisp "Hanish" nameplate pill above each tree's canopy
        const topTagY = t.baseY - 186 * growthRatio;
        ctx.save();
        ctx.font = '800 12px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(11, 17, 28, 0.84)';
        ctx.beginPath();
        ctx.roundRect(t.x - 32, topTagY - 12, 64, 18, 6);
        ctx.fill();
        ctx.strokeStyle = t.bloomReady ? '#FDE047' : '#34D399';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = t.bloomReady ? '#FEF08A' : '#6EE7B7';
        ctx.fillText('Hanish', t.x, topTagY + 1);
        ctx.restore();

        ctx.font = '700 13px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = t.bloomReady ? '#FEF08A' : '#F8FAFC';
        ctx.fillText(t.label, t.x, t.baseY + 21);

        if (t.bloomReady) {
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillStyle = '#FDE047';
          ctx.fillText(`TAP OR [${t.index + 1}] HANISH!`, t.x, t.baseY + 38);
        } else {
          ctx.fillStyle = '#0B111C';
          ctx.beginPath();
          ctx.roundRect(t.x - 36, t.baseY + 28, 72, 6, 3);
          ctx.fill();
          ctx.fillStyle = t.hp > 40 ? '#34D399' : '#FB7185';
          ctx.beginPath();
          ctx.roundRect(t.x - 36, t.baseY + 28, (72 * t.hp) / t.maxHp, 6, 3);
          ctx.fill();

          ctx.fillStyle = '#0B111C';
          ctx.beginPath();
          ctx.roundRect(t.x - 36, t.baseY + 37, 72, 4, 2);
          ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.roundRect(t.x - 36, t.baseY + 37, (72 * t.growth) / 100, 4, 2);
          ctx.fill();
        }
      }

      // Sun & Rain Orbs with animated rays & sparkles
      for (const o of orbs) {
        ctx.save();
        ctx.translate(o.x, o.y);
        if (q.enableGlow) {
          const orbGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, o.r + 14);
          orbGlow.addColorStop(
            0,
            o.kind === 'sun' ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.55)',
          );
          orbGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = orbGlow;
          ctx.beginPath();
          ctx.arc(0, 0, o.r + 14, 0, Math.PI * 2);
          ctx.fill();
        }
        if (o.kind === 'sun') {
          ctx.save();
          ctx.rotate(elapsed * 1.8 + o.id);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
          ctx.lineWidth = 2;
          for (let r = 0; r < 8; r++) {
            const ang = (r * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * (o.r + 2), Math.sin(ang) * (o.r + 2));
            ctx.lineTo(Math.cos(ang) * (o.r + 7), Math.sin(ang) * (o.r + 7));
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.fillStyle = o.kind === 'sun' ? '#FDE047' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(-o.r * 0.3, -o.r * 0.3, o.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0B111C';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(o.kind === 'sun' ? 'SUN' : 'RAIN', 0, 4);
        ctx.restore();
      }

      // Swooping Atharva Bats
      for (const b of bats) {
        const target = trees[b.targetTree];
        if (target && target.alive && q.enableExtraParallax) {
          ctx.strokeStyle = b.fastVariant ? 'rgba(251, 113, 133, 0.28)' : 'rgba(244, 114, 182, 0.18)';
          ctx.setLineDash([5, 6]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(target.x, target.baseY - 92);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        drawAtharvaBat(b);
      }

      // Particles
      for (let i = 0; i < MAX_LEAVES; i++) {
        const p = leaves[i];
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Drifting Grove Fireflies
      if (q.enableExtraParallax) {
        for (const gf of groveFireflies) {
          const fx = gf.x + Math.sin(elapsed * 1.1 + gf.phase) * 24;
          const fy = gf.y + Math.cos(elapsed * 1.5 + gf.phase) * 16;
          const alpha = 0.22 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 3.5 + gf.phase));
          ctx.fillStyle = `rgba(167, 243, 208, ${alpha})`;
          ctx.beginPath();
          ctx.arc(fx, fy, gf.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Tap / Swat Ripples
      for (const rip of tapRipples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rip.life / 0.34);
        ctx.strokeStyle = rip.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawRemoteBursts(ctx, remoteBursts);

      // Floating Hanish Shouts
      for (const s of shouts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.life * 1.6);
        ctx.translate(s.x, s.y);
        ctx.scale(s.scale, s.scale);
        ctx.font = '800 22px "Outfit", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0B111C';
        ctx.strokeText(s.text, 0, 0);
        ctx.fillStyle = s.color;
        ctx.fillText(s.text, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(step);
    if (finishRunRef) finishRunRef.current = finishRun;

    return () => {
      if (finishRunRef) finishRunRef.current = null;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [runKey]);

  const urgentWaveEnd = hud.waveTimeLeft <= 3.5;

  return (
    <div className="relative w-full h-full touch-game-surface">
      <canvas ref={canvasRef} className="w-full h-full block cursor-pointer touch-none" />

      {phase === 'PLAYING' && (
        <div className="pointer-events-none fixed top-3 left-3 right-[156px] sm:right-52 z-20 max-w-2xl">
          <div className="bg-[#0B111C]/90 border border-[#F8FAFC]/15 rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 backdrop-blur-md space-y-1.5 sm:space-y-2 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-3 gap-y-1 text-[11px] sm:text-xs">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <span className="font-bold text-[#34D399]">Wave {hud.wave}</span>
                <span className="text-[#F8FAFC]/25">·</span>
                <span>
                  <span className="text-[#94A3B8] hidden sm:inline">Wave Ends: </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      urgentWaveEnd ? 'text-[#FB7185]' : 'text-[#38BDF8]'
                    }`}
                  >
                    {hud.waveTimeLeft.toFixed(1)}s
                  </span>
                </span>
                <span className="text-[#F8FAFC]/25 hidden sm:inline">·</span>
                <span className="hidden sm:inline font-mono text-[#F472B6] tabular-nums">
                  Atharva Speed {hud.batSpeedPct}%
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span>
                  <span className="text-[#94A3B8]">Blooms </span>
                  <span className="font-mono font-bold text-[#FDE047] tabular-nums">
                    {hud.blooms}
                  </span>
                </span>
                <span className="text-[#F8FAFC]/25">·</span>
                <span>
                  <span className="text-[#94A3B8]">Swats </span>
                  <span className="font-mono font-bold text-[#FB7185] tabular-nums">
                    {hud.batsSwatted}
                  </span>
                </span>
                <span className="text-[#F8FAFC]/25">·</span>
                <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                  +{hud.kuhhPreview} Kuhh
                </span>
                {hud.combo > 1 && (
                  <>
                    <span className="text-[#F8FAFC]/25">·</span>
                    <span className="font-mono font-bold text-[#34D399] tabular-nums">
                      x{hud.combo}
                    </span>
                  </>
                )}
                <span className="text-[#F8FAFC]/25">·</span>
                <span className="font-mono font-bold text-[#34D399] tabular-nums">
                  Trees {hud.aliveTrees}/5
                </span>
              </div>
            </div>

            {/* Live Wave Countdown Bar */}
            <div className="h-2 rounded-full bg-[#1E293B] overflow-hidden border border-[#F8FAFC]/10">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  urgentWaveEnd
                    ? 'bg-gradient-to-r from-[#FB7185] to-[#FACC15]'
                    : 'bg-gradient-to-r from-[#34D399] via-[#38BDF8] to-[#FACC15]'
                }`}
                style={{ width: `${hud.waveProgressPct}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
