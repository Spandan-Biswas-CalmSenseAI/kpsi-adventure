import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Coffee, Flame, Gauge, Heart, Sparkles, Wrench } from 'lucide-react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteBursts, type RemoteBurst } from '../../lib/multiplayerCanvas';

type CustomerType = 'commuter' | 'student' | 'driver' | 'vip';

interface Customer {
  id: number;
  slot: 0 | 1 | 2;
  kind: CustomerType;
  name: string;
  wantsMasala: boolean;
  patience: number; // 0..100
  maxPatience: number;
  shirtColor: string;
  skinTone: string;
  happyTimer: number;
}

interface PourArc {
  targetSlot: 0 | 1 | 2;
  progress: number;
  isMasala: boolean;
}

interface GasBubble {
  t: number; // 0..1 along pipe
  size: number;
  speed: number;
}

interface SteamPuff {
  x: number;
  y: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

interface PopMessage {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ModiHud {
  kuhh: number;
  cupsServed: number;
  masalaSpecials: number;
  combo: number;
  hearts: number;
  gasPct: number;
  kettleCups: number;
  brewProgress: number;
  masalaReady: boolean;
  clogged: boolean;
  clogTapsLeft: number;
  stunned: boolean;
  rushWave: number;
}

const CUSTOMER_POOL: { kind: CustomerType; name: string; shirt: string; skin: string }[] = [
  { kind: 'commuter', name: 'Office Babu', shirt: '#38BDF8', skin: '#E5B28C' },
  { kind: 'student', name: 'College Bhai', shirt: '#A855F7', skin: '#D99B72' },
  { kind: 'driver', name: 'Auto Anna', shirt: '#22C55E', skin: '#C58459' },
  { kind: 'vip', name: 'VIP Neta', shirt: '#FACC15', skin: '#E8BC96' },
];

export function ModiChaiwalaGame({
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
    pumpGas: () => void;
    toggleMasala: () => void;
    stirKettle: () => void;
    serveSlot: (slot: 0 | 1 | 2) => void;
    clearClog: () => void;
    handleTap: (clientX: number, clientY: number) => void;
  }>({
    pumpGas: () => {},
    toggleMasala: () => {},
    stirKettle: () => {},
    serveSlot: () => {},
    clearClog: () => {},
    handleTap: () => {},
  });

  const [hud, setHud] = useState<ModiHud>({
    kuhh: 0,
    cupsServed: 0,
    masalaSpecials: 0,
    combo: 0,
    hearts: 4,
    gasPct: 58,
    kettleCups: 2,
    brewProgress: 0,
    masalaReady: false,
    clogged: false,
    clogTapsLeft: 0,
    stunned: false,
    rushWave: 1,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let nextId = 1;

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

    // Responsive Layout Anchors
    const getLayout = () => {
      const stageW = Math.min(vw - 16, 720);
      const stageLeft = (vw - stageW) / 2;
      const counterY = vh * (vh < 720 ? 0.54 : 0.53);
      const customerY = counterY - Math.max(116, Math.min(132, vh * 0.19));
      const sewerY = counterY + Math.min(86, vh * 0.13);
      const slotX = [
        stageLeft + stageW * 0.2,
        stageLeft + stageW * 0.5,
        stageLeft + stageW * 0.8,
      ];
      return { stageW, stageLeft, counterY, customerY, sewerY, slotX };
    };

    // Game State
    let customers: (Customer | null)[] = [null, null, null];
    let gasPressure = 58; // 0..100 (Sweet spot: 35..85)
    let kettleCups = 2; // max 4
    let brewProgress = 0; // 0..1
    let masalaReady = false;
    let hearts = 4;
    let cupsServed = 0;
    let masalaSpecials = 0;
    let combo = 0;
    let maxCombo = 0;
    let clogsCleared = 0;
    let rushWaves = 0;
    let waveCups = 0;

    let clogActive = false;
    let clogTapsLeft = 0;
    let clogLabel = 'CHAPPAL';
    let nextClogTimer = 13;
    let stunTimer = 0;
    let burpSplashAlpha = 0;
    let shakeTimer = 0;
    let spawnCooldown = 0.6;
    let elapsed = 0;
    let lastHudSync = 0;
    let gameOverFired = false;

    let pours: PourArc[] = [];
    let bubbles: GasBubble[] = Array.from({ length: 12 }, (_, i) => ({
      t: i / 12,
      size: 4 + (i % 3) * 2,
      speed: 0.25 + (i % 4) * 0.08,
    }));
    let steam: SteamPuff[] = [];
    let pops: PopMessage[] = [];

    const addPop = (x: number, y: number, text: string, color = '#FACC15') => {
      pops.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
    };

    const spawnCustomer = (forcedSlot?: 0 | 1 | 2) => {
      const openSlots = ([0, 1, 2] as const).filter((s) => customers[s] === null);
      if (openSlots.length === 0) return;
      const slot = forcedSlot !== undefined && customers[forcedSlot] === null
        ? forcedSlot
        : openSlots[Math.floor(Math.random() * openSlots.length)];

      const isVip = Math.random() < Math.min(0.32, 0.14 + rushWaves * 0.04);
      const template = isVip
        ? CUSTOMER_POOL[3]
        : CUSTOMER_POOL[Math.floor(Math.random() * 3)];
      const wantsMasala = isVip ? true : Math.random() < Math.min(0.62, 0.34 + rushWaves * 0.05);

      customers[slot] = {
        id: nextId++,
        slot,
        kind: template.kind,
        name: template.name,
        wantsMasala,
        patience: 100,
        maxPatience: 100,
        shirtColor: template.shirt,
        skinTone: template.skin,
        happyTimer: 0,
      };
    };

    // Start with 2 friendly customers right away!
    spawnCustomer(0);
    spawnCustomer(2);

    const triggerGameOver = () => {
      if (gameOverFired) return;
      gameOverFired = true;
      const metrics = {
        cupsServed,
        masalaSpecials,
        maxCombo,
        clogsCleared,
        rushWaves,
      };
      const kuhhPoints = MARKING_SCHEMES['modi-chaiwala'].computeKuhhPoints(metrics);
      const rawScore = cupsServed * 100 + masalaSpecials * 140 + clogsCleared * 180 + rushWaves * 250;
      onGameOverRef.current({
        gameId: 'modi-chaiwala',
        rawScore,
        kuhhPoints,
        summaryMetric: `${cupsServed} chais · ${clogsCleared} clogs cleared · ${maxCombo}x streak`,
        breakdown: [
          { label: 'Kulhad Chais Served', value: `${cupsServed}` },
          { label: 'Masala & VIP Specials', value: `${masalaSpecials}` },
          { label: 'Sewage Clogs Cleared', value: `${clogsCleared}` },
          { label: 'Best Serving Streak', value: `${maxCombo}x` },
        ],
        metrics,
      });
    };

    const triggerSewageBurp = () => {
      stunTimer = 1.6;
      burpSplashAlpha = 0.9;
      shakeTimer = 0.4;
      gasPressure = 28;
      combo = 0;
      soundEngine.playSewageBurp();
      const { counterY } = getLayout();
      addPop(vw / 2, counterY - 36, 'SEWAGE BURP!! OVERPRESSURE!', '#84CC16');
      for (const c of customers) {
        if (c && c.happyTimer <= 0) {
          c.patience = Math.max(8, c.patience - 18);
        }
      }
    };

    const pumpGas = () => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired || stunTimer > 0) return;
      if (clogActive) {
        clearClog();
        return;
      }
      gasPressure += 16.5;
      soundEngine.playGasPump(gasPressure);
      const { sewerY } = getLayout();
      if (gasPressure >= 100) {
        triggerSewageBurp();
      } else if (gasPressure >= 35 && gasPressure <= 85) {
        addPop(vw / 2, sewerY - 26, '2x BIO-GAS!', '#34D399');
      }
    };

    const clearClog = () => {
      if (phaseRef.current !== 'PLAYING' || !clogActive) return;
      clogTapsLeft -= 1;
      shakeTimer = 0.08;
      soundEngine.playGasPump(70);
      const { sewerY } = getLayout();
      if (clogTapsLeft <= 0) {
        clogActive = false;
        clogsCleared += 1;
        gasPressure = Math.min(78, Math.max(55, gasPressure + 28));
        nextClogTimer = Math.max(10, 16 - rushWaves * 0.9);
        soundEngine.playCheckpoint();
        addPop(vw / 2, sewerY - 30, 'PIPE CLEARED! +30 KUHH', '#34D399');
      } else {
        addPop(vw / 2, sewerY - 24, `UNCLOG (${clogTapsLeft} LEFT)`, '#FACC15');
      }
    };

    const toggleMasala = () => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired || stunTimer > 0) return;
      masalaReady = !masalaReady;
      soundEngine.playTone(masalaReady ? 620 : 420, 0.08, 'triangle', 0.12);
    };

