import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Dumbbell, Flame, Heart, Zap } from 'lucide-react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteNameTag } from '../../lib/multiplayerCanvas';

type LaneDir = 'up' | 'right' | 'down' | 'left';
type TargetKind = 'punchbag' | 'kettlebell' | 'gold-dumbbell' | 'whey' | 'samosa';

interface ArenaTarget {
  id: number;
  dir: LaneDir;
  kind: TargetKind;
  dist: number; // distance from center Vivek
  speed: number;
  alive: boolean;
  spin: number;
}

interface GymSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface GymPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface VivekHud {
  kuhh: number;
  reps: number;
  setsCompleted: number;
  wheyCaught: number;
  combo: number;
  hearts: number;
  beastPct: number;
  bossActive: boolean;
  bossTimeLeft: number;
  bossHp: number;
  bossMaxHp: number;
}

const LANE_VECTORS: Record<LaneDir, { vx: number; vy: number; label: string; keyHint: string }> = {
  up: { vx: 0, vy: -1, label: 'UPPER', keyHint: 'W / ↑' },
  right: { vx: 1, vy: 0, label: 'CROSS', keyHint: 'D / →' },
  down: { vx: 0, vy: 1, label: 'SLAM', keyHint: 'S / ↓' },
  left: { vx: -1, vy: 0, label: 'HOOK', keyHint: 'A / ←' },
};

const DIRS: LaneDir[] = ['up', 'right', 'down', 'left'];

