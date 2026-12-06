import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Clock, Flame, Heart, Sparkles, Star } from 'lucide-react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteBursts, type RemoteBurst } from '../../lib/multiplayerCanvas';

interface UpgradeDef {
  id: 'ears' | 'omurice' | 'duster' | 'bell';
  keyHint: string;
  name: string;
  effectLabel: string;
  baseCost: number;
  growth: number;
  accent: string;
}

const UPGRADES: UpgradeDef[] = [
  {
    id: 'ears',
    keyHint: '1',
    name: 'Fluffy Ears',
    effectLabel: '+Tap Tips',
    baseCost: 22,
    growth: 1.52,
    accent: '#F472B6',
  },
  {
    id: 'omurice',
    keyHint: '2',
    name: 'Omurice',
    effectLabel: '+Auto/s',
    baseCost: 40,
    growth: 1.56,
    accent: '#FB923C',
  },
  {
    id: 'duster',
    keyHint: '3',
    name: 'Crit Duster',
    effectLabel: '+Crit %',
    baseCost: 58,
    growth: 1.62,
    accent: '#38BDF8',
  },
  {
    id: 'bell',
    keyHint: '4',
    name: 'Maid Bell',
    effectLabel: '+Fever/VIP',
    baseCost: 75,
    growth: 1.65,
    accent: '#FACC15',
  },
];

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 'heart' | 'star' | 'circle';
  life: number;
  maxLife: number;
}

