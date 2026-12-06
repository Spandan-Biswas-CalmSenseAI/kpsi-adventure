import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Heart, Rocket, Zap } from 'lucide-react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteBursts, type RemoteBurst } from '../../lib/multiplayerCanvas';

type EntityKind = 'bug' | 'boss-bug' | 'code-orb' | 'coffee';

interface DeskEntity {
  id: number;
  kind: EntityKind;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  wobble: number;
  alive: boolean;
}

interface ZapBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CodeSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface DeskPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SpandanHud {
  kuhh: number;
  tasksSolved: number;
  bugsFixed: number;
  deploys: number;
  combo: number;
  hearts: number;
  compilePct: number;
  caffeinePct: number;
  flowActive: boolean;
  flowLeft: number;
  shockCooldown: number;
  appMilestone: string;
}

const APP_MILESTONES = [
  'v0.1 Setup',
  'v1.0 Auth',
  'v2.0 Dark UI',
  'v3.0 Live API',
  'v4.0 AI Bot',
  'v5.0 Production',
  'v6.0 IPO!!',
];

const BUG_NAMES = ['404', 'NullPtr', 'CORS', 'NaN', 'Crash', 'TypeErr'];
const CODE_NAMES = ['{✓}', '<tsx>', 'async', 'git+', 'npm!'];