export function VivekExerciseGame({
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

  const smashActionRef = useRef<((dir: LaneDir) => void) | null>(null);
  const bossTapActionRef = useRef<(() => void) | null>(null);

  const [hud, setHud] = useState<VivekHud>({
    kuhh: 0,
    reps: 0,
    setsCompleted: 0,
    wheyCaught: 0,
    combo: 0,
    hearts: 4,
    beastPct: 0,
    bossActive: false,
    bossTimeLeft: 0,
    bossHp: 18,
    bossMaxHp: 18,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let nextId = 1;

    const getArenaLayout = () => {
      const cx = vw * 0.5;
      const cy = vh * 0.54;
      const padDist = Math.max(96, Math.min(vw * 0.28, vh * 0.24, 155));
      const spawnDist = Math.max(padDist + 190, Math.min(vw, vh) * 0.58);
      return { cx, cy, padDist, spawnDist };
    };

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, getQualityConfig(qualityRef.current).maxDpr);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let reps = 0;
    let setsCompleted = 0;
    let wheyCaught = 0;
    let combo = 0;
    let maxCombo = 0;
    let hearts = 4;
    let beastCharge = 0;
    let bossTimer = 0;
    let bossHp = 18;
    let bossMaxHp = 18;
    let invulnTimer = 0;
    let shakeTimer = 0;
    let elapsed = 0;
    let spawnTimer = 0.45;
    let lastHudSync = 0;
    let gameOverFired = false;

    // Punch animation state
    let punchDir: LaneDir | null = null;
    let punchTimer = 0;
    let padFlash: Record<LaneDir, { timer: number; color: string }> = {
      up: { timer: 0, color: '#22D3EE' },
      right: { timer: 0, color: '#22D3EE' },
      down: { timer: 0, color: '#22D3EE' },
      left: { timer: 0, color: '#22D3EE' },
    };

    let targets: ArenaTarget[] = [];
    let sparks: GymSpark[] = [];
    let pops: GymPop[] = [];

    const addPop = (x: number, y: number, text: string, color = '#22D3EE') => {
      pops.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    };

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      const q = getQualityConfig(qualityRef.current);
      const n = Math.round(count * q.particleScale);
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, n) + Math.random() * 0.45;
        const spd = 85 + Math.random() * 190;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 3.5,
          color,
          life: 0.42 + Math.random() * 0.25,
          maxLife: 0.67,
        });
      }
    };

    const triggerGameOver = () => {
      if (gameOverFired) return;
      gameOverFired = true;
      const metrics = { reps, setsCompleted, wheyCaught, maxCombo };
      const kuhhPoints = MARKING_SCHEMES['vivek-exercise'].computeKuhhPoints(metrics);
      const rawScore = reps * 120 + setsCompleted * 350 + wheyCaught * 180;
      onGameOverRef.current({
        gameId: 'vivek-exercise',
        rawScore,
        kuhhPoints,
        summaryMetric: `${reps} reps · ${setsCompleted} sets · ${wheyCaught} whey`,
        breakdown: [
          { label: 'Targets Smashed (Reps)', value: `${reps}` },
          { label: 'Gym Sets Completed', value: `${setsCompleted}` },
          { label: 'Whey Shakes Chugged', value: `${wheyCaught}` },
          { label: 'Best Combo Streak', value: `${maxCombo}x` },
        ],
        metrics,
      });
    };

    const startBossBag = () => {
      bossTimer = 6.0;
      bossMaxHp = 18 + setsCompleted * 2;
      bossHp = bossMaxHp;
      beastCharge = 0;
      targets = []; // clear lanes cleanly for boss frenzy
      soundEngine.playCheckpoint();
      const { cx, cy } = getArenaLayout();
      addPop(cx, cy - 95, 'BEAST MODE! MASH TO KO TITAN BAG!!', '#FACC15');
    };

    const spawnArenaWave = () => {
      const { spawnDist } = getArenaLayout();
      const dir = DIRS[Math.floor(Math.random() * DIRS.length)];
      // Prevent crowding on exact same lane
      const crowded = targets.some((t) => t.alive && t.dir === dir && t.dist > spawnDist - 120);
      if (crowded) return;

      const baseSpeed = 148 + Math.min(125, reps * 2.2);
      const roll = Math.random();
      let kind: TargetKind = 'punchbag';
      if (roll < 0.16 && elapsed > 5) {
        kind = 'samosa';
      } else if (roll < 0.24 && (hearts < 4 || Math.random() < 0.45)) {
        kind = 'whey';
      } else if (roll < 0.39) {
        kind = 'gold-dumbbell';
      } else if (roll < 0.65) {
        kind = 'kettlebell';
      }

      targets.push({
        id: nextId++,
        dir,
        kind,
        dist: spawnDist,
        speed: kind === 'gold-dumbbell' ? baseSpeed * 1.12 : baseSpeed,
        alive: true,
        spin: 0,
      });
    };

    const hitBossBag = () => {
      if (phaseRef.current !== 'PLAYING' || bossTimer <= 0) return;
      const { cx, cy } = getArenaLayout();
      punchDir = DIRS[Math.floor(Math.random() * DIRS.length)];
      punchTimer = 0.14;
      bossHp -= 1;
      reps += 1;
      setsCompleted = Math.floor(reps / 8);
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      shakeTimer = 0.08;
      soundEngine.playPrPerfect();
      spawnBurst(cx + (Math.random() - 0.5) * 44, cy - 75 + (Math.random() - 0.5) * 30, '#FACC15', 8);

      if (bossHp <= 0) {
        bossTimer = 0;
        reps += 5;
        setsCompleted = Math.floor(reps / 8);
        shakeTimer = 0.25;
        soundEngine.playCheckpoint();
        spawnBurst(cx, cy - 75, '#22D3EE', 28);
        spawnBurst(cx, cy - 75, '#FACC15', 22);
        addPop(cx, cy - 110, 'TITAN KO!! +5 REPS!', '#FACC15');
      }
    };

    let localActionSeq = 0;
    let lastRemoteActionSeq = 0;
    let remotePunchTimer = 0;

    const smashLane = (dir: LaneDir) => {
      if (phaseRef.current !== 'PLAYING') return;
      localActionSeq += 1;
      multiplayerRef.current?.sendState({
        action: dir,
        actionSeq: localActionSeq,
      });
      if (bossTimer > 0) {
        hitBossBag();
        return;
      }

      const { cx, cy, padDist } = getArenaLayout();
      const vec = LANE_VECTORS[dir];
      const padX = cx + vec.vx * padDist;
      const padY = cy + vec.vy * padDist;

      punchDir = dir;
      punchTimer = 0.18;

      // Find closest live target in this lane near the pad (very generous 74px window!)
      let candidate: ArenaTarget | null = null;
      let bestDelta = Infinity;
      for (const t of targets) {
        if (!t.alive || t.dir !== dir) continue;
        const delta = Math.abs(t.dist - padDist);
        if (delta <= 74 && delta < bestDelta) {
          bestDelta = delta;
          candidate = t;
        }
      }

      if (!candidate) {
        padFlash[dir] = { timer: 0.14, color: '#64748B' };
        return;
      }

      candidate.alive = false;
      const tx = cx + vec.vx * candidate.dist;
      const ty = cy + vec.vy * candidate.dist;

      if (candidate.kind === 'samosa') {
        // Ouch! Punched the greasy red cheat samosa!
        combo = 0;
        hearts -= 1;
        invulnTimer = 0.85;
        shakeTimer = 0.26;
        padFlash[dir] = { timer: 0.28, color: '#EF4444' };
        soundEngine.playHit();
        spawnBurst(tx, ty, '#EF4444', 16);
        addPop(padX, padY - 14, 'CHEAT SAMOSA! -1 HP', '#F87171');
        if (hearts <= 0) {
          triggerGameOver();
        }
        return;
      }

      const isPerfect = bestDelta <= 28;
      if (candidate.kind === 'whey') {
        wheyCaught += 1;
        reps += 2;
        hearts = Math.min(4, hearts + 1);
        beastCharge = Math.min(100, beastCharge + 24);
        padFlash[dir] = { timer: 0.26, color: '#FACC15' };
        soundEngine.playChaiBoost();
        spawnBurst(tx, ty, '#FACC15', 16);
        addPop(padX, padY - 14, 'WHEY CHUG! +1 HP +2 REPS', '#FDE047');
      } else {
        const gained = candidate.kind === 'gold-dumbbell' ? 3 : isPerfect ? 2 : 1;
        reps += gained;
        beastCharge = Math.min(100, beastCharge + (candidate.kind === 'gold-dumbbell' ? 22 : 10));
        padFlash[dir] = { timer: 0.22, color: isPerfect ? '#FACC15' : '#22D3EE' };
        if (isPerfect || candidate.kind === 'gold-dumbbell') {
          soundEngine.playPrPerfect();
        } else {
          soundEngine.playRepHit(combo + 1);
        }
        spawnBurst(tx, ty, candidate.kind === 'gold-dumbbell' ? '#FACC15' : '#22D3EE', isPerfect ? 15 : 10);
        addPop(
          padX,
          padY - 14,
          candidate.kind === 'gold-dumbbell'
            ? 'GOLD PR! +3'
            : isPerfect
              ? 'PERFECT SMASH! +2'
              : 'REP +1!',
          candidate.kind === 'gold-dumbbell' || isPerfect ? '#FACC15' : '#67E8F9'
        );
      }

      setsCompleted = Math.floor(reps / 8);
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      shakeTimer = Math.max(shakeTimer, isPerfect ? 0.11 : 0.06);

      if (beastCharge >= 100 && bossTimer <= 0) {
        startBossBag();
      }
    };

    smashActionRef.current = smashLane;
    bossTapActionRef.current = hitBossBag;

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.repeat) return;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        smashLane('up');
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        e.preventDefault();
        smashLane('right');
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        smashLane('down');
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        e.preventDefault();
        smashLane('left');
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (bossTimer > 0) {
          hitBossBag();
        } else {
          // Smart Spacebar: punches whichever non-samosa target is nearest the pad zone!
          const { padDist } = getArenaLayout();
          let bestDir: LaneDir | null = null;
          let bestDelta = 74;
          for (const t of targets) {
            if (!t.alive || t.kind === 'samosa') continue;
            const d = Math.abs(t.dist - padDist);
            if (d <= bestDelta) {
              bestDelta = d;
              bestDir = t.dir;
            }
          }
          if (bestDir) smashLane(bestDir);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const update = (dt: number) => {
      elapsed += dt;
      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (punchTimer > 0) punchTimer = Math.max(0, punchTimer - dt);
      for (const d of DIRS) {
        if (padFlash[d].timer > 0) padFlash[d].timer = Math.max(0, padFlash[d].timer - dt);
      }

      if (bossTimer > 0) {
        bossTimer = Math.max(0, bossTimer - dt);
      } else {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnArenaWave();
          spawnTimer = Math.max(0.46, 0.96 - reps * 0.006);
        }

        for (const t of targets) {
          if (!t.alive) continue;
          t.dist -= t.speed * dt;
          t.spin += dt * 4;

          if (t.kind === 'samosa') {
            // Samosas vanish safely once they slip past the pad ring without being punched!
            if (t.dist <= 64) {
              t.alive = false;
              const { cx, cy } = getArenaLayout();
              const v = LANE_VECTORS[t.dir];
              addPop(cx + v.vx * 78, cy + v.vy * 78 - 10, 'DODGED SAMOSA!', '#86EFAC');
            }
          } else if (t.dist <= 42) {
            // Heavy gym object collided into Vivek unpunched!
            t.alive = false;
            if (t.kind !== 'whey' && invulnTimer <= 0) {
              hearts -= 1;
              combo = 0;
              invulnTimer = 0.95;
              shakeTimer = 0.25;
              soundEngine.playHit();
              const { cx, cy } = getArenaLayout();
              spawnBurst(cx, cy, '#EF4444', 14);
              addPop(cx, cy - 52, 'MISSED BLOCK! -1 HP', '#F87171');
              if (hearts <= 0) {
                triggerGameOver();
                return;
              }
            }
          }
        }
        targets = targets.filter((t) => t.alive);
      }

      for (const sp of sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 320 * dt;
        sp.life -= dt;
      }
      sparks = sparks.filter((sp) => sp.life > 0);

      for (const pop of pops) {
        pop.y -= 36 * dt;
        pop.life -= dt;
      }
      pops = pops.filter((pop) => pop.life > 0);

      if (elapsed - lastHudSync >= 0.05) {
        lastHudSync = elapsed;
        const kuhh = MARKING_SCHEMES['vivek-exercise'].computeKuhhPoints({
          reps,
          setsCompleted,
          wheyCaught,
          maxCombo,
        });
        setHud({
          kuhh,
          reps,
          setsCompleted,
          wheyCaught,
          combo,
          hearts,
          beastPct: Math.round(beastCharge),
          bossActive: bossTimer > 0,
          bossTimeLeft: Number(bossTimer.toFixed(1)),
          bossHp,
          bossMaxHp,
        });
        multiplayerRef.current?.sendState({
          score: reps,
          kuhh,
          alive: hearts > 0,
        });
      }

      const mpCheck = multiplayerRef.current;
      if (mpCheck?.active && mpCheck.remoteState.actionSeq > lastRemoteActionSeq) {
        lastRemoteActionSeq = mpCheck.remoteState.actionSeq;
        remotePunchTimer = 0.35;
      }
      if (remotePunchTimer > 0) {
        remotePunchTimer = Math.max(0, remotePunchTimer - dt);
      }
    };

    const draw = () => {
      const { cx, cy, padDist, spawnDist } = getArenaLayout();
      const bossMode = bossTimer > 0;

      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      }

      // Futuristic Neon Boxing Arena Backdrop
      const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(vw, vh) * 0.72);
      bg.addColorStop(0, bossMode ? '#2B1707' : '#0B2336');
      bg.addColorStop(0.55, '#070F1E');
      bg.addColorStop(1, '#04070F');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Arena Octagon Rings
      ctx.strokeStyle = bossMode ? 'rgba(250, 204, 21, 0.24)' : 'rgba(34, 211, 238, 0.16)';
      ctx.lineWidth = 2.5;
      for (const r of [padDist, padDist + 82, spawnDist]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 4 Incoming Workout Lanes + Smash Pads
      for (const dir of DIRS) {
        const v = LANE_VECTORS[dir];
        const padX = cx + v.vx * padDist;
        const padY = cy + v.vy * padDist;
        const endX = cx + v.vx * spawnDist;
        const endY = cy + v.vy * spawnDist;

        // Track beam
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
        ctx.lineWidth = 24;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + v.vx * 56, cy + v.vy * 56);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Glowing Target Smash Pad
        const flash = padFlash[dir];
        const padActive = flash.timer > 0;
        const hasInWindow = targets.some(
          (t) => t.alive && t.dir === dir && t.kind !== 'samosa' && Math.abs(t.dist - padDist) <= 58
        );

        ctx.save();
        ctx.translate(padX, padY);
        ctx.fillStyle = padActive
          ? flash.color
          : hasInWindow
            ? 'rgba(34, 211, 238, 0.28)'
            : 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = padActive ? '#FFFFFF' : hasInWindow ? '#FACC15' : '#22D3EE';
        ctx.lineWidth = hasInWindow || padActive ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, hasInWindow ? 37 : 33, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = padActive ? '#06111F' : '#E0F2FE';
        ctx.font = '800 10px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(v.label, 0, -1);
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = padActive ? '#06111F' : '#67E8F9';
        ctx.fillText(v.keyHint, 0, 12);
        ctx.restore();
      }

      // Draw Incoming Workout Targets on the 4 Lanes
      for (const t of targets) {
        const v = LANE_VECTORS[t.dir];
        const tx = cx + v.vx * t.dist;
        const ty = cy + v.vy * t.dist;
        ctx.save();
        ctx.translate(tx, ty);

        if (t.kind === 'samosa') {
          ctx.fillStyle = '#EF4444';
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -22);
          ctx.lineTo(22, 16);
          ctx.lineTo(-22, 16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 8.5px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('DON\'T HIT', 0, 30);
        } else if (t.kind === 'whey') {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-14, -19, 28, 38, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.font = '800 9px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('WHEY', 0, 4);
        } else if (t.kind === 'gold-dumbbell') {
          ctx.rotate(t.spin * 0.4);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.fillRect(-16, -4, 32, 8);
          ctx.fillRect(-21, -13, 10, 26);
          ctx.fillRect(11, -13, 10, 26);
          ctx.strokeRect(-21, -13, 10, 26);
          ctx.strokeRect(11, -13, 10, 26);
        } else if (t.kind === 'kettlebell') {
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, -11, 10, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = '#0EA5E9';
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 6, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 9px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('KB', 0, 10);
        } else {
          // Heavy Neon Punchbag!
          ctx.fillStyle = '#22D3EE';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-16, -21, 32, 42, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-16, -4, 32, 8);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 8.5px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SMASH', 0, -9);
        }
        ctx.restore();
      }

      // Giant Titan Boss Bag during Beast Mode!
      if (bossMode) {
        const bounce = Math.sin(elapsed * 22) * 3;
        ctx.save();
        ctx.translate(cx, cy - 82 + bounce);
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-38, -42, 76, 84, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7C2D12';
        ctx.fillRect(-38, -6, 76, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 13px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`TITAN BAG (${bossHp})`, 0, -14);
        ctx.fillText('MASH TAP / KEYS!', 0, 24);
        ctx.restore();
      }

      // Center Ring Hero: VIVEK in Boxing Stance!
      const lungeX = punchTimer > 0 && punchDir ? LANE_VECTORS[punchDir].vx * 18 : 0;
      const lungeY = punchTimer > 0 && punchDir ? LANE_VECTORS[punchDir].vy * 18 : 0;
      const blink = invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0;
      if (!blink) {
        const idleBob = Math.sin(elapsed * 8) * 3;
        ctx.save();
        ctx.translate(cx + lungeX, cy + lungeY + idleBob);

        if (getQualityConfig(qualityRef.current).enableGlow) {
          const g = ctx.createRadialGradient(0, 0, 8, 0, 0, bossMode ? 68 : 48);
          g.addColorStop(0, bossMode ? 'rgba(250, 204, 21, 0.5)' : 'rgba(34, 211, 238, 0.3)');
          g.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, bossMode ? 68 : 48, 0, Math.PI * 2);
          ctx.fill();
        }

        // Legs
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-9, 14);
        ctx.lineTo(-14, 30);
        ctx.moveTo(9, 14);
        ctx.lineTo(14, 30);
        ctx.stroke();

        // Athletic Neon Singlet Torso
        ctx.fillStyle = bossMode ? '#FACC15' : '#0891B2';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-16, -18, 32, 34, 9);
        ctx.fill();
        ctx.stroke();

        // Boxing Gloves!
        const gloveExt = punchTimer > 0 ? 22 : 0;
        const pvx = punchDir ? LANE_VECTORS[punchDir].vx * gloveExt : 0;
        const pvy = punchDir ? LANE_VECTORS[punchDir].vy * gloveExt : 0;

        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-20 + (punchDir === 'left' ? pvx : 0), -2 + (punchDir === 'left' ? pvy : 0), 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(20 + (punchDir !== 'left' ? pvx : 0), -2 + (punchDir !== 'left' ? pvy : 0), 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Head + Headband
        ctx.fillStyle = '#E2A476';
        ctx.beginPath();
        ctx.arc(0, -30, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, -33, 12, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = bossMode ? '#EF4444' : '#FACC15';
        ctx.fillRect(-13, -34, 26, 5);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-5, -28, 3, 3);
        ctx.fillRect(3, -28, 3, 3);

        // Nameplate strictly on top of Vivek!
        const tagY = bossMode ? -66 : -58;
        ctx.fillStyle = 'rgba(10, 18, 32, 0.9)';
        ctx.strokeStyle = bossMode ? '#FACC15' : '#22D3EE';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-27, tagY - 12, 54, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = bossMode ? '#FDE047' : '#67E8F9';
        ctx.font = '800 10px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Vivek', 0, tagY + 1);

        ctx.restore();
      }

      // Sparks & Floating Popups
      for (const sp of sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const pop of pops) {
        ctx.globalAlpha = Math.min(1, pop.life / 0.45);
        ctx.font = '800 13px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#040812';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      // Player 2 Sparring Boxer Partner in the Gym Ring
      const mp = multiplayerRef.current;
      if (mp?.active && mp.remoteConnected) {
        const p2X = cx - 72;
        const p2Y = cy + 22 + Math.sin(elapsed * 6) * 3;
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = mp.remoteColor;
        ctx.beginPath();
        ctx.roundRect(p2X - 14, p2Y - 18, 28, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#FFE0BD';
        ctx.beginPath();
        ctx.arc(p2X, p2Y - 26, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mp.remoteColor;
        ctx.fillRect(p2X - 11, p2Y - 32, 22, 4);
        // Punch shockwave if P2 recently punched
        if (remotePunchTimer > 0 && mp.remoteState.action in LANE_VECTORS) {
          const pv = LANE_VECTORS[mp.remoteState.action as LaneDir];
          ctx.strokeStyle = mp.remoteColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p2X + pv.vx * 26, p2Y + pv.vy * 26, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        drawRemoteNameTag(ctx, p2X, p2Y - 46, mp.remoteName, mp.remoteColor, mp.remoteState.kuhh);
      }

      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (phaseRef.current === 'PLAYING') {
        update(dt);
      }
      draw();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    if (finishRunRef) {
      finishRunRef.current = triggerGameOver;
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      if (finishRunRef) finishRunRef.current = null;
    };
  }, [runKey, finishRunRef]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'PLAYING') return;
    if (hud.bossActive) {
      bossTapActionRef.current?.();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.54;
    const dx = px - cx;
    const dy = py - cy;

    // Determine cardinal quadrant tapped!
    if (Math.abs(dx) > Math.abs(dy)) {
      smashActionRef.current?.(dx > 0 ? 'right' : 'left');
    } else {
      smashActionRef.current?.(dy > 0 ? 'down' : 'up');
    }
  };

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none fixed top-16 left-0 right-0 z-20 flex flex-col items-center gap-2 px-4 sm:flex-row sm:justify-between sm:items-start">
            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3.5 py-2 rounded-2xl bg-[#071122]/85 backdrop-blur-md border border-[#22D3EE]/35 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#22D3EE]" />
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">Reps / Sets</div>
                  <div className="text-base font-mono font-bold text-[#F8FAFC] leading-none">
                    {hud.reps} <span className="text-xs text-[#22D3EE]">({hud.setsCompleted} sets)</span>
                  </div>
                </div>
              </div>

              <div className="px-3.5 py-2 rounded-2xl bg-[#071122]/85 backdrop-blur-md border border-[#FACC15]/35 flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#FACC15]" />
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                    {hud.bossActive ? 'BOSS KO FRENZY' : 'Beast Charge'}
                  </div>
                  <div className="text-base font-mono font-bold text-[#FACC15] leading-none">
                    {hud.bossActive ? `${hud.bossTimeLeft}s (${hud.bossHp} HP)` : `${hud.beastPct}%`}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-3 py-2 rounded-2xl bg-[#071122]/85 backdrop-blur-md border border-white/15 flex items-center gap-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${
                      i < hud.hearts ? 'text-[#F43F5E] fill-[#F43F5E]' : 'text-[#334155]'
                    }`}
                  />
                ))}
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-[#071122]/85 backdrop-blur-md border border-[#22D3EE]/40 text-right">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">Kuhh Pts</div>
                <div className="text-base font-mono font-bold text-[#22D3EE] leading-none">
                  {hud.kuhh.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          <div className="fixed bottom-4 left-0 right-0 z-20 flex items-center justify-center gap-2 px-4 sm:hidden">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                smashActionRef.current?.('left');
              }}
              className="flex items-center gap-1 px-4 py-3 rounded-2xl bg-[#0891B2]/90 border border-white/25 text-white font-display font-bold text-xs active:scale-95 shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" /> HOOK
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                smashActionRef.current?.('up');
              }}
              className="flex items-center gap-1 px-4 py-3 rounded-2xl bg-[#22D3EE]/90 border border-white/25 text-[#06111F] font-display font-bold text-xs active:scale-95 shadow-lg"
            >
              <ArrowUp className="w-4 h-4" /> UPPER
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                smashActionRef.current?.('down');
              }}
              className="flex items-center gap-1 px-4 py-3 rounded-2xl bg-[#FACC15]/90 border border-white/25 text-[#06111F] font-display font-bold text-xs active:scale-95 shadow-lg"
            >
              <ArrowDown className="w-4 h-4" /> SLAM
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                smashActionRef.current?.('right');
              }}
              className="flex items-center gap-1 px-4 py-3 rounded-2xl bg-[#0891B2]/90 border border-white/25 text-white font-display font-bold text-xs active:scale-95 shadow-lg"
            >
              CROSS <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {hud.bossActive && (
            <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-[#FACC15]/95 text-[#071122] font-display font-extrabold text-xs flex items-center gap-1.5 shadow-xl">
              <Zap className="w-4 h-4" /> MASH ANY KEY OR TAP TO KO TITAN BAG!
            </div>
          )}
        </>
      )}
    </div>
  );
}
