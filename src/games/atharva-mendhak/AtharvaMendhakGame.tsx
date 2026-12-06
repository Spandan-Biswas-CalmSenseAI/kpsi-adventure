import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Flame, Heart, Sparkles, Zap } from 'lucide-react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteNameTag } from '../../lib/multiplayerCanvas';

type PadKind = 'lily' | 'sinking' | 'lotus' | 'spring';

interface LilyPad {
  id: number;
  row: number;
  x: number;
  y: number;
  radius: number;
  kind: PadKind;
  driftSpeed: number;
  driftPhase: number;
  sinkTimer: number; // >0 when sinking
  sunk: boolean;
  notchAngle: number;
  cleared: boolean;
  hasDew: boolean;
}

type BugKind = 'fly' | 'dragonfly' | 'wasp' | 'firefly';

interface PondBug {
  id: number;
  kind: BugKind;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  phase: number;
  radius: number;
  alive: boolean;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface PopText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TongueState {
  active: boolean;
  progress: number; // 0..1 out, 1..2 back
  targetX: number;
  targetY: number;
  caughtBugId: number | null;
}

interface HudState {
  kuhh: number;
  bugs: number;
  dragonflies: number;
  padsCleared: number;
  combo: number;
  hearts: number;
  feverPct: number;
  feverActive: boolean;
}

export function AtharvaMendhakGame({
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

  const actionsRef = useRef<{
    leapDir: (dir: -1 | 0 | 1) => void;
    lashNearest: () => void;
    handlePoint: (clientX: number, clientY: number) => void;
  }>({
    leapDir: () => {},
    lashNearest: () => {},
    handlePoint: () => {},
  });

  const [hud, setHud] = useState<HudState>({
    kuhh: 0,
    bugs: 0,
    dragonflies: 0,
    padsCleared: 0,
    combo: 0,
    hearts: 3,
    feverPct: 0,
    feverActive: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let nextId = 1;

    const getPlayBounds = () => {
      const playW = Math.min(vw - 16, 620);
      const left = (vw - playW) / 2;
      return { left, right: left + playW, width: playW };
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

    // Game State
    const ROW_SPACING = 112;
    let pads: LilyPad[] = [];
    let bugs: PondBug[] = [];
    let ripples: Ripple[] = [];
    let particles: Particle[] = [];
    let pops: PopText[] = [];
    let highestRow = 0;

    // Frog state
    const frog = {
      x: vw / 2,
      y: vh * 0.68,
      padId: 0,
      jumping: false,
      jumpT: 0,
      jumpDuration: 0.24,
      startX: vw / 2,
      startY: vh * 0.68,
      targetX: vw / 2,
      targetY: vh * 0.68,
      targetPadId: 0,
      facing: 0,
      invuln: 0,
      croakTimer: 0,
      squash: 0,
    };

    const tongue: TongueState = {
      active: false,
      progress: 0,
      targetX: 0,
      targetY: 0,
      caughtBugId: null,
    };

    let cameraY = 0; // world offset: screenY = worldY - cameraY
    let scrollSpeed = 24;
    let elapsed = 0;
    let bugsCaught = 0;
    let dragonfliesCaught = 0;
    let padsCleared = 0;
    let combo = 0;
    let maxCombo = 0;
    let comboTimer = 0;
    let hearts = 3;
    let feverMeter = 0; // 0..100
    let feverTimer = 0;
    let feversTriggered = 0;
    let shakeTimer = 0;
    let bugSpawnTimer = 0.6;
    let gameOverFired = false;
    let lastHudSync = 0;

    // Living pond ambience: swimming koi/tadpoles & twilight fireflies
    const pondSwimmers = Array.from({ length: 6 }, (_, i) => ({
      x: (i * 130 + 60) % Math.max(300, vw),
      yOffset: 90 + (i % 5) * 110,
      vx: (i % 2 === 0 ? 1 : -1) * (26 + (i % 3) * 14),
      size: 6 + (i % 3) * 2.5,
      color: i % 3 === 0 ? 'rgba(251, 146, 60, 0.38)' : 'rgba(110, 231, 183, 0.28)',
      phase: i * 1.4,
    }));
    const pondFireflies = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 173 + 29) % 100) / 100,
      y: ((i * 89 + 41) % 100) / 100,
      r: 2 + (i % 3) * 1.1,
      phase: i * 0.9,
    }));

    const addRipple = (x: number, y: number, maxR = 46, color = 'rgba(167, 243, 208, 0.55)') => {
      ripples.push({ x, y, r: 8, maxR, alpha: 0.85, color });
    };

