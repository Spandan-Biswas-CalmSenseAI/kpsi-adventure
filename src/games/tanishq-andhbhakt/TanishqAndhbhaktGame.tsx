import React, { useEffect, useRef, useState } from 'react';
import { Flame, Heart, Sparkles, Users } from 'lucide-react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteNameTag } from '../../lib/multiplayerCanvas';

interface SkyItem {
  id: number;
  kind: 'lotus' | 'golden-lotus' | 'megaphone' | 'heart' | 'cloud';
  x: number;
  y: number;
  vy: number;
  bob: number;
  radius: number;
  alive: boolean;
}

interface CrowdFan {
  x: number;
  bobOffset: number;
  shirt: string;
}

interface LotusParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface RallyPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TanishqHud {
  kuhh: number;
  lotusesCollected: number;
  supporters: number;
  supernovas: number;
  combo: number;
  hearts: number;
  supernovaPct: number;
  supernovaActive: boolean;
  supernovaLeft: number;
}

const CHEERS = [
  'TANISHQ ZINDABAD!',
  'ORANGE WAVE!',
  'LOTUS POWER!',
  'FULL RALLY!',
  'JAI LOTUS!',
];

/**
 * Exact 5-petal curved orange lotus with 3 green sepals & curved black stem
 * matching the user's reference lotus symbol.
 */