    const stirKettle = () => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired || stunTimer > 0) return;
      if (kettleCups >= 4) {
        const { counterY } = getLayout();
        addPop(vw / 2, counterY - 18, 'KETTLE FULL!', '#FACC15');
        return;
      }
      if (gasPressure < 15) {
        const { counterY } = getLayout();
        addPop(vw / 2, counterY - 18, 'PUMP BIO-GAS!', '#84CC16');
        soundEngine.playHit();
        return;
      }
      const boost = gasPressure >= 35 && gasPressure <= 85 ? 0.52 : 0.28;
      brewProgress += boost;
      soundEngine.playChaiPour();
      if (brewProgress >= 1) {
        brewProgress -= 1;
        kettleCups = Math.min(4, kettleCups + 1);
      }
    };

    const serveSlot = (slot: 0 | 1 | 2) => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired || stunTimer > 0) return;
      const cust = customers[slot];
      const { slotX, customerY } = getLayout();
      if (!cust || cust.happyTimer > 0) return;

      if (kettleCups <= 0) {
        addPop(slotX[slot], customerY - 10, 'NO CHAI! BOIL!', '#F87171');
        soundEngine.playHit();
        return;
      }

      if (cust.wantsMasala && !masalaReady) {
        cust.patience = Math.max(5, cust.patience - 10);
        addPop(slotX[slot], customerY - 28, 'WANTS MASALA!', '#FB923C');
        soundEngine.playHit();
        return;
      }

      // Pour piping-hot kulhad chai!
      kettleCups -= 1;
      const usedMasala = masalaReady;
      masalaReady = false;
      pours.push({ targetSlot: slot, progress: 0, isMasala: usedMasala });
      soundEngine.playChaiPour();

      cupsServed += 1;
      waveCups += 1;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;

      if (cust.wantsMasala || cust.kind === 'vip') {
        masalaSpecials += cust.kind === 'vip' ? 2 : 1;
        addPop(
          slotX[slot],
          customerY - 34,
          cust.kind === 'vip' ? 'WAH VIP CHAI!' : 'KADAK MASALA!',
          '#FACC15',
        );
      } else {
        addPop(slotX[slot], customerY - 32, combo >= 3 ? `KADAK ${combo}x!` : 'WAH MODIJI!', '#FDE047');
      }

      cust.happyTimer = 0.55;

      // Clear rush wave every 6 cups!
      if (waveCups >= 6) {
        waveCups = 0;
        rushWaves += 1;
        hearts = Math.min(4, hearts + 1);
        soundEngine.playCheckpoint();
        addPop(vw / 2, customerY - 62, `RUSH WAVE ${rushWaves} CLEARED! +35 KUHH`, '#34D399');
      }
    };

    let localActionSeq = 0;
    let lastRemoteActionSeq = 0;
    const remoteBurstsRef = { current: [] as RemoteBurst[] };

    const handleTap = (clientX: number, clientY: number) => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired) return;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      localActionSeq += 1;
      multiplayerRef.current?.sendState({
        action: 'tap',
        actionX: x / Math.max(1, vw),
        actionY: y / Math.max(1, vh),
        actionSeq: localActionSeq,
      });
      const { slotX, customerY, counterY, sewerY } = getLayout();

      // 1. Tap the brass chai kettle directly to boil faster
      if (Math.hypot(x - vw / 2, y - (counterY - 22)) < 44) {
        stirKettle();
        return;
      }

      // 2. Tap underground sewage pipe / clog area
      if (y > counterY + 34 && y < sewerY + 75) {
        if (clogActive) clearClog();
        else pumpGas();
        return;
      }

      // 3. Tap directly on any of the 3 customer slots
      if (y < counterY + 24) {
        let bestSlot: 0 | 1 | 2 = 0;
        let bestDist = Infinity;
        ([0, 1, 2] as const).forEach((s) => {
          const d = Math.hypot(x - slotX[s], y - customerY);
          if (d < bestDist) {
            bestDist = d;
            bestSlot = s;
          }
        });
        if (bestDist < 120) {
          serveSlot(bestSlot);
        }
      }
    };

    actionsRef.current = {
      pumpGas,
      toggleMasala,
      stirKettle,
      serveSlot,
      clearClog,
      handleTap,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.key === ' ') {
        e.preventDefault();
        pumpGas();
      } else if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        stirKettle();
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMasala();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        clearClog();
      } else if (e.key === '1') {
        serveSlot(0);
      } else if (e.key === '2') {
        serveSlot(1);
      } else if (e.key === '3') {
        serveSlot(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let lastTime = performance.now();

    const update = (dt: number) => {
      elapsed += dt;
      if (stunTimer > 0) stunTimer = Math.max(0, stunTimer - dt);
      if (burpSplashAlpha > 0) burpSplashAlpha = Math.max(0, burpSplashAlpha - dt * 0.55);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

      // Sewage Bio-Gas pressure drain
      const drainRate = clogActive ? 14.5 : 8.4 + rushWaves * 0.55;
      gasPressure = Math.max(0, gasPressure - drainRate * dt);

      // Auto-boil kettle using sewage bio-gas flame!
      if (kettleCups < 4 && gasPressure >= 18 && stunTimer <= 0) {
        const sweetSpot = gasPressure >= 35 && gasPressure <= 85;
        const boilRate = sweetSpot ? 0.62 : 0.28;
        brewProgress += boilRate * dt;
        if (brewProgress >= 1) {
          brewProgress -= 1;
          kettleCups = Math.min(4, kettleCups + 1);
        }
      }

      // Sewage Pipe Clogs
      if (!clogActive) {
        nextClogTimer -= dt;
        if (nextClogTimer <= 0) {
          clogActive = true;
          clogTapsLeft = 3;
          const junk = ['CHAPPAL', 'BOTTLE', 'TIN CAN'];
          clogLabel = junk[Math.floor(Math.random() * junk.length)];
          soundEngine.playSewageBurp();
          const { sewerY } = getLayout();
          addPop(vw / 2, sewerY - 22, `PIPE CLOGGED BY ${clogLabel}!`, '#F87171');
        }
      }

      // Customer spawning & patience
      spawnCooldown -= dt;
      const activeCount = customers.filter(Boolean).length;
      if (spawnCooldown <= 0 && activeCount < 3) {
        spawnCustomer();
        spawnCooldown = Math.max(1.3, 3.1 - rushWaves * 0.22);
      }

      const { slotX, customerY, counterY } = getLayout();
      for (let i = 0; i < 3; i++) {
        const c = customers[i];
        if (!c) continue;
        if (c.happyTimer > 0) {
          c.happyTimer -= dt;
          if (c.happyTimer <= 0) {
            customers[i] = null;
          }
          continue;
        }
        const patienceDrain = (c.kind === 'vip' ? 7.2 : 5.1) + rushWaves * 0.58;
        c.patience -= patienceDrain * dt;
        if (c.patience <= 0) {
          customers[i] = null;
          hearts -= 1;
          combo = 0;
          shakeTimer = 0.3;
          soundEngine.playHit();
          addPop(slotX[i], customerY - 22, 'LEFT ANGRY!', '#F87171');
          if (hearts <= 0) {
            triggerGameOver();
            return;
          }
        }
      }

      // Pour arcs
      for (const p of pours) {
        p.progress += dt * 4.5;
      }
      pours = pours.filter((p) => p.progress < 1);

      // Gas bubbles flowing through underground pipe
      const flowSpeed = clogActive ? 0.08 : gasPressure > 20 ? 0.55 + gasPressure * 0.01 : 0.12;
      for (const b of bubbles) {
        b.t = (b.t + b.speed * flowSpeed * dt) % 1;
      }

      const mpCheck = multiplayerRef.current;
      if (mpCheck?.active && mpCheck.remoteState.actionSeq > lastRemoteActionSeq) {
        lastRemoteActionSeq = mpCheck.remoteState.actionSeq;
        remoteBurstsRef.current.push({
          x: (mpCheck.remoteState.actionX || 0.5) * vw,
          y: (mpCheck.remoteState.actionY || 0.5) * vh,
          color: mpCheck.remoteColor,
          label: `${mpCheck.remoteName} CHAI!`,
          life: 0.5,
          maxLife: 0.5,
        });
      }
      remoteBurstsRef.current = remoteBurstsRef.current.filter((rb) => {
        rb.life -= dt;
        return rb.life > 0;
      });

      // Kettle steam puffs
      const q = getQualityConfig(qualityRef.current);
      if (q.particleScale > 0 && gasPressure >= 20 && Math.random() < 0.35 * q.particleScale) {
        steam.push({
          x: vw / 2 + (Math.random() - 0.5) * 26,
          y: counterY - 12,
          vy: -36 - Math.random() * 28,
          r: 4 + Math.random() * 5,
          alpha: 0.65,
          color: masalaReady ? '#FDE047' : '#FFF7ED',
        });
      }
      for (const s of steam) {
        s.y += s.vy * dt;
        s.r += dt * 5;
        s.alpha -= dt * 0.7;
      }
      steam = steam.filter((s) => s.alpha > 0);

      for (const pop of pops) {
        pop.y -= 36 * dt;
        pop.life -= dt;
      }
      pops = pops.filter((p) => p.life > 0);

      const now = performance.now();
      if (now - lastHudSync > 75) {
        lastHudSync = now;
        const kuhh = MARKING_SCHEMES['modi-chaiwala'].computeKuhhPoints({
          cupsServed,
          masalaSpecials,
          maxCombo,
          clogsCleared,
          rushWaves,
        });
        setHud({
          kuhh,
          cupsServed,
          masalaSpecials,
          combo,
          hearts,
          gasPct: Math.round(gasPressure),
          kettleCups,
          brewProgress: Math.round(brewProgress * 100),
          masalaReady,
          clogged: clogActive,
          clogTapsLeft,
          stunned: stunTimer > 0,
          rushWave: rushWaves + 1,
        });
        multiplayerRef.current?.sendState({
          score: cupsServed,
          kuhh,
          alive: hearts > 0,
        });
      }
    };

    const draw = () => {
      const q = getQualityConfig(qualityRef.current);
      const { stageW, stageLeft, counterY, customerY, sewerY, slotX } = getLayout();
      const stallRight = stageLeft + stageW;
      const roofY = Math.max(58, customerY - 122);
      const sweetGas = gasPressure >= 35 && gasPressure <= 85;

      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      }

      // 1. Warm Indian Evening Dusk Sky & Street Horizon
      const sky = ctx.createLinearGradient(0, 0, 0, counterY + 30);
      sky.addColorStop(0, '#0F172A');
      sky.addColorStop(0.45, '#31102F');
      sky.addColorStop(0.8, '#7C2D12');
      sky.addColorStop(1, '#B45309');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, counterY + 30);

      // Subtle dusk stars & crescent moon
      if (q.enableExtraParallax) {
        ctx.fillStyle = 'rgba(254, 249, 195, 0.55)';
        for (let i = 0; i < 14; i++) {
          const sx = ((i * 193 + 47) % Math.max(1, vw));
          const sy = 16 + ((i * 67) % Math.max(40, Math.floor(counterY * 0.42)));
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3 === 0 ? 1.6 : 1.0), 0, Math.PI * 2);
          ctx.fill();
        }
        // Dusk moon
        const moonX = vw * 0.86;
        const moonY = Math.max(52, roofY - 16);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant city street silhouettes & warm lit windows
      const bldgBaseY = counterY + 14;
      const bldgCount = Math.max(6, Math.ceil(vw / 110));
      for (let i = 0; i < bldgCount; i++) {
        const bw = vw / bldgCount + 6;
        const bx = i * (vw / bldgCount) - 3;
        const bh = 95 + ((i * 53) % 85);
        ctx.fillStyle = i % 2 === 0 ? '#1E152A' : '#261829';
        ctx.fillRect(bx, bldgBaseY - bh, bw, bh);
        // Lit shop / apartment windows
        if (q.enableExtraParallax) {
          for (let wy = bldgBaseY - bh + 18; wy < bldgBaseY - 26; wy += 24) {
            for (let wx = bx + 12; wx < bx + bw - 18; wx += 22) {
              if (((wx + wy + i) | 0) % 3 === 0) {
                ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
                ctx.fillRect(wx, wy, 10, 13);
              }
            }
          }
        }
      }

      // Warm ambient lamp glow behind stall
      const stallGlow = ctx.createRadialGradient(vw / 2, counterY - 50, 20, vw / 2, counterY - 50, stageW * 0.55);
      stallGlow.addColorStop(0, 'rgba(251, 146, 60, 0.28)');
      stallGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = stallGlow;
      ctx.fillRect(stageLeft - 40, roofY, stageW + 80, counterY - roofY + 20);

      // 2. Real Roadside Chai Tapri Structure (Wooden Pillars, Tin Roof & Signboard)
      const pillarW = 12;
      // Left & right bamboo/wood support pillars
      ctx.fillStyle = '#451A03';
      ctx.fillRect(stageLeft + 10, roofY + 14, pillarW, counterY - roofY - 12);
      ctx.fillRect(stallRight - 10 - pillarW, roofY + 14, pillarW, counterY - roofY - 12);
      // Warm wood highlight stripe on pillars
      ctx.fillStyle = '#78350F';
      ctx.fillRect(stageLeft + 12, roofY + 14, 4, counterY - roofY - 12);
      ctx.fillRect(stallRight - 8 - pillarW, roofY + 14, 4, counterY - roofY - 12);

      // Corrugated tin & striped tarpaulin tapri awning
      ctx.fillStyle = '#7C2D12';
      ctx.beginPath();
      ctx.moveTo(stageLeft - 6, roofY + 22);
      ctx.lineTo(stageLeft + 12, roofY);
      ctx.lineTo(stallRight - 12, roofY);
      ctx.lineTo(stallRight + 6, roofY + 22);
      ctx.closePath();
      ctx.fill();

      // Alternating saffron & cream awning scallops
      const scallopCount = Math.max(8, Math.floor(stageW / 38));
      const scallopW = (stageW + 12) / scallopCount;
      for (let i = 0; i < scallopCount; i++) {
        const sx = stageLeft - 6 + i * scallopW;
        ctx.fillStyle = i % 2 === 0 ? '#EA580C' : '#FEF3C7';
        ctx.beginPath();
        ctx.rect(sx, roofY + 14, scallopW + 0.5, 10);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx + scallopW / 2, roofY + 24, scallopW / 2, 0, Math.PI);
        ctx.fill();
      }

      // Hanging Festoon Fairy Bulbs along the Tapri Eaves
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(stageLeft + 6, roofY + 28);
      ctx.quadraticCurveTo(vw / 2, roofY + 42, stallRight - 6, roofY + 28);
      ctx.stroke();
      const bulbCount = Math.max(7, Math.floor(stageW / 54));
      for (let i = 1; i < bulbCount; i++) {
        const t = i / bulbCount;
        const lx = stageLeft + 6 + (stageW - 12) * t;
        const ly = roofY + 28 + 4 * t * (1 - t) * 14;
        const pulse = 0.78 + Math.sin(elapsed * 5 + i) * 0.22;
        ctx.fillStyle = i % 2 === 0 ? `rgba(250, 204, 21, ${pulse})` : `rgba(251, 146, 60, ${pulse})`;
        ctx.beginPath();
        ctx.arc(lx, ly + 2, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Painted Wooden "MODI CHAI TAPRI" Signboard centered under awning
      {
        const signW = Math.min(204, stageW * 0.48);
        const signX = vw / 2 - signW / 2;
        const signY = roofY + 4;
        ctx.fillStyle = '#451A03';
        ctx.beginPath();
        ctx.roundRect(signX, signY, signW, 24, 6);
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ MODI CHAI TAPRI ★', vw / 2, signY + 15.5);
      }

      // 3. Customers Standing at the Tapri Counter (3 Slots)
      customers.forEach((c, idx) => {
        const cx = slotX[idx];
        if (!c) {
          // Small wooden coaster / waiting chalk mark on counter
          ctx.fillStyle = 'rgba(254, 243, 199, 0.14)';
          ctx.beginPath();
          ctx.ellipse(cx, counterY - 2, 18, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
          ctx.font = '700 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`SLOT ${idx + 1}`, cx, counterY - 12);
          return;
        }

        ctx.save();
        ctx.translate(cx, customerY);
        const bob = c.happyTimer > 0 ? -10 : Math.sin(elapsed * 4 + c.id) * 2.2;
        ctx.translate(0, bob);

        // Customer torso & collar
        ctx.fillStyle = c.shirtColor;
        ctx.beginPath();
        ctx.roundRect(-24, 8, 48, 44, 13);
        ctx.fill();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.moveTo(-8, 8);
        ctx.lineTo(0, 20);
        ctx.lineTo(8, 8);
        ctx.closePath();
        ctx.fill();

        // Head
        ctx.fillStyle = c.skinTone;
        ctx.beginPath();
        ctx.arc(0, -10, 20, 0, Math.PI * 2);
        ctx.fill();

        // Hair or VIP Topi
        if (c.kind === 'vip') {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(-19, -23);
          ctx.lineTo(0, -37);
          ctx.lineTo(19, -23);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.arc(0, -16, 19, Math.PI, 0);
          ctx.fill();
        }

        // Expressive eyes & mouth / mustache
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-6.5, -11, 2.3, 0, Math.PI * 2);
        ctx.arc(6.5, -11, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (c.happyTimer > 0) {
          ctx.arc(0, -5, 6, 0.15, Math.PI - 0.15);
        } else if (c.patience < 35) {
          ctx.arc(0, 1, 6, Math.PI + 0.2, -0.2);
        } else {
          ctx.moveTo(-6, -2);
          ctx.quadraticCurveTo(0, -4, 6, -2);
        }
        ctx.stroke();

        // Order Bubble above head (wider so text never touches border!)
        const bubbleY = -60;
        ctx.fillStyle = c.wantsMasala ? '#422006' : '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-48, bubbleY - 17, 96, 33, 10);
        ctx.fill();
        ctx.strokeStyle = c.wantsMasala ? '#FACC15' : '#FB923C';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = c.wantsMasala ? '#FEF08A' : '#FFEDD5';
        ctx.font = '800 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.wantsMasala ? 'MASALA CHAI' : 'CUTTING CHAI', 0, bubbleY - 2);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 8.5px monospace';
        ctx.fillText(`[${idx + 1}] TAP TO SERVE`, 0, bubbleY + 10);

        // Patience bar
        const pct = Math.max(0, c.patience / c.maxPatience);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(-32, 42, 64, 7, 4);
        ctx.fill();
        ctx.fillStyle = pct > 0.5 ? '#34D399' : pct > 0.25 ? '#FACC15' : '#EF4444';
        ctx.beginPath();
        ctx.roundRect(-32, 42, 64 * pct, 7, 4);
        ctx.fill();

        ctx.restore();
      });

      // 4. Street Asphalt, Footpath Curb & Brick Underground Sewage Chamber
      // Asphalt road strip under counter
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, counterY + 14, vw, 18);
      // Yellow & black painted Indian street curb
      const curbSegW = 28;
      for (let x = 0; x < vw; x += curbSegW) {
        ctx.fillStyle = Math.floor(x / curbSegW) % 2 === 0 ? '#FACC15' : '#0F172A';
        ctx.fillRect(x, counterY + 14, curbSegW, 5);
      }

      // Underground soil & dark brick sewer tunnel
      const chamberTop = counterY + 32;
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(0, chamberTop, vw, vh - chamberTop);

      // Subtle brick courses on sewer tunnel wall
      ctx.strokeStyle = 'rgba(120, 113, 108, 0.16)';
      ctx.lineWidth = 1;
      for (let by = chamberTop + 14; by < sewerY + 18; by += 14) {
        ctx.beginPath();
        ctx.moveTo(0, by);
        ctx.lineTo(vw, by);
        ctx.stroke();
      }

      // Concrete sewer arch / drain outlet on left side
      const pipeX = vw / 2;
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.roundRect(pipeX - 135, sewerY - 18, 42, 44, [18, 18, 4, 4]);
      ctx.fill();
      ctx.fillStyle = '#0C0A09';
      ctx.beginPath();
      ctx.roundRect(pipeX - 129, sewerY - 12, 30, 34, [14, 14, 2, 2]);
      ctx.fill();

      // Cast-iron Manhole Cover on street surface above sewage intake
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(pipeX - 114, counterY + 12, 52, 8, 3);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Glowing green sewage stream at bottom
      const sewerGrad = ctx.createLinearGradient(0, sewerY + 12, 0, vh);
      sewerGrad.addColorStop(0, '#65A30D');
      sewerGrad.addColorStop(0.28, '#3F6212');
      sewerGrad.addColorStop(1, '#1A2E05');
      ctx.fillStyle = sewerGrad;
      ctx.beginPath();
      ctx.moveTo(0, sewerY + 20);
      for (let x = 0; x <= vw; x += 28) {
        ctx.lineTo(x, sewerY + 20 + Math.sin(x * 0.045 + elapsed * 3.2) * 4);
      }
      ctx.lineTo(vw, vh);
      ctx.lineTo(0, vh);
      ctx.closePath();
      ctx.fill();

      // Underground Bio-Gas Pipe running from sewage up through street into the tapri stove!
      ctx.strokeStyle = clogActive ? '#EF4444' : '#334155';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pipeX - 88, sewerY + 24);
      ctx.lineTo(pipeX - 88, sewerY - 6);
      ctx.lineTo(pipeX, sewerY - 6);
      ctx.lineTo(pipeX, counterY + 4);
      ctx.stroke();

      // Pipe flange rings
      ctx.fillStyle = '#64748B';
      ctx.fillRect(pipeX - 13, counterY + 18, 26, 7);
      ctx.fillRect(pipeX - 101, sewerY - 12, 26, 7);

      // Inner neon-green sewage bio-gas flow inside pipe
      ctx.strokeStyle =
        gasPressure >= 90 ? '#EF4444' : gasPressure >= 35 ? '#84CC16' : '#4D7C0F';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(pipeX - 88, sewerY + 24);
      ctx.lineTo(pipeX - 88, sewerY - 6);
      ctx.lineTo(pipeX, sewerY - 6);
      ctx.lineTo(pipeX, counterY + 4);
      ctx.stroke();

      // Moving bio-gas bubbles along pipe
      ctx.fillStyle = '#ECFCCB';
      for (const b of bubbles) {
        let bx = pipeX - 88;
        let by = sewerY + 24;
        if (b.t < 0.25) {
          by = sewerY + 24 - (b.t / 0.25) * 30;
        } else if (b.t < 0.65) {
          bx = pipeX - 88 + ((b.t - 0.25) / 0.4) * 88;
          by = sewerY - 6;
        } else {
          bx = pipeX;
          by = sewerY - 6 - ((b.t - 0.65) / 0.35) * (sewerY - counterY - 10);
        }
        ctx.beginPath();
        ctx.arc(bx, by, b.size * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }

      // Manhole Pump Badge on left of pipe
      ctx.save();
      ctx.translate(pipeX - 88, sewerY + 24);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-44, -14, 88, 28, 8);
      ctx.fill();
      ctx.strokeStyle = '#84CC16';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#D9F99D';
      ctx.font = '800 9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TAP BIO-GAS', 0, 3.5);
      ctx.restore();

      // Pipe Clog Alert right on the pipe!
      if (clogActive) {
        ctx.save();
        ctx.translate(pipeX - 44, sewerY - 6);
        const pulse = 1 + Math.sin(elapsed * 14) * 0.1;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.roundRect(-54, -18, 108, 34, 10);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`CLOG: ${clogLabel}`, 0, -2);
        ctx.font = '700 9px monospace';
        ctx.fillText(`TAP PIPE (${clogTapsLeft}x)`, 0, 11);
        ctx.restore();
      }

      // 5. Real Chai Tapri Wooden Counter + Front Skirt + Stall Props
      // Wooden counter front panel with slats
      ctx.fillStyle = '#451A03';
      ctx.fillRect(stageLeft, counterY + 5, stageW, 24);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(stageLeft, counterY + 5, stageW, 14);
      // Counter tabletop edge
      ctx.fillStyle = '#D97706';
      ctx.fillRect(stageLeft - 4, counterY, stageW + 8, 7);
      ctx.fillStyle = '#FCD34D';
      ctx.fillRect(stageLeft - 4, counterY, stageW + 8, 2);

      // Tapri Prop Left: Pyramid Stack of Terracotta Kulhad Cups
      {
        const stackX = Math.max(stageLeft + 34, vw / 2 - 128);
        const drawKulhad = (kx: number, ky: number) => {
          ctx.fillStyle = '#C2410C';
          ctx.beginPath();
          ctx.moveTo(kx - 7, ky - 11);
          ctx.lineTo(kx + 7, ky - 11);
          ctx.lineTo(kx + 5, ky);
          ctx.lineTo(kx - 5, ky);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#EA580C';
          ctx.fillRect(kx - 7, ky - 12, 14, 2.5);
        };
        drawKulhad(stackX - 14, counterY);
        drawKulhad(stackX, counterY);
        drawKulhad(stackX + 14, counterY);
        drawKulhad(stackX - 7, counterY - 11);
        drawKulhad(stackX + 7, counterY - 11);
        drawKulhad(stackX, counterY - 22);
      }

      // Tapri Prop Right-1: Glass Biscuit / Rusk Jar
      {
        const jarX = Math.min(stallRight - 36, vw / 2 + 82);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(jarX - 13, counterY - 30, 26, 30, 5);
        ctx.fill();
        ctx.stroke();
        // Biscuits inside jar
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(jarX - 8, counterY - 21, 16, 4);
        ctx.fillRect(jarX - 8, counterY - 15, 16, 4);
        ctx.fillRect(jarX - 8, counterY - 9, 16, 4);
        // Red plastic lid
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.roundRect(jarX - 12, counterY - 35, 24, 6, 2);
        ctx.fill();
      }

      // Tapri Prop Right-2: Adrak & Elaichi Masala Spice Bowl (glows when Masala Ready!)
      {
        const bowlX = Math.min(stallRight - 72, vw / 2 + 44);
        ctx.fillStyle = masalaReady ? '#4ADE80' : '#94A3B8';
        ctx.beginPath();
        ctx.arc(bowlX, counterY - 8, 12, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = masalaReady ? '#FACC15' : '#A16207';
        ctx.beginPath();
        ctx.ellipse(bowlX, counterY - 8, 11, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        if (masalaReady) {
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(bowlX, counterY - 6, 15, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Tapri Prop Far-Right: Steel Milk Can
      if (stageW > 360) {
        const canX = Math.min(stallRight - 36, vw / 2 + 124);
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(canX - 11, counterY - 32, 22, 32, 4);
        ctx.fill();
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(canX - 8, counterY - 37, 16, 5);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(canX - 7, counterY - 28, 4, 24);
      }

      // 6. Modi Behind the Tapri Counter
      {
        const mx = vw / 2 - 58;
        const my = counterY - 2;
        ctx.save();
        ctx.translate(mx, my);

        // White Kurta + Saffron Modi Jacket
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.roundRect(-22, -42, 44, 44, 11);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.roundRect(-18, -40, 36, 42, 8);
        ctx.fill();
        // Kurta collar & pocket detail
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-4, -40, 8, 22);
        ctx.fillStyle = '#EA580C';
        ctx.fillRect(6, -24, 8, 3);

        // Serving arm reaching toward kettle
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(16, -28);
        ctx.lineTo(30, -22 + Math.sin(elapsed * 6) * 2);
        ctx.stroke();

        // Head
        ctx.fillStyle = '#E6B692';
        ctx.beginPath();
        ctx.arc(0, -58, 18, 0, Math.PI * 2);
        ctx.fill();

        // Silver-white hair & iconic trimmed beard
        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.arc(0, -64, 17, Math.PI * 1.05, Math.PI * 1.95);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -53, 16, 0.15, Math.PI - 0.15);
        ctx.fill();

        // Glasses
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.7;
        ctx.strokeRect(-11, -63, 9, 6.5);
        ctx.strokeRect(2, -63, 9, 6.5);
        ctx.beginPath();
        ctx.moveTo(-2, -60);
        ctx.lineTo(2, -60);
        ctx.stroke();

        // Eyes & friendly smile
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-6.5, -59.5, 1.9, 0, Math.PI * 2);
        ctx.arc(6.5, -59.5, 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Modi Nameplate on top of Modi's head
        ctx.fillStyle = 'rgba(8, 16, 30, 0.9)';
        ctx.beginPath();
        ctx.roundRect(-26, -104, 52, 18, 6);
        ctx.fill();
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#FDBA74';
        ctx.font = '800 11px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Modi', 0, -91.5);
        ctx.restore();
      }

      // 7. Cast-Iron Burner Stove + Roaring Bio-Gas Flame + Brass Chai Kettle
      {
        const kx = vw / 2;
        const ky = counterY;

        // Cast-iron gas stove stand
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(kx - 28, ky - 8, 56, 8, 3);
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(kx - 20, ky - 11, 40, 4);

        // Bio-Gas Burner Flame
        if (gasPressure >= 15) {
          const flameH = 9 + (gasPressure / 100) * 18 + Math.sin(elapsed * 32) * 3;
          ctx.fillStyle = gasPressure >= 90 ? '#EF4444' : sweetGas ? '#22D3EE' : '#84CC16';
          ctx.beginPath();
          ctx.moveTo(kx - 18, ky - 10);
          ctx.quadraticCurveTo(kx, ky - 10 - flameH * 1.4, kx + 18, ky - 10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.moveTo(kx - 8, ky - 10);
          ctx.quadraticCurveTo(kx, ky - 10 - flameH * 0.7, kx + 8, ky - 10);
          ctx.closePath();
          ctx.fill();
        }

        // Brass Chai Kettle
        ctx.save();
        ctx.translate(kx, ky - 29);
        const kettleRattle = gasPressure >= 88 ? (Math.random() - 0.5) * 4 : 0;
        ctx.translate(kettleRattle, 0);

        // Kettle handle arch
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -14, 16, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();

        // Brass body
        const kettleGrad = ctx.createLinearGradient(-22, 0, 22, 0);
        kettleGrad.addColorStop(0, '#B45309');
        kettleGrad.addColorStop(0.5, '#F59E0B');
        kettleGrad.addColorStop(1, '#92400E');
        ctx.fillStyle = kettleGrad;
        ctx.beginPath();
        ctx.roundRect(-23, -16, 46, 32, 10);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Lid & knob
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(-14, -19, 28, 4);
        ctx.beginPath();
        ctx.arc(0, -21, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Kettle pouring spout
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(21, -5);
        ctx.lineTo(34, -17);
        ctx.stroke();

        // Cup count indicator on kettle
        ctx.fillStyle = '#FFFBEB';
        ctx.font = '800 12.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${kettleCups}/4`, 0, 5);

        // Masala spice aura when toggled on
        if (masalaReady) {
          ctx.strokeStyle = '#4ADE80';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 32, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. High-Arc Golden Chai Pours & Flying Kulhad!
      for (const p of pours) {
        const startX = vw / 2 + 28;
        const startY = counterY - 44;
        const endX = slotX[p.targetSlot];
        const endY = customerY + 12;
        const midX = (startX + endX) / 2;
        const midY = Math.min(startY, endY) - 65;

        ctx.save();
        ctx.strokeStyle = p.isMasala ? '#FACC15' : '#D97706';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(midX, midY, endX, endY);
        ctx.stroke();

        // Kulhad cup arriving at customer
        const t = Math.min(1, p.progress);
        const cx = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * midX + t * t * endX;
        const cy = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * midY + t * t * endY;
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.roundRect(cx - 6, cy - 8, 12, 14, 3);
        ctx.fill();
        ctx.restore();
      }

      // Kettle Steam
      for (const s of steam) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Comedic Sewage Burp green screen splatter
      if (burpSplashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = burpSplashAlpha * 0.48;
        ctx.fillStyle = '#65A30D';
        ctx.fillRect(0, 0, vw, vh);
        ctx.restore();
      }

      // Pop Messages
      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#08101E';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      drawRemoteBursts(ctx, remoteBurstsRef.current);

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

  const inSweetSpot = hud.gasPct >= 35 && hud.gasPct <= 85;
  const dangerGas = hud.gasPct >= 88;

  return (
    <div className="relative w-full h-full overflow-hidden touch-game-surface">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          e.preventDefault();
          actionsRef.current.handleTap(e.clientX, e.clientY);
        }}
        className="block w-full h-full touch-none cursor-pointer"
      />

      {phase === 'PLAYING' && (
        <>
          {/* Compact Non-Colliding Top HUD */}
          <div className="pointer-events-none fixed top-3 left-3 right-[144px] sm:right-48 z-10 flex flex-wrap items-center gap-2">
            <div className="bg-[#1C1208]/88 backdrop-blur-sm border border-[#F59E0B]/40 rounded-xl px-3 py-1.5 flex items-center gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
                  Kuhh
                </div>
                <div className="font-mono text-base sm:text-lg font-extrabold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.kuhh.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-[#F8FAFC]/15" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
                  Chais · Wave
                </div>
                <div className="font-mono text-xs sm:text-sm font-bold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.cupsServed} · W{hud.rushWave}
                </div>
              </div>
            </div>

            <div className="bg-[#1C1208]/88 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 py-1.5 flex items-center gap-1">
              {Array.from({ length: 4 }).map((_, i) => (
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
          </div>

          {/* Bottom Sewage Bio-Gas Gauge & Tactile Stall Controls */}
          <div className="fixed bottom-3 inset-x-3 z-20 max-w-2xl mx-auto space-y-2 pb-[env(safe-area-inset-bottom)]">
            {/* Bio-Gas Pressure Meter */}
            <div className="bg-[#0C1410]/92 backdrop-blur-sm border border-[#84CC16]/35 rounded-xl px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#BEF264]">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>Sewage Bio-Gas</span>
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    dangerGas
                      ? 'text-[#F87171] animate-pulse'
                      : inSweetSpot
                        ? 'text-[#34D399]'
                        : 'text-[#FACC15]'
                  }`}
                >
                  {hud.clogged
                    ? `CLOGGED (${hud.clogTapsLeft} taps!)`
                    : dangerGas
                      ? `${hud.gasPct}% OVERPRESSURE!`
                      : inSweetSpot
                        ? `${hud.gasPct}% · 2x HYPER BOIL`
                        : `${hud.gasPct}% · PUMP MORE`}
                </span>
              </div>
              <div className="relative h-3 rounded-full bg-[#1E293B] overflow-hidden">
                {/* 35% - 85% Sweet Spot Highlight Zone */}
                <div
                  className="absolute inset-y-0 bg-[#34D399]/22 border-x border-[#34D399]/60"
                  style={{ left: '35%', width: '50%' }}
                />
                <div
                  className={`h-full transition-all duration-75 ${
                    dangerGas ? 'bg-[#EF4444]' : inSweetSpot ? 'bg-[#84CC16]' : 'bg-[#F59E0B]'
                  }`}
                  style={{ width: `${Math.min(100, hud.gasPct)}%` }}
                />
              </div>
            </div>

            {/* 3 Primary Stall Action Buttons (Works cleanly with direct Customer Taps!) */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (hud.clogged) actionsRef.current.clearClog();
                  else actionsRef.current.pumpGas();
                }}
                className={`min-h-[54px] rounded-xl px-1.5 sm:px-2.5 py-2 font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 active:scale-95 touch-none select-none cursor-pointer border whitespace-nowrap ${
                  hud.clogged
                    ? 'bg-[#DC2626] border-[#FEF08A] text-[#FFFFFF] animate-pulse'
                    : 'bg-[#65A30D] border-[#BEF264] text-[#08101E]'
                }`}
              >
                {hud.clogged ? (
                  <>
                    <Wrench className="w-4 h-4 shrink-0" />
                    <span className="sm:hidden">UNCLOG</span>
                    <span className="hidden sm:inline">CLEAR CLOG</span>
                  </>
                ) : (
                  <>
                    <Flame className="w-4 h-4 shrink-0" />
                    <span>PUMP GAS</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  actionsRef.current.toggleMasala();
                }}
                className={`min-h-[54px] rounded-xl px-1.5 sm:px-2.5 py-2 font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 active:scale-95 touch-none select-none cursor-pointer border whitespace-nowrap ${
                  hud.masalaReady
                    ? 'bg-[#FACC15] border-[#FFFFFF] text-[#08101E] shadow-[0_0_20px_rgba(250,204,21,0.55)]'
                    : 'bg-[#1E293B]/92 border-[#F59E0B]/45 text-[#FDE68A]'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">{hud.masalaReady ? 'MASALA' : '+MASALA'}</span>
                <span className="hidden sm:inline">{hud.masalaReady ? 'MASALA ON' : 'ADD MASALA'}</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  actionsRef.current.stirKettle();
                }}
                className="min-h-[54px] rounded-xl px-1.5 sm:px-2.5 py-2 font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 active:scale-95 touch-none select-none cursor-pointer border bg-[#B45309]/92 border-[#FCD34D]/60 text-[#FFFBEB] whitespace-nowrap"
              >
                <Coffee className="w-4 h-4 shrink-0" />
                <span>BOIL ({hud.kettleCups}/4)</span>
              </button>
            </div>

            {hud.stunned && (
              <div className="pointer-events-none flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#BEF264]">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Wiping off Sewage Bio-Gas Burp...</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