    const addParticles = (x: number, y: number, color: string, count: number) => {
      const scale = getQualityConfig(qualityRef.current).particleScale;
      const n = Math.round(count * scale);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.5 + Math.random() * 3.5,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
        });
      }
    };

    const addPop = (x: number, y: number, text: string, color = '#BEF264') => {
      pops.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    };

    const spawnRow = (rowIndex: number) => {
      const { left, width } = getPlayBounds();
      const worldY = -rowIndex * ROW_SPACING;
      const count = rowIndex === 0 ? 1 : rowIndex % 3 === 0 ? 2 : 3;
      const margin = Math.min(54, width * 0.14);
      const usableW = Math.max(120, width - margin * 2);

      for (let i = 0; i < count; i++) {
        const slotCenter =
          count === 1
            ? left + width / 2
            : left + margin + (usableW * i) / (count - 1) + (Math.random() - 0.5) * 28;
        const clampedX = Math.max(left + 44, Math.min(left + width - 44, slotCenter));

        let kind: PadKind = 'lily';
        if (rowIndex > 1) {
          const r = Math.random();
          if (r < 0.14) kind = 'spring';
          else if (r < 0.36) kind = 'lotus';
          else if (r < 0.56) kind = 'sinking';
        }

        pads.push({
          id: nextId++,
          row: rowIndex,
          x: clampedX,
          y: worldY + (Math.random() - 0.5) * 14,
          radius: rowIndex === 0 ? 44 : kind === 'spring' ? 35 : 37,
          kind,
          driftSpeed: kind === 'lotus' ? (Math.random() < 0.5 ? -1 : 1) * (32 + Math.random() * 24) : 0,
          driftPhase: Math.random() * Math.PI * 2,
          sinkTimer: 0,
          sunk: false,
          notchAngle: Math.random() * Math.PI * 2,
          cleared: rowIndex === 0,
          hasDew: rowIndex > 0 && Math.random() < 0.45,
        });
      }
      highestRow = Math.max(highestRow, rowIndex);
    };

    const spawnBug = () => {
      const { left, width } = getPlayBounds();
      const fromLeft = Math.random() < 0.5;
      const roll = Math.random();
      let kind: BugKind = 'fly';
      if (roll < 0.14 && (hearts < 4 || Math.random() < 0.45)) kind = 'firefly';
      else if (roll < 0.36) kind = 'dragonfly';
      else if (roll < 0.50 && elapsed > 6) kind = 'wasp';

      const worldY = cameraY + 85 + Math.random() * (vh * 0.58);
      const speed =
        kind === 'dragonfly'
          ? 135 + Math.random() * 40
          : kind === 'firefly'
            ? 88 + Math.random() * 28
            : kind === 'wasp'
              ? 88 + Math.random() * 32
              : 65 + Math.random() * 32;

      bugs.push({
        id: nextId++,
        kind,
        x: fromLeft ? left - 26 : left + width + 26,
        y: worldY,
        baseY: worldY,
        vx: fromLeft ? speed : -speed,
        phase: Math.random() * Math.PI * 2,
        radius: kind === 'dragonfly' ? 22 : kind === 'firefly' ? 20 : kind === 'wasp' ? 17 : 18,
        alive: true,
      });
    };

    // Initialize rows
    for (let r = 0; r <= 9; r++) {
      spawnRow(r);
    }
    const startPad = pads[0];
    frog.x = startPad.x;
    frog.y = startPad.y;
    frog.padId = startPad.id;
    cameraY = frog.y - vh * 0.68;

    for (let i = 0; i < 4; i++) {
      spawnBug();
      bugs[i].x = getPlayBounds().left + 60 + Math.random() * (getPlayBounds().width - 120);
    }

    const triggerGameOver = () => {
      if (gameOverFired) return;
      gameOverFired = true;
      const metrics = {
        bugs: bugsCaught,
        dragonflies: dragonfliesCaught,
        padsCleared,
        maxCombo,
        fevers: feversTriggered,
      };
      const kuhhPoints = MARKING_SCHEMES['atharva-mendhak'].computeKuhhPoints(metrics);
      const rawScore = bugsCaught * 100 + dragonfliesCaught * 250 + padsCleared * 40 + maxCombo * 60;
      onGameOverRef.current({
        gameId: 'atharva-mendhak',
        rawScore,
        kuhhPoints,
        summaryMetric: `${bugsCaught} bugs · ${padsCleared} pads · ${maxCombo}x combo`,
        breakdown: [
          { label: 'Pond Bugs Snatched', value: `${bugsCaught}` },
          { label: 'Golden Dragonflies', value: `${dragonfliesCaught}` },
          { label: 'Lily Pads Hopped', value: `${padsCleared}` },
          { label: 'Best Combo Streak', value: `${maxCombo}x` },
        ],
        metrics,
      });
    };

    const damageFrog = (reasonText: string) => {
      if (frog.invuln > 0 || gameOverFired) return;
      hearts -= 1;
      combo = 0;
      comboTimer = 0;
      shakeTimer = 0.28;
      frog.invuln = 1.6;
      soundEngine.playHit();
      addPop(frog.x, frog.y - 30, reasonText, '#F87171');
      addParticles(frog.x, frog.y, '#F87171', 14);
      if (hearts <= 0) {
        triggerGameOver();
      }
    };

    const leapToPad = (pad: LilyPad) => {
      if (frog.jumping || pad.sunk || pad.id === frog.padId) return;
      frog.jumping = true;
      frog.jumpT = 0;
      frog.jumpDuration = 0.21;
      frog.startX = frog.x;
      frog.startY = frog.y;
      frog.targetX = pad.x;
      frog.targetY = pad.y;
      frog.targetPadId = pad.id;
      frog.facing = Math.atan2(pad.y - frog.y, pad.x - frog.x);
      frog.croakTimer = 0.16;
      soundEngine.playRibbit();
      addRipple(frog.x, frog.y, 44, 'rgba(132, 204, 22, 0.55)');
    };

    const leapDirection = (dir: -1 | 0 | 1) => {
      if (phaseRef.current !== 'PLAYING' || frog.jumping) return;
      const currentPad = pads.find((p) => p.id === frog.padId);
      const currentRow = currentPad ? currentPad.row : Math.round(-frog.y / ROW_SPACING);

      // Prefer pads in next row (+1), or same row sideways if moving left/right
      const nextRowPads = pads.filter((p) => !p.sunk && p.row === currentRow + 1);
      const sameRowPads = pads.filter((p) => !p.sunk && p.row === currentRow && p.id !== frog.padId);

      let chosen: LilyPad | null = null;
      if (dir === 0) {
        // Pick closest pad in next row
        let bestDist = Infinity;
        for (const p of nextRowPads) {
          const d = Math.abs(p.x - frog.x);
          if (d < bestDist) {
            bestDist = d;
            chosen = p;
          }
        }
      } else {
        // Try nextRow pad on that side first, else same-row pad on that side, else closest nextRow pad
        const sidedNext = nextRowPads.filter((p) => (dir < 0 ? p.x < frog.x + 12 : p.x > frog.x - 12));
        if (sidedNext.length > 0) {
          sidedNext.sort((a, b) => Math.abs(a.x - (frog.x + dir * 120)) - Math.abs(b.x - (frog.x + dir * 120)));
          chosen = sidedNext[0];
        } else {
          const sidedSame = sameRowPads.filter((p) => (dir < 0 ? p.x < frog.x - 18 : p.x > frog.x + 18));
          if (sidedSame.length > 0) {
            sidedSame.sort((a, b) => Math.abs(a.x - frog.x) - Math.abs(b.x - frog.x));
            chosen = sidedSame[0];
          } else if (nextRowPads.length > 0) {
            nextRowPads.sort((a, b) => Math.abs(a.x - frog.x) - Math.abs(b.x - frog.x));
            chosen = nextRowPads[0];
          }
        }
      }

      if (chosen) {
        leapToPad(chosen);
      }
    };

    const fireTongue = (worldTargetX: number, worldTargetY: number) => {
      if (phaseRef.current !== 'PLAYING' || tongue.active) return;
      const maxRange = feverTimer > 0 ? 370 : 285;
      const dx = worldTargetX - frog.x;
      const dy = worldTargetY - frog.y;
      const dist = Math.hypot(dx, dy) || 1;
      const clampedDist = Math.min(dist, maxRange);
      tongue.active = true;
      tongue.progress = 0;
      tongue.targetX = frog.x + (dx / dist) * clampedDist;
      tongue.targetY = frog.y + (dy / dist) * clampedDist;
      tongue.caughtBugId = null;
      frog.facing = Math.atan2(dy, dx);
      frog.croakTimer = 0.14;
      soundEngine.playTongueSnap(combo + 1);
    };

    const lashNearestBug = () => {
      if (phaseRef.current !== 'PLAYING' || tongue.active) return;
      const maxRange = feverTimer > 0 ? 380 : 295;
      let best: PondBug | null = null;
      let bestScore = Infinity;
      for (const b of bugs) {
        if (!b.alive) continue;
        // Avoid auto-targeting wasps unless in fever mode
        if (b.kind === 'wasp' && feverTimer <= 0) continue;
        const d = Math.hypot(b.x - frog.x, b.y - frog.y);
        if (d <= maxRange) {
          const weight = b.kind === 'firefly' ? d * 0.55 : b.kind === 'dragonfly' ? d * 0.65 : d;
          if (weight < bestScore) {
            bestScore = weight;
            best = b;
          }
        }
      }
      if (best) {
        fireTongue(best.x, best.y);
      } else {
        // Lash straight forward
        fireTongue(frog.x, frog.y - 190);
      }
    };

    const handleCanvasPoint = (clientX: number, clientY: number) => {
      if (phaseRef.current !== 'PLAYING') return;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const worldX = sx;
      const worldY = sy + cameraY;

      // 1. Check if player tapped near a bug (generous 72px radius for mobile fingers)
      let tappedBug: PondBug | null = null;
      let bestBugDist = 72;
      for (const b of bugs) {
        if (!b.alive) continue;
        const d = Math.hypot(b.x - worldX, b.y - worldY);
        if (d < bestBugDist) {
          bestBugDist = d;
          tappedBug = b;
        }
      }
      if (tappedBug) {
        fireTongue(tappedBug.x, tappedBug.y);
        return;
      }

      // 2. Check if player tapped a reachable lily pad
      let tappedPad: LilyPad | null = null;
      let bestPadDist = 66;
      for (const p of pads) {
        if (p.sunk || p.id === frog.padId) continue;
        const d = Math.hypot(p.x - worldX, p.y - worldY);
        const reach = Math.hypot(p.x - frog.x, p.y - frog.y);
        if (d < bestPadDist && reach < 275) {
          bestPadDist = d;
          tappedPad = p;
        }
      }
      if (tappedPad) {
        leapToPad(tappedPad);
        return;
      }

      // 3. Otherwise whip tongue toward tapped spot
      addRipple(worldX, worldY, 34, 'rgba(190, 242, 100, 0.5)');
      fireTongue(worldX, worldY);
    };

    actionsRef.current = {
      leapDir: leapDirection,
      lashNearest: lashNearestBug,
      handlePoint: handleCanvasPoint,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        leapDirection(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        leapDirection(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        leapDirection(0);
      } else if (e.key === ' ' || e.key === 'Shift') {
        e.preventDefault();
        lashNearestBug();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Main loop
    let rafId = 0;
    let lastTime = performance.now();

    const update = (dt: number) => {
      elapsed += dt;
      scrollSpeed = Math.min(76, 17 + elapsed * 0.95);

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (frog.invuln > 0) frog.invuln = Math.max(0, frog.invuln - dt);
      if (frog.croakTimer > 0) frog.croakTimer = Math.max(0, frog.croakTimer - dt);
      if (frog.squash > 0) frog.squash = Math.max(0, frog.squash - dt * 4);

      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }

      if (feverTimer > 0) {
        feverTimer = Math.max(0, feverTimer - dt);
        feverMeter = (feverTimer / 8.5) * 100;
      }

      // Smooth upward pond drift + follow frog
      cameraY -= scrollSpeed * dt;
      const desiredCam = frog.y - vh * (vw < 1024 ? 0.58 : 0.64);
      if (desiredCam < cameraY) {
        cameraY += (desiredCam - cameraY) * Math.min(1, dt * 6.5);
      }

      // Spawn more lily pad rows above viewport
      while (-highestRow * ROW_SPACING > cameraY - 220) {
        spawnRow(highestRow + 1);
      }

      // Update lily pads
      const { left, right } = getPlayBounds();
      for (const p of pads) {
        if (p.kind === 'lotus' && !p.sunk) {
          p.x += p.driftSpeed * dt;
          if (p.x < left + 42) {
            p.x = left + 42;
            p.driftSpeed = Math.abs(p.driftSpeed);
          } else if (p.x > right - 42) {
            p.x = right - 42;
            p.driftSpeed = -Math.abs(p.driftSpeed);
          }
        }
        if (p.sinkTimer > 0 && !p.sunk) {
          p.sinkTimer -= dt;
          if (p.sinkTimer <= 0) {
            p.sunk = true;
            addRipple(p.x, p.y, 48, 'rgba(56, 189, 248, 0.5)');
            if (!frog.jumping && frog.padId === p.id) {
              damageFrog('SPLASH!');
              // Rescue Atharva onto next safe pad above
              const rescue = pads.find((cand) => !cand.sunk && cand.y < frog.y - 20);
              if (rescue) {
                leapToPad(rescue);
              }
            }
          }
        }
      }
      pads = pads.filter((p) => p.y < cameraY + vh + 140);

      // Update frog jump or ride drifting pad
      if (frog.jumping) {
        frog.jumpT += dt / frog.jumpDuration;
        if (frog.jumpT >= 1) {
          frog.jumping = false;
          frog.jumpT = 0;
          frog.padId = frog.targetPadId;
          const landed = pads.find((p) => p.id === frog.padId);
          if (landed) {
            frog.x = landed.x;
            frog.y = landed.y;
            frog.squash = 1;
            addRipple(frog.x, frog.y, 52, 'rgba(190, 242, 100, 0.65)');
            if (!landed.cleared) {
              landed.cleared = true;
              padsCleared += 1;
            }
            if (landed.hasDew) {
              landed.hasDew = false;
              combo += 1;
              comboTimer = 3.6;
              if (combo > maxCombo) maxCombo = combo;
              bugsCaught += 1;
              feverMeter = Math.min(100, feverMeter + 12);
              addPop(frog.x, frog.y - 26, `LOTUS DEW! ${combo}x`, '#67E8F9');
              addParticles(frog.x, frog.y, '#38BDF8', 12);
              if (feverMeter >= 100 && feverTimer <= 0) {
                feverTimer = 8.5;
                feversTriggered += 1;
                soundEngine.playCheckpoint();
                addPop(frog.x, frog.y - 46, 'RIBBIT FEVER x2!', '#FACC15');
              }
            }
            if (landed.kind === 'sinking' && landed.sinkTimer <= 0) {
              landed.sinkTimer = 1.85;
            }
            if (landed.kind === 'spring') {
              // Auto-spring 2 rows up!
              const boostPad =
                pads.find((p) => !p.sunk && p.row === landed.row + 2) ||
                pads.find((p) => !p.sunk && p.row === landed.row + 1);
              if (boostPad) {
                addPop(frog.x, frog.y - 26, 'MEGA RIBBIT!', '#FACC15');
                addParticles(frog.x, frog.y, '#FACC15', 14);
                soundEngine.playChaiBoost();
                leapToPad(boostPad);
              }
            }
          }
        } else {
          const targetPad = pads.find((p) => p.id === frog.targetPadId);
          if (targetPad) {
            frog.targetX = targetPad.x;
            frog.targetY = targetPad.y;
          }
          const t = frog.jumpT;
          frog.x = frog.startX + (frog.targetX - frog.startX) * t;
          frog.y = frog.startY + (frog.targetY - frog.startY) * t;
        }
      } else {
        const currentPad = pads.find((p) => p.id === frog.padId);
        if (currentPad && !currentPad.sunk) {
          frog.x = currentPad.x;
          frog.y = currentPad.y;
        }
      }

      // Check bottom water fall (keep frog clear of mobile thumb dock)
      const waterBottomMargin = vw < 1024 ? 92 : 36;
      if (!frog.jumping && frog.y - cameraY > vh - waterBottomMargin) {
        damageFrog('FELL IN POND!');
        const rescue = pads
          .filter((p) => !p.sunk && p.y - cameraY < vh * 0.62 && p.y - cameraY > 120)
          .sort((a, b) => Math.abs(a.x - vw / 2) - Math.abs(b.x - vw / 2))[0];
        if (rescue && !gameOverFired) {
          leapToPad(rescue);
        }
      }

      // Spawn & move bugs
      bugSpawnTimer -= dt;
      if (bugSpawnTimer <= 0 && bugs.length < 9) {
        spawnBug();
        bugSpawnTimer = Math.max(0.55, 1.35 - elapsed * 0.015);
      }

      for (const b of bugs) {
        if (!b.alive) continue;
        b.phase += dt * (b.kind === 'dragonfly' ? 8 : 5);
        b.x += b.vx * dt;
        b.y = b.baseY + Math.sin(b.phase) * (b.kind === 'dragonfly' ? 24 : 14);

        // Check wasp collision with frog
        if (b.kind === 'wasp' && !frog.jumping) {
          if (Math.hypot(b.x - frog.x, b.y - frog.y) < 30) {
            if (feverTimer > 0) {
              b.alive = false;
              bugsCaught += 1;
              addPop(b.x, b.y - 14, 'FEVER CHOMP!', '#BEF264');
              addParticles(b.x, b.y, '#BEF264', 10);
            } else {
              b.alive = false;
              damageFrog('WASP STING!');
            }
          }
        }
      }
      bugs = bugs.filter(
        (b) => b.alive && b.x > left - 80 && b.x < right + 80 && b.y < cameraY + vh + 100 && b.y > cameraY - 120,
      );

      // Update tongue lash
      if (tongue.active) {
        tongue.progress += dt * 8.4;
        const ext = tongue.progress <= 1 ? tongue.progress : Math.max(0, 2 - tongue.progress);
        const tipX = frog.x + (tongue.targetX - frog.x) * ext;
        const tipY = frog.y + (tongue.targetY - frog.y) * ext;
        const midX = (frog.x + tipX) * 0.5;
        const midY = (frog.y + tipY) * 0.5;

        if (tongue.caughtBugId === null && tongue.progress <= 1.35) {
          for (const b of bugs) {
            if (!b.alive) continue;
            const dTip = Math.hypot(b.x - tipX, b.y - tipY);
            const dMid = Math.hypot(b.x - midX, b.y - midY);
            if (Math.min(dTip, dMid) < b.radius + 30) {
              b.alive = false;
              tongue.caughtBugId = b.id;
              if (b.kind === 'wasp' && feverTimer <= 0) {
                damageFrog('OUCH WASP!');
              } else {
                const mult = feverTimer > 0 ? 2 : 1;
                combo += 1;
                comboTimer = 3.6;
                if (combo > maxCombo) maxCombo = combo;
                if (b.kind === 'firefly') {
                  bugsCaught += 2 * mult;
                  feverMeter = Math.min(100, feverMeter + 30);
                  if (hearts < 4) {
                    hearts += 1;
                    addPop(b.x, b.y - 16, 'FIREFLY +1 HEART!', '#34D399');
                  } else {
                    let chain = 0;
                    for (const extra of bugs) {
                      if (!extra.alive || extra.kind === 'wasp' || chain >= 2) continue;
                      extra.alive = false;
                      bugsCaught += mult;
                      addParticles(extra.x, extra.y, '#34D399', 10);
                      chain += 1;
                    }
                    addPop(b.x, b.y - 16, chain > 0 ? `SHOCKWAVE +${chain + 2}!` : 'FIREFLY +2!', '#34D399');
                  }
                  addParticles(b.x, b.y, '#34D399', 18);
                  soundEngine.playBloomChord();
                } else if (b.kind === 'dragonfly') {
                  dragonfliesCaught += mult;
                  bugsCaught += mult;
                  feverMeter = Math.min(100, feverMeter + 34);
                  addPop(b.x, b.y - 14, `DRAGONFLY +${25 * mult}`, '#FACC15');
                  addParticles(b.x, b.y, '#FACC15', 16);
                  soundEngine.playBloomChord();
                } else {
                  bugsCaught += mult;
                  feverMeter = Math.min(100, feverMeter + 18);
                  addPop(b.x, b.y - 12, combo > 2 ? `SLURP ${combo}x!` : 'SNATCH!', '#BEF264');
                  addParticles(b.x, b.y, '#84CC16', 10);
                }

                if (feverMeter >= 100 && feverTimer <= 0) {
                  feverTimer = 8.5;
                  feversTriggered += 1;
                  soundEngine.playCheckpoint();
                  addPop(frog.x, frog.y - 44, 'RIBBIT FEVER x2!', '#FACC15');
                  addParticles(frog.x, frog.y, '#BEF264', 22);
                }
              }
              break;
            }
          }
        }

        if (tongue.progress >= 2) {
          tongue.active = false;
        }
      }

      // Ripples, particles, pops
      for (const s of pondSwimmers) {
        s.x += s.vx * dt;
        if (s.x < left - 30) s.x = right + 25;
        else if (s.x > right + 30) s.x = left - 25;
      }

      for (const r of ripples) {
        r.r += dt * 74;
        r.alpha = Math.max(0, 1 - r.r / r.maxR) * 0.7;
      }
      ripples = ripples.filter((r) => r.r < r.maxR);

      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);

      for (const pop of pops) {
        pop.y -= dt * 42;
        pop.life -= dt;
      }
      pops = pops.filter((p) => p.life > 0);

      // Sync React HUD at ~12Hz
      const now = performance.now();
      if (now - lastHudSync > 80) {
        lastHudSync = now;
        const kuhh = MARKING_SCHEMES['atharva-mendhak'].computeKuhhPoints({
          bugs: bugsCaught,
          dragonflies: dragonfliesCaught,
          padsCleared,
          maxCombo,
        });
        setHud({
          kuhh,
          bugs: bugsCaught,
          dragonflies: dragonfliesCaught,
          padsCleared,
          combo,
          hearts,
          feverPct: Math.round(feverMeter),
          feverActive: feverTimer > 0,
        });
        multiplayerRef.current?.sendState({
          x: frog.x / Math.max(1, vw),
          y: 0.68,
          score: bugsCaught + dragonfliesCaught,
          kuhh,
          alive: hearts > 0,
          action: tongue.active ? 'tongue' : frog.jumping ? 'jump' : 'idle',
        });
      }
    };

    const draw = () => {
      const q = getQualityConfig(qualityRef.current);
      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      }

      // Monsoon Pond water backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, vh);
      if (feverTimer > 0) {
        grad.addColorStop(0, '#064E3B');
        grad.addColorStop(0.5, '#0F766E');
        grad.addColorStop(1, '#042F2E');
      } else {
        grad.addColorStop(0, '#042F2E');
        grad.addColorStop(0.55, '#0A4B47');
        grad.addColorStop(1, '#062628');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, vw, vh);

      // Soft sunlit water caustics
      if (q.enableExtraParallax) {
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.08)';
        ctx.lineWidth = 2;
        const offset = ((-cameraY * 0.4) % 90 + 90) % 90;
        for (let y = offset - 90; y < vh + 90; y += 90) {
          ctx.beginPath();
          for (let x = 0; x <= vw; x += 48) {
            const wy = y + Math.sin(x * 0.02 + elapsed * 1.4) * 10;
            if (x === 0) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }
      }

      // Pond banks & swaying monsoon reeds on widescreen desktop
      const { left, right } = getPlayBounds();
      if (left > 18) {
        ctx.fillStyle = 'rgba(6, 38, 28, 0.62)';
        ctx.fillRect(0, 0, left, vh);
        ctx.fillRect(right, 0, vw - right, vh);
        ctx.strokeStyle = 'rgba(132, 204, 22, 0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left, 0);
        ctx.lineTo(left, vh);
        ctx.moveTo(right, 0);
        ctx.lineTo(right, vh);
        ctx.stroke();

        // Swaying reeds along banks
        const reedStep = 120;
        const reedOff = ((-cameraY * 0.8) % reedStep + reedStep) % reedStep;
        for (let ry = reedOff - reedStep; ry < vh + reedStep; ry += reedStep) {
          const sway = Math.sin(elapsed * 2.2 + ry * 0.02) * 8;
          ctx.strokeStyle = '#365314';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(left - 6, ry + 18);
          ctx.quadraticCurveTo(left + 4 + sway, ry, left + 10 + sway, ry - 16);
          ctx.moveTo(right + 6, ry + 42);
          ctx.quadraticCurveTo(right - 4 - sway, ry + 24, right - 10 - sway, ry + 8);
          ctx.stroke();
        }
      }

      // Swimming koi & tadpoles beneath water surface
      for (const s of pondSwimmers) {
        const sy = ((s.yOffset - cameraY * 0.35) % (vh + 80) + (vh + 80)) % (vh + 80) - 40;
        const dir = s.vx >= 0 ? 1 : -1;
        const tailWag = Math.sin(elapsed * 9 + s.phase) * 4;
        ctx.save();
        ctx.translate(s.x, sy);
        ctx.scale(dir, 1);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.size * 1.4, s.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-s.size * 1.2, 0);
        ctx.lineTo(-s.size * 2.2, -s.size * 0.5 + tailWag);
        ctx.lineTo(-s.size * 2.2, s.size * 0.5 + tailWag);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Ripples
      for (const r of ripples) {
        const sy = r.y - cameraY;
        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, sy, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Lily Pads
      for (const p of pads) {
        if (p.sunk) continue;
        const sy = p.y - cameraY;
        if (sy < -60 || sy > vh + 60) continue;

        ctx.save();
        const wobble = p.sinkTimer > 0 ? Math.sin(elapsed * 28) * 3 : 0;
        const bob = Math.sin(elapsed * 2.2 + p.id) * 2.2;
        const shrink = p.sinkTimer > 0 ? 0.72 + (p.sinkTimer / 1.85) * 0.28 : 1;
        ctx.translate(p.x + wobble, sy + bob);
        ctx.scale(shrink, shrink);

        // Soft shadow
        ctx.fillStyle = 'rgba(2, 16, 18, 0.38)';
        ctx.beginPath();
        ctx.arc(3, 6, p.radius, 0, Math.PI * 2);
        ctx.fill();

        // Pad body with classic lily notch
        const fill =
          p.kind === 'spring'
            ? '#FACC15'
            : p.kind === 'sinking'
              ? p.sinkTimer > 0
                ? '#EA580C'
                : '#B45309'
              : p.kind === 'lotus'
                ? '#22C55E'
                : '#16A34A';
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, p.radius, p.notchAngle + 0.22, p.notchAngle + Math.PI * 2 - 0.22);
        ctx.closePath();
        ctx.fill();

        // Rim & leaf veins
        ctx.strokeStyle = p.kind === 'spring' ? '#FEF08A' : 'rgba(220, 252, 231, 0.42)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Hop guide beacon on pads directly ahead!
        const currentPadObj = pads.find((cand) => cand.id === frog.padId);
        if (currentPadObj && p.row === currentPadObj.row + 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(163, 230, 53, 0.55)';
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius + 6 + Math.sin(elapsed * 6) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Lotus blossom on drifting lotus pad
        if (p.kind === 'lotus') {
          ctx.fillStyle = '#F472B6';
          for (let k = 0; k < 5; k++) {
            const a = (k * Math.PI * 2) / 5 + elapsed * 0.4;
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, 7, 4, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'spring') {
          ctx.fillStyle = '#713F12';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BOOST', 0, 4);
        }

        // Sparkling Lotus Dew Coin pickup on pad!
        if (p.hasDew) {
          const glowR = 8 + Math.sin(elapsed * 6 + p.id) * 1.6;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.beginPath();
          ctx.arc(0, -10, glowR + 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#67E8F9';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, -10, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }

      // Tongue Lash
      if (tongue.active) {
        const ext = tongue.progress <= 1 ? tongue.progress : Math.max(0, 2 - tongue.progress);
        const fx = frog.x;
        const fy = frog.y - cameraY;
        const tx = fx + (tongue.targetX - frog.x) * ext;
        const ty = fy + (tongue.targetY - frog.y) * ext;

        ctx.save();
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx, fy - 4);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.arc(tx, ty, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Atharva the Frog!
      {
        const sy = frog.y - cameraY;
        const jumpArc = frog.jumping ? Math.sin(frog.jumpT * Math.PI) : 0;
        const scale = 1 + jumpArc * 0.34;
        const sx = scale * (1 + frog.squash * 0.16);
        const sY = scale * (1 - frog.squash * 0.14);

        ctx.save();
        ctx.translate(frog.x, sy - jumpArc * 28);
        if (frog.invuln > 0 && Math.floor(elapsed * 14) % 2 === 0) {
          ctx.globalAlpha = 0.45;
        }
        ctx.scale(sx, sY);

        // Fever golden aura
        if (feverTimer > 0 && q.enableGlow) {
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          ctx.shadowColor = '#FACC15';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Back webbed legs
        ctx.fillStyle = '#4D7C0F';
        ctx.beginPath();
        ctx.ellipse(-18, 12, 10, 7, -0.4, 0, Math.PI * 2);
        ctx.ellipse(18, 12, 10, 7, 0.4, 0, Math.PI * 2);
        ctx.fill();

        // Frog torso
        const bodyGrad = ctx.createRadialGradient(-4, -6, 4, 0, 2, 24);
        bodyGrad.addColorStop(0, '#BEF264');
        bodyGrad.addColorStop(0.6, '#65A30D');
        bodyGrad.addColorStop(1, '#3F6212');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(0, 2, 22, 19, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cream belly patch (gently breathes when idle)
        const breath = frog.jumping ? 0 : Math.sin(elapsed * 4.2) * 1.4;
        ctx.fillStyle = '#ECFCCB';
        ctx.beginPath();
        ctx.ellipse(0, 7, 13 + breath * 0.8, 9 + breath * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Croaking puffed cheeks
        if (frog.croakTimer > 0) {
          ctx.fillStyle = '#D9F99D';
          ctx.beginPath();
          ctx.arc(-16, 1, 8, 0, Math.PI * 2);
          ctx.arc(16, 1, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Big expressive frog eyes on top (with natural blink!)
        const frogBlink = (elapsed % 3.6) > 3.44;
        ctx.fillStyle = '#84CC16';
        ctx.beginPath();
        ctx.arc(-10, -13, 9, 0, Math.PI * 2);
        ctx.arc(10, -13, 9, 0, Math.PI * 2);
        ctx.fill();

        if (frogBlink) {
          ctx.strokeStyle = '#1A2E05';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-15, -14);
          ctx.lineTo(-5, -14);
          ctx.moveTo(5, -14);
          ctx.lineTo(15, -14);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(-10, -14, 6.2, 0, Math.PI * 2);
          ctx.arc(10, -14, 6.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(-10, -15, 3.2, 0, Math.PI * 2);
          ctx.arc(10, -15, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-11.2, -16.4, 1.3, 0, Math.PI * 2);
          ctx.arc(8.8, -16.4, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Happy frog smile
        ctx.strokeStyle = '#1A2E05';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -3, 8, 0.2, Math.PI - 0.2);
        ctx.stroke();

        // Tiny golden explorer crown on Atharva!
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(-8, -20);
        ctx.lineTo(-6, -29);
        ctx.lineTo(0, -24);
        ctx.lineTo(6, -29);
        ctx.lineTo(8, -20);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Floating Atharva nameplate on top of frog
        ctx.save();
        ctx.font = '800 12px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8, 16, 30, 0.86)';
        ctx.beginPath();
        ctx.roundRect(frog.x - 34, sy - 58, 68, 19, 7);
        ctx.fill();
        ctx.strokeStyle = '#84CC16';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#BEF264';
        ctx.fillText('Atharva', frog.x, sy - 44.5);
        ctx.restore();
      }

      // Bugs (Flies, Golden Dragonflies, Spiky Wasps)
      for (const b of bugs) {
        if (!b.alive) continue;
        const sy = b.y - cameraY;
        if (sy < -40 || sy > vh + 40) continue;

        ctx.save();
        ctx.translate(b.x, sy);
        const wingFlap = Math.sin(elapsed * 42 + b.id) * 0.45;

        if (b.kind === 'firefly') {
          if (q.enableGlow) {
            ctx.shadowColor = '#34D399';
            ctx.shadowBlur = 16;
          }
          ctx.fillStyle = 'rgba(167, 243, 208, 0.78)';
          ctx.beginPath();
          ctx.ellipse(-7, -6, 9, 4, -0.35 + wingFlap, 0, Math.PI * 2);
          ctx.ellipse(7, -6, 9, 4, 0.35 - wingFlap, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.arc(0, 2, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(b.vx > 0 ? -4 : 4, 3, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.kind === 'dragonfly') {
          if (q.enableGlow) {
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = 14;
          }
          // Translucent shimmering wings
          ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.beginPath();
          ctx.ellipse(-9, -6, 12, 4, -0.3 + wingFlap, 0, Math.PI * 2);
          ctx.ellipse(9, -6, 12, 4, 0.3 - wingFlap, 0, Math.PI * 2);
          ctx.fill();
          // Golden body
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.ellipse(0, 2, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFBEB';
          ctx.beginPath();
          ctx.arc(b.vx > 0 ? 9 : -9, 1, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.kind === 'wasp') {
          // Hazard ring
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 21, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          ctx.ellipse(-6, -8, 8, 4, -0.4 + wingFlap, 0, Math.PI * 2);
          ctx.ellipse(6, -8, 8, 4, 0.4 - wingFlap, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          // Warning stripes
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(-5, -7, 3, 14);
          ctx.fillRect(2, -7, 3, 14);
        } else {
          // Pond Fly
          ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
          ctx.beginPath();
          ctx.ellipse(-6, -6, 7, 4, -0.4 + wingFlap, 0, Math.PI * 2);
          ctx.ellipse(6, -6, 7, 4, 0.4 - wingFlap, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(0, 1, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(2, -1, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y - cameraY, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Pop Text
      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#08101E';
        ctx.fillText(pop.text, pop.x + 1, pop.y - cameraY + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y - cameraY);
        ctx.restore();
      }

      // Ambient pond fireflies
      if (q.enableExtraParallax) {
        for (const f of pondFireflies) {
          const fx = f.x * vw + Math.sin(elapsed * 1.4 + f.phase) * 18;
          const fy = f.y * vh + Math.cos(elapsed * 1.1 + f.phase) * 14;
          const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 3.4 + f.phase));
          ctx.fillStyle = `rgba(217, 249, 157, ${alpha})`;
          ctx.beginPath();
          ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Monsoon rain droplets on High / XHigh
      if (q.enableWeather) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 18; i++) {
          const rx = ((i * 137 + elapsed * 140) % (vw + 60)) - 30;
          const ry = ((i * 89 + elapsed * 420) % (vh + 60)) - 30;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 14);
          ctx.stroke();
        }
      }

      // Draw Player 2 Frog Partner on the Pond
      const mp = multiplayerRef.current;
      if (mp?.active && mp.remoteConnected) {
        const p2X = Math.max(40, Math.min(vw - 40, (mp.remoteState.x || 0.35) * vw));
        const p2Y = vh * 0.72 + Math.sin(elapsed * 4) * 4;
        ctx.save();
        ctx.globalAlpha = 0.88;
        // Shadow lily pad ring
        ctx.strokeStyle = mp.remoteColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p2X, p2Y + 14, 24, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Cute P2 Frog body
        ctx.fillStyle = mp.remoteColor;
        ctx.beginPath();
        ctx.ellipse(p2X, p2Y, 17, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Frog eyes
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p2X - 7, p2Y - 10, 4.5, 0, Math.PI * 2);
        ctx.arc(p2X + 7, p2Y - 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#08101E';
        ctx.beginPath();
        ctx.arc(p2X - 7, p2Y - 10, 2, 0, Math.PI * 2);
        ctx.arc(p2X + 7, p2Y - 10, 2, 0, Math.PI * 2);
        ctx.fill();
        if (mp.remoteState.action === 'tongue') {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(p2X, p2Y - 4);
          ctx.lineTo(p2X + Math.sin(elapsed * 12) * 34, p2Y - 58);
          ctx.stroke();
        }
        ctx.restore();
        drawRemoteNameTag(ctx, p2X, p2Y - 28, mp.remoteName, mp.remoteColor, mp.remoteState.kuhh);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (phaseRef.current === 'PLAYING' && !gameOverFired) {
        update(dt);
      }
      draw();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    if (finishRunRef) finishRunRef.current = triggerGameOver;

    return () => {
      if (finishRunRef) finishRunRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [runKey]);

  return (
    <div className="relative w-full h-full overflow-hidden touch-game-surface">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          e.preventDefault();
          actionsRef.current.handlePoint(e.clientX, e.clientY);
        }}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {phase === 'PLAYING' && (
        <>
          {/* Compact Non-Colliding Top HUD */}
          <div className="pointer-events-none fixed top-3 left-3 right-[144px] sm:right-48 z-10 flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="bg-[#08101E]/84 backdrop-blur-sm border border-[#84CC16]/35 rounded-xl px-3 py-1.5 flex items-center gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#BEF264]">
                  Kuhh
                </div>
                <div className="font-mono text-base sm:text-lg font-extrabold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.kuhh.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-[#F8FAFC]/15" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Bugs · Pads
                </div>
                <div className="font-mono text-xs sm:text-sm font-bold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.bugs} · {hud.padsCleared}
                </div>
              </div>
            </div>

            <div className="bg-[#08101E]/84 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 ${
                    i < hud.hearts ? 'text-[#F43F5E] fill-[#F43F5E]' : 'text-[#475569]'
                  }`}
                />
              ))}
              {hud.combo > 1 && (
                <span className="ml-1 font-mono text-xs font-extrabold text-[#FACC15] tabular-nums">
                  {hud.combo}x
                </span>
              )}
            </div>

            {/* Ribbit Fever Bar */}
            <div className="flex items-center gap-1.5 sm:gap-2 bg-[#08101E]/84 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 sm:px-3 py-1.5">
              {hud.feverActive ? (
                <Flame className="w-4 h-4 text-[#FACC15] animate-pulse shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#84CC16] shrink-0" />
              )}
              <div className="w-14 sm:w-24 h-2 rounded-full bg-[#1E293B] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.feverActive ? 'bg-[#FACC15]' : 'bg-[#84CC16]'
                  }`}
                  style={{ width: `${hud.feverPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Mobile & Touch Controls Dock (also tap directly on pond!) */}
          <div className="lg:hidden fixed bottom-4 inset-x-3 z-20 flex items-end justify-between gap-2 pb-[env(safe-area-inset-bottom)] pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                aria-label="Hop left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  actionsRef.current.leapDir(-1);
                }}
                className="w-13 h-13 rounded-2xl bg-[#0B1220]/88 border border-[#84CC16]/45 text-[#F8FAFC] flex items-center justify-center active:scale-95 touch-none select-none shadow-lg"
              >
                <ArrowLeft className="w-6 h-6 text-[#BEF264]" />
              </button>
              <button
                type="button"
                aria-label="Hop forward"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  actionsRef.current.leapDir(0);
                }}
                className="w-14 h-14 rounded-2xl bg-[#16A34A]/90 border border-[#BEF264]/60 text-[#08101E] flex items-center justify-center active:scale-95 touch-none select-none shadow-lg"
              >
                <ArrowUp className="w-7 h-7 stroke-[2.6]" />
              </button>
              <button
                type="button"
                aria-label="Hop right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  actionsRef.current.leapDir(1);
                }}
                className="w-13 h-13 rounded-2xl bg-[#0B1220]/88 border border-[#84CC16]/45 text-[#F8FAFC] flex items-center justify-center active:scale-95 touch-none select-none shadow-lg"
              >
                <ArrowRight className="w-6 h-6 text-[#BEF264]" />
              </button>
            </div>

            <button
              type="button"
              aria-label="Tongue lash nearest bug"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                actionsRef.current.lashNearest();
              }}
              className="pointer-events-auto h-14 px-5 rounded-2xl bg-[#FB7185] border-2 border-[#FECDD3] text-[#08101E] font-extrabold text-sm flex items-center gap-2 active:scale-95 touch-none select-none shadow-xl whitespace-nowrap"
            >
              <Zap className="w-5 h-5 fill-current" />
              <span>LASH</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