export function SpandanCoderGame({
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
    tapAt: (clientX: number, clientY: number) => void;
    triggerAiZap: () => void;
  }>({
    tapAt: () => {},
    triggerAiZap: () => {},
  });

  const [hud, setHud] = useState<SpandanHud>({
    kuhh: 0,
    tasksSolved: 0,
    bugsFixed: 0,
    deploys: 0,
    combo: 0,
    hearts: 4,
    compilePct: 0,
    caffeinePct: 30,
    flowActive: false,
    flowLeft: 0,
    shockCooldown: 0,
    appMilestone: APP_MILESTONES[0],
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let nextId = 1;

    const getDesk = () => {
      const cx = vw * 0.5;
      const deskY = vh * 0.72;
      const monY = deskY - 65;
      return { cx, deskY, monY };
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
    let tasksSolved = 0; // code orbs compiled
    let bugsFixed = 0;
    let deploys = 0;
    let combo = 0;
    let maxCombo = 0;
    let hearts = 4;
    let compileCharge = 0; // 0..100 -> ships version!
    let caffeineCharge = 30; // 0..100 -> triggers 3AM Flow!
    let flowTimer = 0;
    let shockCooldown = 0;
    let typeTimer = 0;
    let hurtFlash = 0;
    let shakeTimer = 0;
    let rocketY = -100;
    let rocketActive = false;

    let elapsed = 0;
    let bugTimer = 0.7;
    let codeTimer = 0.6;
    let lastHudSync = 0;
    let gameOverFired = false;

    let entities: DeskEntity[] = [];
    let beams: ZapBeam[] = [];
    let sparks: CodeSpark[] = [];
    let pops: DeskPop[] = [];

    const codeStream = Array.from({ length: 18 }, (_, i) => ({
      x: (i / 18) * vw,
      y: Math.random() * vh,
      vy: 30 + (i % 4) * 14,
      text: ['const', 'await', '=>', 'ship()', 'git', 'tsx', '{ }', 'npm'][i % 8],
    }));

    const addPop = (x: number, y: number, text: string, color = '#38BDF8') => {
      pops.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
    };

    const spawnBurst = (x: number, y: number, color: string, count = 14) => {
      const q = getQualityConfig(qualityRef.current);
      const n = Math.round(count * q.particleScale);
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, n) + Math.random() * 0.4;
        const spd = 75 + Math.random() * 195;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 3 + Math.random() * 3.5,
          color,
          life: 0.48 + Math.random() * 0.3,
          maxLife: 0.78,
        });
      }
    };

    const triggerGameOver = () => {
      if (gameOverFired) return;
      gameOverFired = true;
      const metrics = {
        tasksSolved,
        bugsFixed,
        deploys,
        maxCombo,
      };
      const kuhhPoints = MARKING_SCHEMES['spandan-coder'].computeKuhhPoints(metrics);
      const rawScore = tasksSolved * 100 + bugsFixed * 130 + deploys * 350;
      onGameOverRef.current({
        gameId: 'spandan-coder',
        rawScore,
        kuhhPoints,
        summaryMetric: `${tasksSolved} solved · ${bugsFixed} bugs · v${deploys}.0`,
        breakdown: [
          { label: 'Code Packets Compiled', value: `${tasksSolved}` },
          { label: 'Glitch Bugs Zapped', value: `${bugsFixed}` },
          { label: 'App Releases Shipped', value: `${deploys}` },
          { label: 'Best Coding Streak', value: `${maxCombo}x` },
        ],
        metrics,
      });
    };

    const addCompileProgress = (amount: number) => {
      compileCharge += amount * (flowTimer > 0 ? 1.5 : 1);
      if (compileCharge >= 100) {
        compileCharge -= 100;
        deploys += 1;
        rocketActive = true;
        const { cx, deskY } = getDesk();
        rocketY = deskY - 60;
        shakeTimer = 0.25;
        soundEngine.playFeatureShip();
        spawnBurst(cx, deskY - 80, '#FACC15', 24);
        const label = APP_MILESTONES[Math.min(APP_MILESTONES.length - 1, deploys)];
        addPop(cx, deskY - 125, `SHIPPED ${label}! +55`, '#FACC15');
      }
    };

    const spawnBug = () => {
      const { cx, deskY } = getDesk();
      const angleSide = Math.random();
      let x = 0;
      let y = 0;
      if (angleSide < 0.38) {
        x = -30;
        y = 90 + Math.random() * (deskY - 110);
      } else if (angleSide < 0.76) {
        x = vw + 30;
        y = 90 + Math.random() * (deskY - 110);
      } else {
        x = 60 + Math.random() * Math.max(100, vw - 120);
        y = -28;
      }

      const isBoss = bugsFixed > 0 && bugsFixed % 8 === 0 && Math.random() < 0.55;
      const speed =
        (isBoss ? 52 : 76 + Math.min(95, deploys * 14)) * (flowTimer > 0 ? 0.52 : 1);
      const dx = cx - x;
      const dy = deskY - 25 - y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      entities.push({
        id: nextId++,
        kind: isBoss ? 'boss-bug' : 'bug',
        label: isBoss ? 'OUTAGE!' : BUG_NAMES[Math.floor(Math.random() * BUG_NAMES.length)],
        x,
        y,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        hp: isBoss ? 3 : 1,
        maxHp: isBoss ? 3 : 1,
        radius: isBoss ? 34 : 25,
        wobble: Math.random() * Math.PI * 2,
        alive: true,
      });
    };

    const spawnCodeOrCoffee = () => {
      const fromLeft = Math.random() < 0.5;
      const isCoffee = Math.random() < 0.24;
      const y = 96 + Math.random() * Math.max(80, vh * 0.42);
      entities.push({
        id: nextId++,
        kind: isCoffee ? 'coffee' : 'code-orb',
        label: isCoffee ? 'COFFEE' : CODE_NAMES[Math.floor(Math.random() * CODE_NAMES.length)],
        x: fromLeft ? -30 : vw + 30,
        y,
        vx: (fromLeft ? 1 : -1) * (90 + Math.random() * 55),
        vy: 0,
        hp: 1,
        maxHp: 1,
        radius: 26,
        wobble: Math.random() * Math.PI * 2,
        alive: true,
      });
    };

    let localActionSeq = 0;
    let lastRemoteActionSeq = 0;
    const remoteBursts: RemoteBurst[] = [];

    const hitEntity = (ent: DeskEntity) => {
      if (!ent.alive) return;
      const { cx, monY } = getDesk();
      typeTimer = 0.28;
      localActionSeq += 1;
      multiplayerRef.current?.sendState({
        action: 'zap',
        actionX: ent.x / Math.max(1, vw),
        actionY: ent.y / Math.max(1, vh),
        actionSeq: localActionSeq,
      });

      if (ent.kind === 'bug' || ent.kind === 'boss-bug') {
        ent.hp -= 1;
        beams.push({
          x1: cx,
          y1: monY,
          x2: ent.x,
          y2: ent.y,
          color: ent.kind === 'boss-bug' ? '#FACC15' : '#38BDF8',
          life: 0.16,
          maxLife: 0.16,
        });
        if (ent.hp <= 0) {
          ent.alive = false;
          bugsFixed += 1;
          combo += 1;
          maxCombo = Math.max(maxCombo, combo);
          addCompileProgress(ent.kind === 'boss-bug' ? 35 : 16);
          caffeineCharge = Math.min(100, caffeineCharge + 9);
          soundEngine.playBugSquash();
          spawnBurst(ent.x, ent.y, ent.kind === 'boss-bug' ? '#FACC15' : '#34D399', 16);
          addPop(
            ent.x,
            ent.y - 14,
            ent.kind === 'boss-bug' ? 'BOSS CRUSHED! +35%' : `ZAP ${ent.label}!`,
            ent.kind === 'boss-bug' ? '#FACC15' : '#34D399',
          );
        } else {
          soundEngine.playRepHit(3);
          spawnBurst(ent.x, ent.y, '#FB923C', 7);
          addPop(ent.x, ent.y - 12, `ARMOR ${ent.hp}!`, '#FB923C');
        }
      } else if (ent.kind === 'coffee') {
        ent.alive = false;
        caffeineCharge = Math.min(100, caffeineCharge + 40);
        hearts = Math.min(4, hearts + 1);
        soundEngine.playChaiBoost();
        spawnBurst(ent.x, ent.y, '#FACC15', 16);
        addPop(ent.x, ent.y - 14, 'CAFFEINE +40% +1 HP!', '#FACC15');
      } else {
        ent.alive = false;
        tasksSolved += 1;
        combo += 1;
        maxCombo = Math.max(maxCombo, combo);
        addCompileProgress(22);
        caffeineCharge = Math.min(100, caffeineCharge + 10);
        soundEngine.playCodeCommit(combo);
        beams.push({
          x1: cx,
          y1: monY,
          x2: ent.x,
          y2: ent.y,
          color: '#A855F7',
          life: 0.16,
          maxLife: 0.16,
        });
        spawnBurst(ent.x, ent.y, '#A855F7', 12);
        addPop(ent.x, ent.y - 12, `COMPILED ${ent.label}!`, '#D8B4FE');
      }

      if (caffeineCharge >= 100 && flowTimer <= 0) {
        caffeineCharge = 0;
        flowTimer = 8.0;
        soundEngine.playCheckpoint();
        addPop(cx, monY - 52, '3AM VIBE-CODE FLOW!!', '#FACC15');
      }
    };

    const triggerAiZap = () => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired || shockCooldown > 0) return;
      shockCooldown = 4.0;
      const { cx, monY } = getDesk();
      soundEngine.playFeatureShip();
      spawnBurst(cx, monY, '#38BDF8', 22);
      let hitCount = 0;
      for (const ent of entities) {
        if (!ent.alive) continue;
        if (ent.kind === 'bug' || ent.kind === 'boss-bug') {
          ent.hp = 1; // strip armor & zap!
          hitEntity(ent);
          hitCount += 1;
        }
      }
      addPop(cx, monY - 46, hitCount > 0 ? `AI COPILOT ZAP (${hitCount})!` : 'AI PULSE!', '#38BDF8');
    };

    actionsRef.current = {
      tapAt: (clientX, clientY) => {
        if (phaseRef.current !== 'PLAYING' || gameOverFired) return;
        const rect = canvas.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;

        // Generous hit detection prioritizing bugs over orbs
        let best: DeskEntity | null = null;
        let bestDist = Infinity;
        for (const ent of entities) {
          if (!ent.alive) continue;
          const d = Math.hypot(px - ent.x, py - ent.y);
          if (d <= ent.radius + 26 && d < bestDist) {
            bestDist = d;
            best = ent;
          }
        }
        if (best) {
          hitEntity(best);
        }
      },
      triggerAiZap,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        triggerAiZap();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const update = (dt: number) => {
      elapsed += dt;
      if (typeTimer > 0) typeTimer = Math.max(0, typeTimer - dt);
      if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt * 2.4);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (flowTimer > 0) flowTimer = Math.max(0, flowTimer - dt);
      if (shockCooldown > 0) shockCooldown = Math.max(0, shockCooldown - dt);

      if (rocketActive) {
        rocketY -= 440 * dt;
        if (Math.random() < 0.7) {
          sparks.push({
            x: vw * 0.5 + (Math.random() - 0.5) * 12,
            y: rocketY + 24,
            vx: (Math.random() - 0.5) * 55,
            vy: 90,
            size: 3.5,
            color: '#FACC15',
            life: 0.35,
            maxLife: 0.35,
          });
        }
        if (rocketY < -60) rocketActive = false;
      }

      for (const cs of codeStream) {
        cs.y += cs.vy * dt;
        if (cs.y > vh + 20) {
          cs.y = -20;
          cs.x = Math.random() * vw;
        }
      }

      bugTimer -= dt;
      if (bugTimer <= 0) {
        spawnBug();
        bugTimer = Math.max(0.85, 1.85 - deploys * 0.14);
      }

      codeTimer -= dt;
      if (codeTimer <= 0) {
        spawnCodeOrCoffee();
        codeTimer = 1.6 + Math.random() * 0.8;
      }

      const { cx, deskY } = getDesk();

      for (const ent of entities) {
        if (!ent.alive) continue;
        ent.wobble += dt * 6;
        if (ent.kind === 'bug' || ent.kind === 'boss-bug') {
          ent.x += (ent.vx + Math.sin(ent.wobble) * 18) * dt;
          ent.y += ent.vy * dt;
          if (Math.hypot(ent.x - cx, ent.y - (deskY - 20)) < 48) {
            ent.alive = false;
            if (flowTimer > 0) {
              bugsFixed += 1;
              soundEngine.playBugSquash();
              spawnBurst(ent.x, ent.y, '#FACC15', 12);
              addPop(ent.x, ent.y - 16, 'FLOW FIREWALL!', '#FACC15');
            } else {
              hearts -= 1;
              combo = 0;
              hurtFlash = 0.55;
              shakeTimer = 0.28;
              soundEngine.playHit();
              spawnBurst(ent.x, ent.y, '#EF4444', 14);
              addPop(cx, deskY - 68, `${ent.label} CRASH! -1 HP`, '#F87171');
              if (hearts <= 0) {
                triggerGameOver();
                return;
              }
            }
          }
        } else {
          ent.x += ent.vx * dt;
          ent.y += Math.sin(ent.wobble) * 24 * dt;
          if (ent.x < -60 || ent.x > vw + 60) ent.alive = false;
        }
      }
      entities = entities.filter((e) => e.alive);

      for (const b of beams) b.life -= dt;
      beams = beams.filter((b) => b.life > 0);

      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
      }
      sparks = sparks.filter((s) => s.life > 0);

      for (const p of pops) {
        p.y -= 32 * dt;
        p.life -= dt;
      }
      pops = pops.filter((p) => p.life > 0);

      if (elapsed - lastHudSync >= 0.05) {
        lastHudSync = elapsed;
        const kuhh = MARKING_SCHEMES['spandan-coder'].computeKuhhPoints({
          tasksSolved,
          bugsFixed,
          deploys,
          maxCombo,
        });
        setHud({
          kuhh,
          tasksSolved,
          bugsFixed,
          deploys,
          combo,
          hearts,
          compilePct: Math.round(compileCharge),
          caffeinePct: Math.round(caffeineCharge),
          flowActive: flowTimer > 0,
          flowLeft: Number(flowTimer.toFixed(1)),
          shockCooldown: Number(shockCooldown.toFixed(1)),
          appMilestone: APP_MILESTONES[Math.min(APP_MILESTONES.length - 1, deploys)],
        });
        multiplayerRef.current?.sendState({
          score: bugsFixed + tasksSolved,
          kuhh,
          alive: hearts > 0,
        });
      }

      const mpCheck = multiplayerRef.current;
      if (mpCheck?.active && mpCheck.remoteState.actionSeq > lastRemoteActionSeq) {
        lastRemoteActionSeq = mpCheck.remoteState.actionSeq;
        remoteBursts.push({
          x: (mpCheck.remoteState.actionX || 0.5) * vw,
          y: (mpCheck.remoteState.actionY || 0.5) * vh,
          color: mpCheck.remoteColor,
          label: `${mpCheck.remoteName} ZAP!`,
          life: 0.5,
          maxLife: 0.5,
        });
      }
      for (let i = remoteBursts.length - 1; i >= 0; i--) {
        remoteBursts[i].life -= dt;
        if (remoteBursts[i].life <= 0) remoteBursts.splice(i, 1);
      }
    };

    const draw = () => {
      const { cx, deskY, monY } = getDesk();
      const inFlow = flowTimer > 0;

      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      }

      // 3AM Cyber Room Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#060412');
      bg.addColorStop(0.58, inFlow ? '#240E4D' : '#130D2B');
      bg.addColorStop(1, '#080E1C');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Subtle Falling Code Matrix
      ctx.save();
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = inFlow ? 'rgba(250, 204, 21, 0.22)' : 'rgba(168, 85, 247, 0.18)';
      for (const cs of codeStream) {
        ctx.fillText(cs.text, cs.x, cs.y);
      }
      ctx.restore();

      // Spandan's Dual Monitors & Desk Workbench
      ctx.save();
      ctx.translate(cx, deskY);

      if (getQualityConfig(qualityRef.current).enableGlow) {
        const g = ctx.createRadialGradient(0, -55, 15, 0, -55, 155);
        g.addColorStop(0, inFlow ? 'rgba(250, 204, 21, 0.36)' : 'rgba(168, 85, 247, 0.28)');
        g.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -55, 155, 0, Math.PI * 2);
        ctx.fill();
      }

      // Left & Right Glowing Monitors showing Live App Version!
      const monW = Math.min(116, vw * 0.25);
      ctx.fillStyle = '#0B1120';
      ctx.strokeStyle = inFlow ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-monW - 18, -112, monW, 74, 10);
      ctx.roundRect(18, -112, monW, 74, 10);
      ctx.fill();
      ctx.stroke();

      // Code lines on Left Monitor + Live Compile Bar on Right Monitor
      ctx.fillStyle = '#A855F7';
      ctx.fillRect(-monW - 8, -98, monW * 0.55, 6);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-monW - 8, -84, monW * 0.78, 5);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(-monW - 8, -72, monW * 0.65, 5);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-monW - 8, -60, monW * 0.45, 5);

      ctx.fillStyle = '#34D399';
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(APP_MILESTONES[Math.min(APP_MILESTONES.length - 1, deploys)], 18 + monW / 2, -82);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(28, -66, monW - 20, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.roundRect(28, -66, ((monW - 20) * compileCharge) / 100, 12, 6);
      ctx.fill();

      // Desk Surface
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = inFlow ? '#FACC15' : '#A855F7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-Math.min(220, vw * 0.44), -8, Math.min(440, vw * 0.88), 52, 14);
      ctx.fill();
      ctx.stroke();

      // Spandan Sitting & Typing at Center!
      const bob = typeTimer > 0 ? Math.sin(elapsed * 32) * 3 : Math.sin(elapsed * 3) * 2;
      ctx.save();
      ctx.translate(0, bob);
      ctx.fillStyle = '#6366F1';
      ctx.beginPath();
      ctx.roundRect(-26, -34, 52, 42, 12);
      ctx.fill();
      ctx.fillStyle = '#E5AE84';
      ctx.beginPath();
      ctx.arc(0, -50, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, -56, 20, Math.PI, 0);
      ctx.fill();
      // Headphones
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -52, 22, Math.PI, 0);
      ctx.stroke();
      // Glasses
      ctx.fillStyle = '#0B1120';
      ctx.strokeStyle = inFlow ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-14, -54, 11, 8);
      ctx.strokeRect(-14, -54, 11, 8);
      ctx.fillRect(3, -54, 11, 8);
      ctx.strokeRect(3, -54, 11, 8);

      // Typing hands
      const handOff = typeTimer > 0 ? Math.sin(elapsed * 40) * 6 : 0;
      ctx.fillStyle = '#E5AE84';
      ctx.beginPath();
      ctx.arc(-16, 4 + handOff, 6, 0, Math.PI * 2);
      ctx.arc(16, 4 - handOff, 6, 0, Math.PI * 2);
      ctx.fill();

      // Crisp "Spandan" Nameplate Pill directly on top of Spandan!
      ctx.font = '800 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(11, 17, 28, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-40, -96, 80, 20, 8);
      ctx.fill();
      ctx.strokeStyle = inFlow ? '#FACC15' : '#A855F7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = inFlow ? '#FEF08A' : '#E9D5FF';
      ctx.fillText('Spandan', 0, -82);
      ctx.restore();
      ctx.restore();

      // Zap Beams
      for (const b of beams) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo((b.x1 + b.x2) / 2 + (Math.random() - 0.5) * 18, (b.y1 + b.y2) / 2 - 14);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Bugs, Boss Bugs, Code Orbs & Coffee Cups!
      for (const ent of entities) {
        ctx.save();
        ctx.translate(ent.x, ent.y);
        if (ent.kind === 'bug' || ent.kind === 'boss-bug') {
          const isBoss = ent.kind === 'boss-bug';
          ctx.fillStyle = isBoss ? '#991B1B' : '#EF4444';
          ctx.strokeStyle = isBoss ? '#FACC15' : '#FEF08A';
          ctx.lineWidth = isBoss ? 3.5 : 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, ent.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Crawling legs
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 2.5;
          for (const sy of [-8, 0, 8]) {
            ctx.beginPath();
            ctx.moveTo(-ent.radius + 2, sy);
            ctx.lineTo(-ent.radius - 9, sy + Math.sin(ent.wobble + sy) * 3);
            ctx.moveTo(ent.radius - 2, sy);
            ctx.lineTo(ent.radius + 9, sy - Math.sin(ent.wobble + sy) * 3);
            ctx.stroke();
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 ${isBoss ? 11 : 10}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.fillText(ent.label, 0, 3);
          if (isBoss) {
            ctx.fillStyle = '#FACC15';
            ctx.fillText(`${ent.hp} HP`, 0, -ent.radius - 6);
          }
        } else if (ent.kind === 'coffee') {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-18, -20, 36, 40, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#08101E';
          ctx.font = '800 9px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('COFFEE', 0, 3);
        } else {
          ctx.fillStyle = '#1E1B4B';
          ctx.strokeStyle = '#A855F7';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, ent.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E9D5FF';
          ctx.font = '800 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(ent.label, 0, 4);
        }
        ctx.restore();
      }

      if (rocketActive) {
        ctx.save();
        ctx.translate(cx, rocketY);
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(15, 12);
        ctx.lineTo(-15, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const s of sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const p of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.font = '800 14px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#08101E';
        ctx.fillText(p.text, p.x + 1, p.y + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      if (hurtFlash > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${hurtFlash * 0.45})`;
        ctx.fillRect(0, 0, vw, vh);
      }

      drawRemoteBursts(ctx, remoteBursts);

      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();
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
          actionsRef.current.tapAt(e.clientX, e.clientY);
        }}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none fixed top-3 left-3 right-[144px] sm:right-48 z-10 flex flex-wrap items-center gap-2">
            <div className="bg-[#0B1120]/90 backdrop-blur-sm border border-[#A855F7]/45 rounded-xl px-3 py-1.5 flex items-center gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#C084FC]">
                  Kuhh
                </div>
                <div className="font-mono text-base sm:text-lg font-extrabold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.kuhh.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-[#F8FAFC]/15" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                  App · Build {hud.compilePct}%
                </div>
                <div className="font-mono text-xs sm:text-sm font-bold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.appMilestone}
                </div>
              </div>
            </div>

            <div className="bg-[#0B1120]/90 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 ${
                    i < hud.hearts ? 'text-[#F43F5E] fill-[#F43F5E]' : 'text-[#475569]'
                  }`}
                />
              ))}
              {hud.flowActive ? (
                <span className="ml-1 inline-flex items-center gap-0.5 text-xs font-mono font-extrabold text-[#FACC15]">
                  <Flame className="w-3.5 h-3.5" />
                  {hud.flowLeft}s
                </span>
              ) : (
                <span className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-[#FDE68A]">
                  <Coffee className="w-3.5 h-3.5" />
                  {hud.caffeinePct}%
                </span>
              )}
            </div>
          </div>

          <div className="fixed bottom-3 inset-x-3 z-20 flex items-center justify-between gap-3 pointer-events-none pb-[env(safe-area-inset-bottom)]">
            <div className="px-3.5 py-2 rounded-xl bg-[#0B1120]/86 border border-[#A855F7]/35 text-[11px] font-bold text-[#E9D5FF] flex items-center gap-1.5">
              <Rocket className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Tap Bugs, Code Orbs & Coffee!</span>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                actionsRef.current.triggerAiZap();
              }}
              disabled={hud.shockCooldown > 0}
              className={`pointer-events-auto min-h-[50px] px-4 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center gap-1.5 active:scale-95 touch-none select-none cursor-pointer border ${
                hud.shockCooldown > 0
                  ? 'bg-[#1E293B]/90 border-[#475569] text-[#94A3B8]'
                  : 'bg-[#38BDF8] border-[#FFFFFF] text-[#08101E] shadow-[0_0_20px_rgba(56,189,248,0.5)]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>{hud.shockCooldown > 0 ? `AI ZAP (${hud.shockCooldown}s)` : 'AI ZAP (SPACE)'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