interface FloatPop {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface VipBell {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  ttl: number;
  maxTtl: number;
}

interface TapRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface RudraHud {
  tips: number;
  kuhh: number;
  timeLeft: number;
  tipPerTap: number;
  autoPerSec: number;
  critPct: number;
  feverPct: number;
  feverMult: number;
  vipServed: number;
  fevers: number;
  levels: Record<UpgradeDef['id'], number>;
}

const SHIFT_DURATION = 75;

function getUpgradeCost(def: UpgradeDef, level: number): number {
  return Math.round(def.baseCost * Math.pow(def.growth, level));
}

export function RudraMaidGame({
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
    tapCenter: () => void;
    buyUpgrade: (id: UpgradeDef['id']) => void;
    cashOut: () => void;
  }>({
    tapAt: () => {},
    tapCenter: () => {},
    buyUpgrade: () => {},
    cashOut: () => {},
  });

  const [hud, setHud] = useState<RudraHud>({
    tips: 0,
    kuhh: 0,
    timeLeft: SHIFT_DURATION,
    tipPerTap: 3,
    autoPerSec: 0,
    critPct: 10,
    feverPct: 0,
    feverMult: 1,
    vipServed: 0,
    fevers: 0,
    levels: { ears: 0, omurice: 0, duster: 0, bell: 0 },
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;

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

    // Core Clicker State
    let totalTipsEarned = 0;
    let spendableTips = 0;
    let timeLeft = SHIFT_DURATION;
    let taps = 0;
    let vipServed = 0;
    let upgradesBought = 0;
    let fevers = 0;
    let feverMeter = 0; // 0..100
    let feverOverdriveTimer = 0;
    let elapsed = 0;
    let autoCarry = 0;
    let lastHudSync = 0;
    let gameOverFired = false;

    const levels: Record<UpgradeDef['id'], number> = {
      ears: 0,
      omurice: 0,
      duster: 0,
      bell: 0,
    };

    // Character bounce / animation state
    let bounce = 0;
    let earTwitch = 0;
    let winkTimer = 0;
    let blushGlow = 0;
    let shake = 0;
    let tapHeat = 0;
    let leanTarget = 0;
    let leanCurrent = 0;
    let pawWave = 0;
    let blinkCycle = 0;
    let speechText = '';
    let speechTimer = 0;

    let particles: SparkParticle[] = [];
    let pops: FloatPop[] = [];
    let tapRipples: TapRipple[] = [];
    let localActionSeq = 0;
    let lastRemoteActionSeq = 0;
    const remoteBursts: RemoteBurst[] = [];
    const ambientHearts = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 173 + 39) % 100) / 100,
      y: ((i * 89 + 17) % 100) / 100,
      size: 6 + (i % 4) * 3,
      speed: 0.025 + (i % 5) * 0.008,
      phase: i * 1.1,
    }));

    const vipBell: VipBell = {
      active: false,
      x: vw * 0.5,
      y: vh * 0.28,
      vx: 68,
      ttl: 0,
      maxTtl: 6.5,
    };
    let nextVipTimer = 7.5;

    const getStats = () => {
      const tipPerTap = 3 + levels.ears * 3 + Math.floor(levels.ears * levels.ears * 0.7);
      const autoPerSec = levels.omurice === 0 ? 0 : levels.omurice * 9 + levels.omurice * levels.omurice * 3;
      const critPct = Math.min(65, 10 + levels.duster * 9);
      const critMult = 3 + levels.duster * 0.45;
      const feverGainMult = 1 + levels.bell * 0.28;
      const feverMult =
        feverOverdriveTimer > 0 ? 4 : feverMeter >= 68 ? 3 : feverMeter >= 34 ? 2 : 1;
      return { tipPerTap, autoPerSec, critPct, critMult, feverGainMult, feverMult };
    };

    const getCharacterCenter = () => {
      // Leave generous room at bottom for upgrade tray on mobile & desktop
      const cx = vw / 2;
      const cy = vh * (vh < 700 ? 0.45 : 0.48);
      const scale = Math.max(0.76, Math.min(1.22, Math.min(vw / 430, vh / 640)));
      return { cx, cy, scale };
    };

    const spawnParticles = (x: number, y: number, count: number, golden = false) => {
      const ps = getQualityConfig(qualityRef.current).particleScale;
      const n = Math.round(count * ps);
      const colors = golden
        ? ['#FACC15', '#FEF08A', '#F472B6']
        : ['#F472B6', '#F9A8D4', '#FDE047', '#FFFFFF'];
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7 + (Math.random() - 0.5) * 2.2;
        const spd = 70 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 5 + Math.random() * 5,
          color: colors[i % colors.length],
          shape: i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'star' : 'circle',
          life: 0.5 + Math.random() * 0.45,
          maxLife: 0.95,
        });
      }
    };

    const addPop = (x: number, y: number, text: string, color = '#F9A8D4', scale = 1) => {
      pops.push({ x, y, text, color, scale, life: 0.85, maxLife: 0.85 });
    };

    const sayLine = (line: string, duration = 1.45) => {
      speechText = line;
      speechTimer = duration;
    };

    const addRipple = (x: number, y: number, color: string, maxR = 64) => {
      tapRipples.push({ x, y, r: 10, maxR, color, life: 0.36, maxLife: 0.36 });
    };

    const finishRun = () => {
      if (gameOverFired) return;
      gameOverFired = true;
      const roundedTips = Math.round(totalTipsEarned);
      const metrics = {
        tips: roundedTips,
        vipServed,
        upgradesBought,
        fevers,
        taps,
      };
      const kuhhPoints = MARKING_SCHEMES['rudra-maid'].computeKuhhPoints(metrics);
      onGameOverRef.current({
        gameId: 'rudra-maid',
        rawScore: roundedTips,
        kuhhPoints,
        summaryMetric: `${roundedTips} tips · ${vipServed} VIPs · ${upgradesBought} upgrades`,
        breakdown: [
          { label: 'Cafe Tips Earned', value: roundedTips.toLocaleString() },
          { label: 'Golden VIP Orders', value: `${vipServed}` },
          { label: 'Upgrades Bought', value: `${upgradesBought}` },
          { label: 'Nyaa Fevers', value: `${fevers}` },
        ],
        metrics,
      });
    };

    const performTap = (x: number, y: number) => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired) return;

      // Check VIP Golden Bell hit first!
      if (vipBell.active && Math.hypot(x - vipBell.x, y - vipBell.y) < 54) {
        vipBell.active = false;
        vipServed += 1;
        const stats = getStats();
        const vipBonus = Math.round((95 + levels.bell * 55 + stats.tipPerTap * 9) * stats.feverMult);
        totalTipsEarned += vipBonus;
        spendableTips += vipBonus;
        timeLeft = Math.min(SHIFT_DURATION + 15, timeLeft + 3);
        winkTimer = 0.7;
        shake = 0.16;
        soundEngine.playCheckpoint();
        spawnParticles(vipBell.x, vipBell.y, 18, true);
        addRipple(vipBell.x, vipBell.y, '#FACC15', 86);
        sayLine('VIP Order! Nyaa~ ♡', 1.6);
        addPop(vipBell.x, vipBell.y - 18, `VIP +${vipBonus} (+3s!)`, '#FACC15', 1.25);
        return;
      }

      const stats = getStats();
      taps += 1;
      const isCrit = Math.random() * 100 < stats.critPct;
      const gain = Math.round(stats.tipPerTap * stats.feverMult * (isCrit ? stats.critMult : 1));

      totalTipsEarned += gain;
      spendableTips += gain;
      bounce = 1;
      earTwitch = 1;
      pawWave = 1;
      tapHeat = Math.min(1, tapHeat + 0.16);
      blushGlow = Math.min(1, blushGlow + 0.35);
      const { cx } = getCharacterCenter();
      leanTarget = Math.max(-1, Math.min(1, (x - cx) / 140));

      if (feverOverdriveTimer <= 0) {
        feverMeter = Math.min(100, feverMeter + (isCrit ? 6.5 : 3.2) * stats.feverGainMult);
        if (feverMeter >= 100) {
          feverOverdriveTimer = 8;
          fevers += 1;
          winkTimer = 1.1;
          shake = 0.2;
          soundEngine.playBloomChord();
          const { cx: charX, cy } = getCharacterCenter();
          sayLine('MOE MOE KYUN x4!!', 2.2);
          addRipple(charX, cy, '#FACC15', 140);
          addPop(charX, cy - 110, 'NYAA FEVER x4!', '#FACC15', 1.35);
          spawnParticles(charX, cy - 30, 22, true);
        }
      }

      if (isCrit) {
        winkTimer = 0.45;
        shake = 0.1;
        soundEngine.playNyaaTap(taps + 6);
        spawnParticles(x, y, 10, true);
        addRipple(x, y, '#FACC15', 74);
        const lines = ['MOE CRIT!', 'PURR CRIT!', 'NYAA CRIT!'];
        if (speechTimer <= 0.15) sayLine('Purrfect Crit~ ♡', 1.2);
        addPop(x, y - 18, `${lines[taps % lines.length]} +${gain}`, '#FACC15', 1.15);
      } else {
        soundEngine.playNyaaTap(taps);
        spawnParticles(x, y, 5, false);
        addRipple(x, y, feverOverdriveTimer > 0 ? '#FDE047' : '#F472B6', 54);
        const word = taps % 7 === 0 ? 'Nyaa~ ' : '';
        if (taps % 14 === 1 && speechTimer <= 0.1) {
          const chatter = ['Welcome Master~!', 'Nyaa~ ♡', 'More Omurice?', 'Tap faster~!'];
          sayLine(chatter[(taps >> 1) % chatter.length], 1.25);
        }
        addPop(x, y - 14, `${word}+${gain}`, feverOverdriveTimer > 0 ? '#FDE047' : '#F9A8D4', 1);
      }

      localActionSeq += 1;
      multiplayerRef.current?.sendState({
        action: 'click',
        actionX: x / Math.max(1, vw),
        actionY: y / Math.max(1, vh),
        actionSeq: localActionSeq,
      });
    };

    const buyUpgrade = (id: UpgradeDef['id']) => {
      if (phaseRef.current !== 'PLAYING' || gameOverFired) return;
      const def = UPGRADES.find((u) => u.id === id);
      if (!def) return;
      const cost = getUpgradeCost(def, levels[id]);
      if (spendableTips < cost) return;
      spendableTips -= cost;
      levels[id] += 1;
      upgradesBought += 1;
      bounce = 0.85;
      earTwitch = 1;
      pawWave = 1;
      winkTimer = 0.55;
      soundEngine.playUpgradeBuy();
      const { cx, cy } = getCharacterCenter();
      sayLine(`${def.name} Lv.${levels[id]}! ♡`, 1.4);
      addRipple(cx, cy, def.accent, 110);
      addPop(cx, cy - 95, `${def.name} Lv.${levels[id]}!`, def.accent, 1.15);
      spawnParticles(cx, cy - 20, 12, true);
    };

    actionsRef.current = {
      tapAt: (clientX, clientY) => {
        const rect = canvas.getBoundingClientRect();
        performTap(clientX - rect.left, clientY - rect.top);
      },
      tapCenter: () => {
        const { cx, cy } = getCharacterCenter();
        performTap(cx + (Math.random() - 0.5) * 44, cy + (Math.random() - 0.5) * 44);
      },
      buyUpgrade,
      cashOut: () => {
        if (totalTipsEarned > 0) finishRun();
      },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        actionsRef.current.tapCenter();
      } else if (e.key === '1') {
        buyUpgrade('ears');
      } else if (e.key === '2') {
        buyUpgrade('omurice');
      } else if (e.key === '3') {
        buyUpgrade('duster');
      } else if (e.key === '4') {
        buyUpgrade('bell');
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const drawHeart = (cx: number, cy: number, size: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + size * 0.35);
      ctx.bezierCurveTo(cx - size, cy - size * 0.35, cx - size * 0.5, cy - size, cx, cy - size * 0.35);
      ctx.bezierCurveTo(cx + size * 0.5, cy - size, cx + size, cy - size * 0.35, cx, cy + size * 0.35);
      ctx.fill();
    };

    const drawRudra = () => {
      const { cx, cy, scale } = getCharacterCenter();
      const q = getQualityConfig(qualityRef.current);
      const isBlinking = blinkCycle > 3.25 && blinkCycle < 3.42;

      ctx.save();
      ctx.translate(cx, cy);

      // Spotlight halo behind Rudra (intensifies with tapHeat & Fever!)
      const haloR = (132 + tapHeat * 22) * scale;
      const haloGrad = ctx.createRadialGradient(0, -10 * scale, 18 * scale, 0, -10 * scale, haloR);
      if (feverOverdriveTimer > 0) {
        haloGrad.addColorStop(0, 'rgba(250, 204, 21, 0.5)');
        haloGrad.addColorStop(0.55, 'rgba(244, 114, 182, 0.28)');
        haloGrad.addColorStop(1, 'rgba(244, 114, 182, 0)');
      } else {
        haloGrad.addColorStop(0, `rgba(244, 114, 182, ${0.3 + tapHeat * 0.22})`);
        haloGrad.addColorStop(0.65, 'rgba(251, 146, 60, 0.14)');
        haloGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      }
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, -10 * scale, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Fever rotating starburst rays
      if ((feverOverdriveTimer > 0 || tapHeat > 0.55) && q.enableGlow) {
        ctx.save();
        ctx.rotate(elapsed * (feverOverdriveTimer > 0 ? 1.1 : 0.45));
        ctx.fillStyle =
          feverOverdriveTimer > 0 ? 'rgba(254, 240, 138, 0.14)' : 'rgba(244, 114, 182, 0.08)';
        for (let i = 0; i < 10; i++) {
          ctx.rotate((Math.PI * 2) / 10);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-14 * scale, -142 * scale);
          ctx.lineTo(14 * scale, -142 * scale);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Orbiting Heart Omurice Drones when Omurice upgrade is bought!
      const droneCount = Math.min(5, levels.omurice);
      if (droneCount > 0) {
        for (let i = 0; i < droneCount; i++) {
          const ang = elapsed * 1.4 + (i * Math.PI * 2) / droneCount;
          const ox = Math.cos(ang) * 108 * scale;
          const oy = Math.sin(ang) * 32 * scale - 10 * scale + Math.sin(elapsed * 4 + i) * 5;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.scale(scale * 0.72, scale * 0.72);
          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.ellipse(0, 5, 20, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 9, 0, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#EF4444';
          drawHeart(0, -2, 4.2);
          ctx.restore();
        }
      }

      // Lively idle sway + squash & stretch bounce + tap lean!
      const idleSway = Math.sin(elapsed * (2.6 + tapHeat * 3)) * 0.035;
      const breathe = Math.sin(elapsed * 3.2) * 0.028;
      const sx = scale * (1 + bounce * 0.15 - breathe);
      const sy = scale * (1 - bounce * 0.12 + breathe);
      ctx.rotate(idleSway + leanCurrent * 0.09);
      ctx.scale(sx, sy);

      // Wagging fluffy black cat tail behind Rudra
      const tailWag = Math.sin(elapsed * (feverOverdriveTimer > 0 ? 13 : 5.5 + tapHeat * 6) + bounce * 3) * 20;
      ctx.save();
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(32, 56);
      ctx.bezierCurveTo(72, 46, 86 + tailWag * 0.6, 4, 70 + tailWag, -14);
      ctx.stroke();
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(70 + tailWag, -14, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Classic Victorian Maid Dress (black bodice + pleated skirt with lively swish)
      const skirtSwing = leanCurrent * 6 + Math.sin(elapsed * 3.5) * 2;
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.moveTo(-42, 22);
      ctx.lineTo(42, 22);
      ctx.lineTo(66 + skirtSwing, 98);
      ctx.quadraticCurveTo(skirtSwing * 0.5, 112, -66 + skirtSwing, 98);
      ctx.closePath();
      ctx.fill();

      // White frilly petticoat hem
      ctx.fillStyle = '#FFFFFF';
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.arc(i * 11 + skirtSwing * 0.85, 98, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp White Maid Apron with lacy edges
      ctx.fillStyle = '#FFF5F7';
      ctx.beginPath();
      ctx.moveTo(-26, 26);
      ctx.lineTo(26, 26);
      ctx.lineTo(38 + skirtSwing * 0.7, 92);
      ctx.quadraticCurveTo(skirtSwing * 0.35, 102, -38 + skirtSwing * 0.7, 92);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#F9A8D4';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Waving Left Arm + Cat-Paw Gesture (or Fluffy Pink Feather Duster!)
      ctx.save();
      const waveAngle = -0.35 - Math.sin(elapsed * 7 + pawWave * 5) * (0.18 + pawWave * 0.42);
      ctx.translate(-44, 34);
      ctx.rotate(waveAngle);
      ctx.strokeStyle = '#FFE4CC';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-20, -24);
      ctx.stroke();
      // Cute paw hand
      ctx.fillStyle = '#FFE4CC';
      ctx.beginPath();
      ctx.arc(-22, -26, 7, 0, Math.PI * 2);
      ctx.fill();
      // Crit Duster feather wand when bought!
      if (levels.duster > 0) {
        ctx.strokeStyle = '#F472B6';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-22, -26);
        ctx.lineTo(-34, -52);
        ctx.stroke();
        ctx.fillStyle = '#F9A8D4';
        ctx.beginPath();
        ctx.arc(-36, -56, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-38, -59, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Puffy white maid sleeves
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-44, 34, 15, 13, -0.3, 0, Math.PI * 2);
      ctx.ellipse(44, 34, 15, 13, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Pink ribbon bow at collar & waist
      const drawBow = (bx: number, by: number, bScale: number) => {
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(bScale, bScale);
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-16, -9);
        ctx.lineTo(-14, 9);
        ctx.closePath();
        ctx.moveTo(0, 0);
        ctx.lineTo(16, -9);
        ctx.lineTo(14, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawBow(0, 26, 0.9);
      drawBow(0, 54, 1.15);

      // Silver serving tray with Heart Omurice on right hand
      ctx.save();
      ctx.translate(56, 42 - bounce * 10);
      ctx.rotate(Math.sin(elapsed * 4) * 0.04);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(0, 8, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Golden omelette dome
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 11, 0, Math.PI, 0);
      ctx.fill();
      // Ketchup heart on omurice!
      ctx.fillStyle = '#EF4444';
      drawHeart(0, -1, 5.5);
      ctx.restore();

      // Neck & Head (slight playful head-tilt)
      ctx.save();
      ctx.rotate(leanCurrent * 0.06);
      ctx.fillStyle = '#FDE2C8';
      ctx.fillRect(-10, 8, 20, 18);

      // Messy dark hair back layer
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.arc(0, -28, 45, 0, Math.PI * 2);
      ctx.fill();

      // Face
      ctx.fillStyle = '#FFE4CC';
      ctx.beginPath();
      ctx.ellipse(0, -20, 36, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute anime blush cheeks
      ctx.fillStyle = `rgba(244, 114, 182, ${0.34 + blushGlow * 0.36})`;
      ctx.beginPath();
      ctx.ellipse(-20, -10, 8.5, 4.8, 0, 0, Math.PI * 2);
      ctx.ellipse(20, -10, 8.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive Eyes (blink naturally, happy ^ ^ during Fever, wink on crits!)
      const drawHappyArcEye = (ex: number) => {
        ctx.strokeStyle = '#1E1B4B';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, -19, 6.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      };

      if (isBlinking) {
        ctx.strokeStyle = '#1E1B4B';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-20, -19);
        ctx.lineTo(-8, -19);
        ctx.moveTo(8, -19);
        ctx.lineTo(20, -19);
        ctx.stroke();
      } else {
        // Left eye
        if (feverOverdriveTimer > 0) {
          drawHappyArcEye(-14);
        } else {
          ctx.fillStyle = '#1E1B4B';
          ctx.beginPath();
          ctx.ellipse(-14, -20, 6.5, 8.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(-14, -17, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-16, -23, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Right eye (winks!)
        if (winkTimer > 0 || feverOverdriveTimer > 0) {
          drawHappyArcEye(14);
        } else {
          ctx.fillStyle = '#1E1B4B';
          ctx.beginPath();
          ctx.ellipse(14, -20, 6.5, 8.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(14, -17, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(12, -23, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Playful cat-mouth (:3) smile (opens happily during bounce/fever)
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-4.5, -5, 4.5, 0.15, Math.PI - 0.1);
      ctx.arc(4.5, -5, 4.5, 0.1, Math.PI - 0.15);
      ctx.stroke();
      if (bounce > 0.35 || feverOverdriveTimer > 0) {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(0, -1, 3.5, 0, Math.PI);
        ctx.fill();
      }

      // Styled messy dark boy bangs
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.moveTo(-40, -28);
      ctx.quadraticCurveTo(-24, -64, 0, -64);
      ctx.quadraticCurveTo(24, -64, 40, -28);
      ctx.lineTo(28, -32);
      ctx.lineTo(18, -42);
      ctx.lineTo(8, -28);
      ctx.lineTo(0, -40);
      ctx.lineTo(-10, -27);
      ctx.lineTo(-22, -41);
      ctx.lineTo(-32, -30);
      ctx.closePath();
      ctx.fill();

      // White Lacy Maid Headband
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, -22, 41, Math.PI * 1.16, Math.PI * 1.84);
      ctx.stroke();
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bouncy Fluffy Cat Ears (scale slightly with Fluffy Ears upgrade!)
      const earScale = 1 + Math.min(0.28, levels.ears * 0.045);
      const twitch = Math.sin(earTwitch * Math.PI * 2) * 0.24 + Math.sin(elapsed * 2.1) * 0.04;
      const drawCatEar = (side: -1 | 1) => {
        ctx.save();
        ctx.translate(side * 27, -56);
        ctx.rotate(side * (0.28 + twitch));
        ctx.scale(earScale, earScale);
        // Outer dark fluffy ear
        ctx.fillStyle = '#1E1B4B';
        ctx.beginPath();
        ctx.moveTo(-16, 12);
        ctx.quadraticCurveTo(0, -30, 16, 12);
        ctx.closePath();
        ctx.fill();
        // Pink inner ear
        ctx.fillStyle = '#F9A8D4';
        ctx.beginPath();
        ctx.moveTo(-9, 8);
        ctx.quadraticCurveTo(0, -16, 9, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawCatEar(-1);
      drawCatEar(1);
      ctx.restore();

      // Cute golden cat bell on collar (gleams with Maid Bell upgrades!)
      const bellR = 5.5 + Math.min(3, levels.bell * 0.6);
      if (levels.bell > 0) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + Math.sin(elapsed * 7) * 0.25})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 33, bellR + 4 + Math.sin(elapsed * 6) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 33, bellR, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Cute Comic Speech Bubble next to Rudra
      if (speechTimer > 0 && speechText) {
        ctx.save();
        const bx = cx + 76 * scale;
        const by = cy - 78 * scale;
        const alpha = Math.min(1, speechTimer * 2.5);
        ctx.globalAlpha = alpha;
        ctx.font = '800 12px system-ui, sans-serif';
        const tw = Math.min(156, Math.max(88, ctx.measureText(speechText).width + 24));
        const clampedBx = Math.min(vw - tw / 2 - 12, Math.max(tw / 2 + 12, bx));
        ctx.fillStyle = '#FFF1F2';
        ctx.beginPath();
        ctx.roundRect(clampedBx - tw / 2, by - 16, tw, 30, 12);
        ctx.fill();
        ctx.strokeStyle = '#F472B6';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#831843';
        ctx.textAlign = 'center';
        ctx.fillText(speechText, clampedBx, by + 3);
        ctx.restore();
      }

      // Floating Rudra nameplate directly on top of Rudra's cat ears
      ctx.save();
      const labelY = cy - 114 * scale;
      ctx.font = '800 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(cx - 56, labelY - 12, 112, 22, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#F9A8D4';
      ctx.fillText('Rudra · Tap Me!', cx, labelY + 3);
      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();

    const update = (dt: number) => {
      elapsed += dt;
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        finishRun();
        return;
      }

      bounce = Math.max(0, bounce - dt * 5.8);
      earTwitch = Math.max(0, earTwitch - dt * 4.5);
      pawWave = Math.max(0, pawWave - dt * 3.8);
      tapHeat = Math.max(0, tapHeat - dt * 0.28);
      leanTarget *= Math.max(0, 1 - dt * 3.2);
      leanCurrent += (leanTarget - leanCurrent) * Math.min(1, dt * 11);
      blinkCycle = (blinkCycle + dt) % 3.5;
      if (speechTimer > 0) speechTimer = Math.max(0, speechTimer - dt);
      winkTimer = Math.max(0, winkTimer - dt);
      blushGlow = Math.max(0, blushGlow - dt * 0.45);
      shake = Math.max(0, shake - dt);

      const stats = getStats();

      // Auto-tips from Heart Omurice upgrade
      if (stats.autoPerSec > 0) {
        autoCarry += stats.autoPerSec * stats.feverMult * dt;
        if (autoCarry >= 1) {
          const whole = Math.floor(autoCarry);
          autoCarry -= whole;
          totalTipsEarned += whole;
          spendableTips += whole;
        }
      }

      // Fever decay or overdrive countdown
      if (feverOverdriveTimer > 0) {
        feverOverdriveTimer = Math.max(0, feverOverdriveTimer - dt);
        feverMeter = (feverOverdriveTimer / 8) * 100;
      } else {
        feverMeter = Math.max(0, feverMeter - dt * 8.5);
      }

      // Golden Cat-Bell VIP orders (keep clear of wrapped mobile top HUD)
      const minVipY = vw < 500 ? 136 : 108;
      if (vipBell.active) {
        vipBell.ttl -= dt;
        vipBell.x += vipBell.vx * dt;
        vipBell.y = Math.max(minVipY, Math.min(vh * 0.42, vipBell.y + Math.sin(elapsed * 4.5) * 28 * dt));
        if (vipBell.x < 56 || vipBell.x > vw - 56) vipBell.vx *= -1;
        if (vipBell.ttl <= 0) {
          vipBell.active = false;
        }
      } else {
        nextVipTimer -= dt;
        if (nextVipTimer <= 0) {
          vipBell.active = true;
          vipBell.x = vw * (0.2 + Math.random() * 0.6);
          vipBell.y = Math.max(minVipY, vh * 0.24);
          vipBell.vx = (Math.random() < 0.5 ? -1 : 1) * (58 + Math.random() * 36);
          vipBell.maxTtl = 6.5;
          vipBell.ttl = 6.5;
          nextVipTimer = Math.max(7.5, 11.5 - levels.bell * 0.6);
        }
      }

      // Particles & pops
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);

      for (const pop of pops) {
        pop.y -= 52 * dt;
        pop.life -= dt;
      }
      pops = pops.filter((p) => p.life > 0);

      for (const rip of tapRipples) {
        rip.r += ((rip.maxR - rip.r) * Math.min(1, dt * 11));
        rip.life -= dt;
      }
      tapRipples = tapRipples.filter((r) => r.life > 0);

      const now = performance.now();
      if (now - lastHudSync > 75) {
        lastHudSync = now;
        const roundedTips = Math.round(totalTipsEarned);
        const kuhh = MARKING_SCHEMES['rudra-maid'].computeKuhhPoints({
          tips: roundedTips,
          vipServed,
          upgradesBought,
          fevers,
        });
        setHud({
          tips: Math.floor(spendableTips),
          kuhh,
          timeLeft: Math.ceil(timeLeft),
          tipPerTap: stats.tipPerTap * stats.feverMult,
          autoPerSec: stats.autoPerSec * stats.feverMult,
          critPct: stats.critPct,
          feverPct: Math.round(feverMeter),
          feverMult: stats.feverMult,
          vipServed,
          fevers,
          levels: { ...levels },
        });
        multiplayerRef.current?.sendState({
          score: roundedTips,
          kuhh,
          alive: true,
        });
      }

      const mpCheck = multiplayerRef.current;
      if (mpCheck?.active && mpCheck.remoteState.actionSeq > lastRemoteActionSeq) {
        lastRemoteActionSeq = mpCheck.remoteState.actionSeq;
        remoteBursts.push({
          x: (mpCheck.remoteState.actionX || 0.5) * vw,
          y: (mpCheck.remoteState.actionY || 0.5) * vh,
          color: mpCheck.remoteColor,
          label: `${mpCheck.remoteName} +TIP!`,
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
      const q = getQualityConfig(qualityRef.current);
      ctx.save();
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
      }

      // Cozy Warm Maid Cafe Stage backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      if (feverOverdriveTimer > 0) {
        bg.addColorStop(0, '#3B0764');
        bg.addColorStop(0.5, '#701A75');
        bg.addColorStop(1, '#1E1B4B');
      } else {
        bg.addColorStop(0, '#1B1028');
        bg.addColorStop(0.55, '#2E1437');
        bg.addColorStop(1, '#140D21');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Subtle Maid Cafe wallpaper stripes & wainscoting
      const { cy, scale } = getCharacterCenter();
      const stageFloorY = cy + 92 * scale;
      if (q.enableExtraParallax) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.035)';
        for (let sx = 0; sx < vw; sx += 44) {
          ctx.fillRect(sx, 0, 22, stageFloorY);
        }
      }

      // Cafe wooden wainscoting & checkerboard stage floor
      ctx.fillStyle = '#25132E';
      ctx.fillRect(0, stageFloorY, vw, vh - stageFloorY);
      const tileW = 46;
      const cols = Math.ceil(vw / tileW) + 1;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(244, 114, 182, 0.08)' : 'rgba(255, 255, 255, 0.03)';
          ctx.fillRect(c * tileW, stageFloorY + r * 26, tileW, 26);
        }
      }
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(0, stageFloorY - 2, vw, 2.5);

      // Cozy Cafe Tables with Parfaits on left/right (desktop & wide mobile)
      if (vw > 460) {
        const drawCafeTable = (tx: number) => {
          const ty = stageFloorY + 6;
          ctx.fillStyle = '#4A1D4E';
          ctx.fillRect(tx - 3, ty - 28, 6, 28);
          ctx.fillStyle = '#FFF1F2';
          ctx.beginPath();
          ctx.ellipse(tx, ty - 28, 28, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#F472B6';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Cute strawberry parfait cup
          ctx.fillStyle = '#FBCFE8';
          ctx.beginPath();
          ctx.moveTo(tx - 7, ty - 42);
          ctx.lineTo(tx + 7, ty - 42);
          ctx.lineTo(tx + 4, ty - 29);
          ctx.lineTo(tx - 4, ty - 29);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.arc(tx, ty - 44, 5, 0, Math.PI * 2);
          ctx.fill();
        };
        drawCafeTable(Math.max(46, vw * 0.14));
        drawCafeTable(Math.min(vw - 46, vw * 0.86));
      }

      // Drifting Ambient Cafe Hearts
      for (const h of ambientHearts) {
        const hx = h.x * vw + Math.sin(elapsed * 0.9 + h.phase) * 14;
        const hy = ((h.y - elapsed * h.speed) % 1 + 1) * stageFloorY;
        ctx.save();
        ctx.globalAlpha = 0.14 + tapHeat * 0.12;
        ctx.fillStyle = feverOverdriveTimer > 0 ? '#FDE047' : '#F472B6';
        drawHeart(hx, hy, h.size);
        ctx.restore();
      }

      // Glowing Neon "NYAA CAFE" Sign on wall behind Rudra
      {
        const signY = Math.max(106, cy - 122 * scale);
        ctx.save();
        ctx.fillStyle = 'rgba(24, 12, 38, 0.78)';
        ctx.beginPath();
        ctx.roundRect(vw / 2 - 74, signY - 14, 148, 26, 13);
        ctx.fill();
        ctx.strokeStyle = feverOverdriveTimer > 0 ? '#FACC15' : '#F472B6';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = feverOverdriveTimer > 0 ? '#FEF08A' : '#FBCFE8';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♥ NYAA MAID CAFE ♥', vw / 2, signY + 3);
        ctx.restore();
      }

      // Fairy-light garland draped across upper cafe wall
      if (q.enableExtraParallax) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 82);
        ctx.quadraticCurveTo(vw / 2, 132, vw, 82);
        ctx.stroke();

        for (let i = 1; i < 12; i++) {
          const t = i / 12;
          const bx = vw * t;
          const by = 82 + 4 * t * (1 - t) * 50;
          const pulse = 0.55 + Math.sin(elapsed * 4 + i) * 0.35;
          ctx.fillStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${pulse})` : `rgba(249, 168, 212, ${pulse})`;
          ctx.beginPath();
          ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Rudra in center spotlight!
      drawRudra();

      // Expanding Tap Ripples
      for (const rip of tapRipples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rip.life / rip.maxLife) * 0.65;
        ctx.strokeStyle = rip.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawRemoteBursts(ctx, remoteBursts);

      // Golden Cat-Bell VIP order target
      if (vipBell.active) {
        ctx.save();
        ctx.translate(vipBell.x, vipBell.y);
        const pulse = 1 + Math.sin(elapsed * 12) * 0.09;
        ctx.scale(pulse, pulse);

        // Countdown ring
        const ratio = Math.max(0, vipBell.ttl / vipBell.maxTtl);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
        ctx.stroke();

        // Golden Bell badge
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#08101E';
        ctx.font = '800 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('VIP', 0, -1);
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.fillText('+3s BELL', 0, 12);
        ctx.restore();
      }

      // Particles
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        if (p.shape === 'heart') {
          drawHeart(p.x, p.y, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Pop Texts
      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = `800 ${Math.round(16 * pop.scale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#08101E';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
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
    if (finishRunRef) finishRunRef.current = finishRun;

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
        className="block w-full h-full touch-none cursor-pointer"
      />

      {phase === 'PLAYING' && (
        <>
          {/* Compact Non-Colliding Top HUD */}
          <div className="pointer-events-none fixed top-3 left-3 right-[144px] sm:right-48 z-10 flex flex-wrap items-center gap-2">
            <div className="bg-[#120B20]/88 backdrop-blur-sm border border-[#F472B6]/40 rounded-xl px-3 py-1.5 flex items-center gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#F9A8D4]">
                  Tips Wallet
                </div>
                <div className="font-mono text-base sm:text-lg font-extrabold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.tips.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-[#F8FAFC]/15" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Kuhh
                </div>
                <div className="font-mono text-sm sm:text-base font-extrabold text-[#FACC15] leading-tight tabular-nums">
                  {hud.kuhh.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="bg-[#120B20]/88 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
              <Clock className={`w-4 h-4 ${hud.timeLeft <= 10 ? 'text-[#F87171] animate-pulse' : 'text-[#38BDF8]'}`} />
              <span
                className={`font-mono text-sm font-extrabold tabular-nums ${
                  hud.timeLeft <= 10 ? 'text-[#F87171]' : 'text-[#F8FAFC]'
                }`}
              >
                {hud.timeLeft}s
              </span>
            </div>

            {/* Fever Meter */}
            <div className="bg-[#120B20]/88 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 py-1.5 flex items-center gap-2">
              {hud.feverMult >= 4 ? (
                <Flame className="w-4 h-4 text-[#FACC15] animate-pulse" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#F472B6]" />
              )}
              <div className="w-16 sm:w-24 h-2 rounded-full bg-[#2E1A47] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.feverMult >= 4 ? 'bg-[#FACC15]' : 'bg-[#F472B6]'
                  }`}
                  style={{ width: `${hud.feverPct}%` }}
                />
              </div>
              <span className="font-mono text-xs font-extrabold text-[#FACC15] tabular-nums">
                x{hud.feverMult}
              </span>
            </div>

            {hud.kuhh > 0 && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  actionsRef.current.cashOut();
                }}
                className="pointer-events-auto hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1E293B]/90 border border-[#34D399]/40 text-[11px] font-bold text-[#34D399] hover:bg-[#34D399] hover:text-[#08101E] cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Cash Out</span>
              </button>
            )}
          </div>

          {/* Live Cafe Stats Strip + 4-Button Upgrade Dock (Thumb-friendly on Mobile & Desktop) */}
          <div className="fixed bottom-3 inset-x-3 z-20 max-w-2xl mx-auto space-y-2 pb-[env(safe-area-inset-bottom)]">
            <div className="pointer-events-none flex items-center justify-center gap-3 text-[11px] font-mono text-[#FBCFE8]">
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3 h-3 text-[#F472B6] fill-[#F472B6]" />+{hud.tipPerTap}/tap
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3 h-3 text-[#FB923C]" />+{hud.autoPerSec}/s
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Bell className="w-3 h-3 text-[#FACC15]" />
                {hud.critPct}% crit
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
              {UPGRADES.map((up) => {
                const lvl = hud.levels[up.id];
                const cost = getUpgradeCost(up, lvl);
                const canAfford = hud.tips >= cost;
                return (
                  <button
                    key={up.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      actionsRef.current.buyUpgrade(up.id);
                    }}
                    disabled={!canAfford}
                    className={`min-h-[58px] rounded-xl px-2 py-2 border text-left transition-transform active:scale-95 cursor-pointer flex flex-col justify-between ${
                      canAfford
                        ? 'bg-[#221236]/94 border-[#F472B6]/65 text-[#F8FAFC] shadow-[0_6px_18px_-6px_rgba(244,114,182,0.5)]'
                        : 'bg-[#120B20]/84 border-[#F8FAFC]/12 text-[#94A3B8] opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] sm:text-xs font-extrabold truncate">
                        {up.name}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-[#F9A8D4] shrink-0">
                        L{lvl}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-1">
                      <span className="text-[9px] sm:text-[10px] text-[#CBD5E1] truncate">
                        {up.effectLabel}
                      </span>
                      <span
                        className="font-mono text-[11px] font-extrabold tabular-nums shrink-0"
                        style={{ color: canAfford ? up.accent : '#64748B' }}
                      >
                        {cost}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