function drawExactLotus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot = 0,
  isGolden = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  const petalGrad = ctx.createLinearGradient(-32, -25, 32, 18);
  if (isGolden) {
    petalGrad.addColorStop(0, '#FEF08A');
    petalGrad.addColorStop(0.5, '#FACC15');
    petalGrad.addColorStop(1, '#FF6B00');
  } else {
    petalGrad.addColorStop(0, '#FED7AA');
    petalGrad.addColorStop(0.35, '#FB923C');
    petalGrad.addColorStop(1, '#F97316');
  }

  ctx.strokeStyle = '#0A0A0A';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Outer left & right petals
  ctx.fillStyle = petalGrad;
  ctx.beginPath();
  ctx.moveTo(-11, 14);
  ctx.bezierCurveTo(-32, 12, -38, -11, -46, -28);
  ctx.bezierCurveTo(-29, -24, -20, -12, -16, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(11, 14);
  ctx.bezierCurveTo(32, 12, 38, -11, 46, -28);
  ctx.bezierCurveTo(29, -24, 20, -12, 16, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner left & right petals
  ctx.fillStyle = isGolden ? '#FACC15' : '#F97316';
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.bezierCurveTo(-22, 10, -24, -11, -25, -30);
  ctx.bezierCurveTo(-13, -21, -8, -9, -6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(6, 14);
  ctx.bezierCurveTo(22, 10, 24, -11, 25, -30);
  ctx.bezierCurveTo(13, -21, 8, -9, 6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tall pointed center petal
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.bezierCurveTo(-12.5, -14, -15, 8, 0, 16);
  ctx.bezierCurveTo(15, 8, 12.5, -14, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3 Green sepals
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.moveTo(-7, 15);
  ctx.bezierCurveTo(-17, 14, -26, 17, -33, 22);
  ctx.bezierCurveTo(-22, 25, -12, 24, -5, 19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(7, 15);
  ctx.bezierCurveTo(17, 14, 26, 17, 33, 22);
  ctx.bezierCurveTo(22, 25, 12, 24, 5, 19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-9, 17);
  ctx.bezierCurveTo(-4, 14, 4, 14, 9, 17);
  ctx.bezierCurveTo(10, 25, 5, 28, 0, 29);
  ctx.bezierCurveTo(-5, 28, -10, 25, -9, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curved black stem lines
  ctx.beginPath();
  ctx.moveTo(-3, 29);
  ctx.bezierCurveTo(-1.5, 37, -5, 44, -15, 43);
  ctx.moveTo(3, 29);
  ctx.bezierCurveTo(1.5, 37, 4, 45, 12, 45);
  ctx.stroke();

  ctx.restore();
}

export function TanishqAndhbhaktGame({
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

  const thrustRef = useRef({ pointer: false, key: false });

  const [hud, setHud] = useState<TanishqHud>({
    kuhh: 0,
    lotusesCollected: 0,
    supporters: 4,
    supernovas: 0,
    combo: 0,
    hearts: 4,
    supernovaPct: 0,
    supernovaActive: false,
    supernovaLeft: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let nextId = 1;

    const getBounds = () => {
      const topY = 82;
      const roadY = vh - 96;
      const tanishqX = Math.max(90, Math.min(200, vw * 0.22));
      return { topY, roadY, tanishqX };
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

    // Surfing State
    let tanishqY = vh * 0.45;
    let vy = 0;
    let invulnTimer = 0;
    let supernovaTimer = 0;
    let supernovaCharge = 0;
    let shakeTimer = 0;

    let lotusesCollected = 0;
    let supporters = 4;
    let cloudsBlasted = 0;
    let supernovas = 0;
    let combo = 0;
    let maxCombo = 0;
    let hearts = 4;
    let scrollDist = 0;
    let elapsed = 0;
    let spawnTimer = 0.55;
    let lastHudSync = 0;
    let gameOverFired = false;

    let items: SkyItem[] = [];
    let crowd: CrowdFan[] = [
      { x: 42, bobOffset: 0, shirt: '#FF6B00' },
      { x: 92, bobOffset: 1.2, shirt: '#FACC15' },
      { x: 142, bobOffset: 2.4, shirt: '#FB923C' },
      { x: 192, bobOffset: 0.7, shirt: '#F97316' },
    ];
    let particles: LotusParticle[] = [];
    let pops: RallyPop[] = [];

    const addPop = (x: number, y: number, text: string, color = '#FF8C00') => {
      pops.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
    };

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      const q = getQualityConfig(qualityRef.current);
      const n = Math.round(count * q.particleScale);
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, n) + Math.random() * 0.5;
        const spd = 70 + Math.random() * 175;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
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
        targetsLit: lotusesCollected,
        bounces: supporters,
        powerups: cloudsBlasted,
        wavesCleared: supernovas,
        maxCombo,
      };
      const kuhhPoints = MARKING_SCHEMES['tanishq-andhbhakt'].computeKuhhPoints(metrics);
      const rawScore = lotusesCollected * 100 + supporters * 120 + supernovas * 350;
      onGameOverRef.current({
        gameId: 'tanishq-andhbhakt',
        rawScore,
        kuhhPoints,
        summaryMetric: `${lotusesCollected} lit · ${supporters} fans · ${maxCombo}x combo`,
        breakdown: [
          { label: 'Orange Lotuses Collected', value: `${lotusesCollected}` },
          { label: 'Parade Rally Fans', value: `${supporters}` },
          { label: 'Clouds Blasted & Supernovas', value: `${cloudsBlasted} · ${supernovas}` },
          { label: 'Best Rally Streak', value: `${maxCombo}x` },
        ],
        metrics,
      });
    };

    const spawnSkyWave = () => {
      const { topY, roadY } = getBounds();
      const usableH = Math.max(120, roadY - topY - 80);
      const y = topY + 40 + Math.random() * usableH;
      const roll = Math.random();

      if (roll < 0.20) {
        // Grumpy Fact-Check Storm Cloud (fair tight hitbox)
        items.push({
          id: nextId++,
          kind: 'cloud',
          x: vw + 50,
          y,
          vy: (Math.random() - 0.5) * 26,
          bob: Math.random() * Math.PI * 2,
          radius: 22,
          alive: true,
        });
      } else if (roll < 0.34) {
        // Rally Megaphone (recruits big cheering fans below!)
        items.push({
          id: nextId++,
          kind: 'megaphone',
          x: vw + 50,
          y,
          vy: 0,
          bob: Math.random() * Math.PI * 2,
          radius: 34,
          alive: true,
        });
      } else if (roll < 0.41 && hearts < 4) {
        items.push({
          id: nextId++,
          kind: 'heart',
          x: vw + 50,
          y,
          vy: 0,
          bob: 0,
          radius: 30,
          alive: true,
        });
      } else {
        // Line of 3 Big 5-Petal Orange Lotuses (with occasional Golden Maha-Lotus!)
        const isGolden = roll > 0.84;
        const count = isGolden ? 1 : 3;
        for (let i = 0; i < count; i++) {
          items.push({
            id: nextId++,
            kind: isGolden ? 'golden-lotus' : 'lotus',
            x: vw + 50 + i * 74,
            y: Math.max(topY + 46, Math.min(roadY - 56, y + Math.sin(i * 0.9) * 18)),
            vy: 0,
            bob: i * 0.6,
            radius: isGolden ? 40 : 34,
            alive: true,
          });
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.code === 'Space' || e.key === ' ' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        thrustRef.current.key = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        thrustRef.current.key = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const update = (dt: number) => {
      elapsed += dt;
      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (supernovaTimer > 0) supernovaTimer = Math.max(0, supernovaTimer - dt);

      const { topY, roadY, tanishqX } = getBounds();
      const speed = (265 + Math.min(180, lotusesCollected * 2.1)) * (supernovaTimer > 0 ? 1.25 : 1);
      scrollDist += speed * dt;

      const thrusting = thrustRef.current.pointer || thrustRef.current.key;
      if (thrusting) {
        vy -= 1420 * dt;
        if (Math.random() < 0.75) {
          particles.push({
            x: tanishqX - 18,
            y: tanishqY + 24,
            vx: -140 - Math.random() * 60,
            vy: 40 + Math.random() * 50,
            size: 3.5,
            color: supernovaTimer > 0 ? '#FACC15' : '#FF6B00',
            life: 0.35,
            maxLife: 0.35,
          });
        }
      } else {
        vy += 1080 * dt;
      }
      vy = Math.max(-460, Math.min(460, vy));
      tanishqY += vy * dt;

      if (tanishqY < topY + 26) {
        tanishqY = topY + 26;
        vy = Math.max(0, vy);
      } else if (tanishqY > roadY - 38) {
        tanishqY = roadY - 38;
        vy = Math.min(0, vy);
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnSkyWave();
        spawnTimer = Math.max(0.55, 1.05 - lotusesCollected * 0.004);
      }

      for (const it of items) {
        if (!it.alive) continue;
        it.bob += dt * 4;
        it.x -= speed * dt;
        it.y += (it.vy + Math.sin(it.bob) * 18) * dt;

        // Gentle magnetic lotus pull toward Tanishq when close!
        const dx = tanishqX - it.x;
        const dy = tanishqY - it.y;
        const dist = Math.hypot(dx, dy);
        if (it.kind !== 'cloud' && dist > 1 && dist < (supernovaTimer > 0 ? 220 : 150)) {
          const pull = (supernovaTimer > 0 ? 480 : 290) * dt;
          it.x += (dx / dist) * pull;
          it.y += (dy / dist) * pull;
        }

        const hitRadius = it.kind === 'cloud' ? it.radius + 18 : it.radius + 54;
        if (Math.hypot(it.x - tanishqX, it.y - tanishqY) <= hitRadius) {
          it.alive = false;
          if (it.kind === 'cloud') {
            if (supernovaTimer > 0) {
              cloudsBlasted += 1;
              soundEngine.playJunkSmash();
              shakeTimer = 0.14;
              spawnBurst(it.x, it.y, '#FACC15', 16);
              addPop(it.x, it.y - 12, 'CLOUD VAPORIZED! +25', '#FACC15');
            } else if (invulnTimer <= 0) {
              hearts -= 1;
              combo = 0;
              invulnTimer = 1.2;
              shakeTimer = 0.25;
              soundEngine.playHit();
              spawnBurst(it.x, it.y, '#EF4444', 14);
              addPop(tanishqX, tanishqY - 36, 'STORM CLOUD! -1 HP', '#F87171');
              if (hearts <= 0) {
                triggerGameOver();
                return;
              }
            }
          } else if (it.kind === 'megaphone') {
            supporters += 2;
            const shirts = ['#FF6B00', '#FACC15', '#FB923C', '#F97316'];
            for (let i = 0; i < 2 && crowd.length < 22; i++) {
              crowd.push({
                x: Math.min(vw - 28, 42 + crowd.length * 46),
                bobOffset: crowd.length * 0.85,
                shirt: shirts[crowd.length % shirts.length],
              });
            }
            supernovaCharge = Math.min(100, supernovaCharge + 25);
            soundEngine.playLotusChant();
            spawnBurst(it.x, it.y, '#FACC15', 16);
            addPop(it.x, it.y - 16, `+2 RALLY FANS! (${supporters})`, '#FACC15');
          } else if (it.kind === 'heart') {
            hearts = Math.min(4, hearts + 1);
            soundEngine.playChaiBoost();
            spawnBurst(it.x, it.y, '#F43F5E', 14);
            addPop(it.x, it.y - 14, '+1 HEART!', '#F43F5E');
          } else {
            const isGold = it.kind === 'golden-lotus';
            lotusesCollected += isGold ? 3 : 1;
            combo += 1;
            maxCombo = Math.max(maxCombo, combo);
            supernovaCharge = Math.min(100, supernovaCharge + (isGold ? 30 : 12));
            soundEngine.playLotusCatch(combo, isGold);
            spawnBurst(it.x, it.y, isGold ? '#FACC15' : '#FF6B00', isGold ? 16 : 9);
            if (isGold) {
              addPop(it.x, it.y - 14, 'MAHA LOTUS +3!', '#FACC15');
            } else if (combo % 8 === 0) {
              addPop(it.x, it.y - 14, CHEERS[(combo / 8) % CHEERS.length], '#FB923C');
            }
          }

          if (supernovaCharge >= 100 && supernovaTimer <= 0) {
            supernovaCharge = 0;
            supernovaTimer = 8.0;
            supernovas += 1;
            soundEngine.playCheckpoint();
            addPop(tanishqX + 40, tanishqY - 46, 'SAFFRON SUPERNOVA!!', '#FACC15');
          }
        } else if (it.x < -60) {
          it.alive = false;
        }
      }
      items = items.filter((it) => it.alive);

      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);

      for (const pop of pops) {
        pop.y -= 34 * dt;
        pop.life -= dt;
      }
      pops = pops.filter((pop) => pop.life > 0);

      if (elapsed - lastHudSync >= 0.05) {
        lastHudSync = elapsed;
        const kuhh = MARKING_SCHEMES['tanishq-andhbhakt'].computeKuhhPoints({
          targetsLit: lotusesCollected,
          bounces: supporters,
          powerups: cloudsBlasted,
          wavesCleared: supernovas,
          maxCombo,
        });
        setHud({
          kuhh,
          lotusesCollected,
          supporters,
          supernovas,
          combo,
          hearts,
          supernovaPct: Math.round(supernovaCharge),
          supernovaActive: supernovaTimer > 0,
          supernovaLeft: Number(supernovaTimer.toFixed(1)),
        });
        multiplayerRef.current?.sendState({
          y: tanishqY / Math.max(1, vh),
          score: lotusesCollected,
          kuhh,
          alive: hearts > 0,
        });
      }
    };

    const draw = () => {
      const { roadY, tanishqX } = getBounds();
      const supernova = supernovaTimer > 0;

      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      }

      // Saffron Festival Sky
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#1B0903');
      bg.addColorStop(0.55, supernova ? '#6B2106' : '#431407');
      bg.addColorStop(1, '#1A0A04');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Scrolling Festival Arches in background
      const archOffset = (scrollDist * 0.45) % 280;
      ctx.strokeStyle = 'rgba(255, 107, 0, 0.16)';
      ctx.lineWidth = 4;
      for (let x = -archOffset; x < vw + 280; x += 280) {
        ctx.beginPath();
        ctx.arc(x + 140, roadY, 120, Math.PI, 0);
        ctx.stroke();
      }

      // Road & Cheering Rally Parade Crowd below!
      ctx.fillStyle = '#2A0E04';
      ctx.fillRect(0, roadY, vw, vh - roadY);
      ctx.strokeStyle = supernova ? '#FACC15' : '#FF6B00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, roadY);
      ctx.lineTo(vw, roadY);
      ctx.stroke();

      // Big Energetic Cheering Rally Crowd running below!
      crowd.forEach((fan, idx) => {
        const stride = Math.sin(elapsed * 8.5 + fan.bobOffset);
        const hop = Math.abs(stride) * 10;
        const armWave = Math.sin(elapsed * 10 + fan.bobOffset) * 0.35;
        ctx.save();
        ctx.translate(fan.x, roadY - hop + 6);

        // Soft shadow on boulevard
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(0, hop + 2, 16, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Running legs
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-5, -4);
        ctx.lineTo(-9 + stride * 7, 4);
        ctx.moveTo(5, -4);
        ctx.lineTo(9 - stride * 7, 4);
        ctx.stroke();

        // Bold saffron/gold kurta torso
        ctx.fillStyle = fan.shirt;
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-13, -38, 26, 35, 8);
        ctx.fill();
        ctx.stroke();

        // Cheering left arm
        ctx.strokeStyle = '#E2A476';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-12, -30);
        ctx.lineTo(-22, -44 + stride * 6);
        ctx.stroke();

        // Head + sunglasses + tilak
        ctx.fillStyle = '#E2A476';
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -49, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hair cap
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, -52, 11.2, Math.PI, 0);
        ctx.fill();

        // Cool dark shades & saffron tilak
        ctx.fillStyle = '#090D16';
        ctx.fillRect(-7, -51, 6, 3.5);
        ctx.fillRect(1, -51, 6, 3.5);
        ctx.fillStyle = '#FF6B00';
        ctx.fillRect(-1.5, -57, 3, 5);

        // Big waving flag & crisp 5-petal orange lotus placard!
        ctx.save();
        ctx.translate(15, -30);
        ctx.rotate(armWave);
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.lineTo(4, -30);
        ctx.stroke();
        drawExactLotus(ctx, 6, -38, 0.34, 0, supernova);
        ctx.restore();

        // Occasional cheering banner above leading fans
        if ((supernova || (combo > 0 && combo % 5 === 0)) && idx % 3 === 0) {
          ctx.fillStyle = 'rgba(255, 107, 0, 0.92)';
          ctx.beginPath();
          ctx.roundRect(-30, -86, 60, 17, 6);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 9px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(supernova ? 'TANISHQ OP!' : 'LOTUS +1!', 0, -75);
        }

        ctx.restore();
      });

      // Sky Items (Exact 5-Petal Orange Lotuses, Megaphones, Storm Clouds)
      for (const it of items) {
        ctx.save();
        if (it.kind === 'cloud') {
          ctx.translate(it.x, it.y);
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(-12, 4, 15, 0, Math.PI * 2);
          ctx.arc(12, 4, 15, 0, Math.PI * 2);
          ctx.arc(0, -6, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FCA5A5';
          ctx.font = '800 9px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('STORM', 0, 5);
        } else if (it.kind === 'megaphone') {
          ctx.translate(it.x, it.y);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#0A0A0A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-24, -18, 48, 36, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0A0A0A';
          ctx.font = '800 11px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('+FANS', 0, 4);
        } else if (it.kind === 'heart') {
          ctx.translate(it.x, it.y);
          ctx.fillStyle = '#F43F5E';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 13px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('+HP', 0, 5);
        } else {
          const isGold = it.kind === 'golden-lotus';
          if (getQualityConfig(qualityRef.current).enableGlow) {
            ctx.fillStyle = isGold ? 'rgba(250, 204, 21, 0.22)' : 'rgba(255, 107, 0, 0.18)';
            ctx.beginPath();
            ctx.arc(it.x, it.y, isGold ? 44 : 36, 0, Math.PI * 2);
            ctx.fill();
          }
          drawExactLotus(ctx, it.x, it.y, isGold ? 0.86 : 0.68, Math.sin(it.bob) * 0.12, isGold);
        }
        ctx.restore();
      }

      // Tanishq Surfing Atop Giant Exact 5-Petal Orange Lotus!
      const blink = invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0;
      if (!blink) {
        const tilt = Math.max(-0.22, Math.min(0.22, vy / 950));
        ctx.save();
        ctx.translate(tanishqX, tanishqY);
        ctx.rotate(tilt);

        if (getQualityConfig(qualityRef.current).enableGlow) {
          const g = ctx.createRadialGradient(0, 0, 10, 0, 0, supernova ? 92 : 68);
          g.addColorStop(0, supernova ? 'rgba(250, 204, 21, 0.48)' : 'rgba(255, 107, 0, 0.3)');
          g.addColorStop(1, 'rgba(255, 107, 0, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, supernova ? 92 : 68, 0, Math.PI * 2);
          ctx.fill();
        }

        // Giant Levitating Exact 5-Petal Orange Lotus Board!
        drawExactLotus(ctx, 0, 18, 0.78, 0, supernova);

        // Tanishq standing heroically on the lotus!
        ctx.fillStyle = '#FF6B00';
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-14, -22, 28, 30, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-9, -22, 5, 29);
        ctx.fillRect(4, -22, 5, 29);

        // Head + Tilak + Shades
        ctx.fillStyle = '#E2A476';
        ctx.beginPath();
        ctx.arc(0, -34, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1C1917';
        ctx.beginPath();
        ctx.arc(0, -38, 14, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FF6B00';
        ctx.fillRect(-1.5, -45, 3, 7);
        ctx.fillStyle = '#08101E';
        ctx.fillRect(-10, -37, 9, 5);
        ctx.fillRect(1, -37, 9, 5);

        // Crisp "Tanishq" Nameplate Pill directly on top of Tanishq!
        ctx.font = '800 13px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(11, 17, 28, 0.88)';
        ctx.beginPath();
        ctx.roundRect(-34, -72, 68, 19, 7);
        ctx.fill();
        ctx.strokeStyle = supernova ? '#FACC15' : '#FF6B00';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = supernova ? '#FEF08A' : '#FDBA74';
        ctx.fillText('Tanishq', 0, -58.5);

        ctx.restore();
      }

      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = '800 14px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#08101E';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Player 2 Sky-Surfer on Glowing Lotus (2-Player Multiplayer)
      const mp = multiplayerRef.current;
      if (mp?.active && mp.remoteConnected) {
        const p2X = Math.max(60, tanishqX - 66);
        const p2Y = Math.max(64, Math.min(roadY - 50, (mp.remoteState.y || 0.45) * vh));
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = mp.remoteColor;
        ctx.beginPath();
        ctx.ellipse(p2X, p2Y + 14, 28, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Surfer silhouette
        ctx.fillStyle = mp.remoteColor;
        ctx.beginPath();
        ctx.roundRect(p2X - 9, p2Y - 14, 18, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#FFE0BD';
        ctx.beginPath();
        ctx.arc(p2X, p2Y - 22, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawRemoteNameTag(ctx, p2X, p2Y - 40, mp.remoteName, mp.remoteColor, mp.remoteState.kuhh);
      }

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
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [runKey]);

  return (
    <div className="relative w-full h-full overflow-hidden touch-game-surface">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          e.preventDefault();
          thrustRef.current.pointer = true;
        }}
        onPointerUp={() => {
          thrustRef.current.pointer = false;
        }}
        onPointerLeave={() => {
          thrustRef.current.pointer = false;
        }}
        onPointerCancel={() => {
          thrustRef.current.pointer = false;
        }}
        className="block w-full h-full touch-none cursor-pointer"
      />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none fixed top-3 left-3 right-[144px] sm:right-48 z-10 flex flex-wrap items-center gap-2">
            <div className="bg-[#230C04]/90 backdrop-blur-sm border border-[#FF6B00]/45 rounded-xl px-3 py-1.5 flex items-center gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#FB923C]">
                  Kuhh
                </div>
                <div className="font-mono text-base sm:text-lg font-extrabold text-[#F8FAFC] leading-tight tabular-nums">
                  {hud.kuhh.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-[#F8FAFC]/15" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                  Lotuses · Fans
                </div>
                <div className="font-mono text-xs sm:text-sm font-bold text-[#F8FAFC] leading-tight tabular-nums flex items-center gap-1.5">
                  <span>{hud.lotusesCollected}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Users className="w-3 h-3 text-[#FB923C]" />
                    {hud.supporters}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-[#230C04]/90 backdrop-blur-sm border border-[#F8FAFC]/15 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 ${
                    i < hud.hearts ? 'text-[#F43F5E] fill-[#F43F5E]' : 'text-[#475569]'
                  }`}
                />
              ))}
              {hud.supernovaActive ? (
                <span className="ml-1 inline-flex items-center gap-0.5 text-xs font-mono font-extrabold text-[#FACC15]">
                  <Flame className="w-3.5 h-3.5" />
                  {hud.supernovaLeft}s
                </span>
              ) : (
                <span className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-[#FDBA74]">
                  <Sparkles className="w-3.5 h-3.5" />
                  {hud.supernovaPct}%
                </span>
              )}
            </div>
          </div>

          <div className="pointer-events-none fixed bottom-2 inset-x-4 z-10 flex justify-center pb-[env(safe-area-inset-bottom)]">
            <div className="px-4 py-1.5 rounded-full bg-[#230C04]/85 border border-[#FF6B00]/35 text-[11px] font-bold text-[#FED7AA]">
              Hold Space or Screen to Surf Up on the Orange Lotus · Release to Swoop!
            </div>
          </div>
        </>
      )}
    </div>
  );
}
