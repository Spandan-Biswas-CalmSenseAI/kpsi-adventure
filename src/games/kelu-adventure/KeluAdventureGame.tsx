import { useEffect, useRef, useState } from 'react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteNameTag } from '../../lib/multiplayerCanvas';

interface Banana {
  x: number;
  y: number;
  baseY: number;
  phase: number;
  collected: boolean;
  golden: boolean;
}

interface Obstacle {
  x: number;
  y: number;
  r: number;
  rx: number;
  ry: number;
  type: 'durian' | 'boulder' | 'totem' | 'thorns' | 'bird';
  phase: number;
  speedBonus: number;
  smashed: boolean;
}

interface SceneryProp {
  x: number;
  kind: 'fern' | 'flower' | 'pebble' | 'bush';
  scale: number;
  color: string;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

const MAX_PARTICLES = 110;
const MAX_HEARTS = 5;

export function KeluAdventureGame({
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

  const inputRef = useRef({
    jumpQueued: 0,
    jumpHeld: false,
    dashQueued: false,
  });

  const [hud, setHud] = useState({
    bananas: 0,
    combo: 0,
    kuhhPreview: 0,
    hearts: MAX_HEARTS,
    dashCharge: 100,
    distanceMeters: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Flat, continuous sunlit jungle meadow
    const WORLD_W = 1040;
    const WORLD_H = 560;
    const GROUND_Y = 448;
    const GRAVITY = 1750;
    const JUMP_VEL = -680;

    const particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 4,
      color: '#F5C84B',
      gravity: 340,
    }));

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 200,
      gravity = 340,
    ) => {
      const q = getQualityConfig(qualityRef.current);
      const scaled = Math.round(count * q.particleScale);
      if (scaled <= 0) return;
      let spawned = 0;
      for (let i = 0; i < MAX_PARTICLES && spawned < scaled; i++) {
        if (!particles[i].active) {
          const angle = Math.random() * Math.PI * 2;
          const mag = speed * (0.3 + Math.random() * 0.85);
          particles[i].active = true;
          particles[i].x = x;
          particles[i].y = y;
          particles[i].vx = Math.cos(angle) * mag;
          particles[i].vy = Math.sin(angle) * mag - 50;
          particles[i].life = 0.45 + Math.random() * 0.3;
          particles[i].maxLife = particles[i].life;
          particles[i].size = 2.5 + Math.random() * 4.5;
          particles[i].color = color;
          particles[i].gravity = gravity;
          spawned++;
        }
      }
    };

    const bananas: Banana[] = [];
    const obstacles: Obstacle[] = [];
    const floatingTexts: FloatingText[] = [];
    const props: SceneryProp[] = [];

    const flowerPalette = ['#F472B6', '#FBBF24', '#60A5FA', '#C084FC', '#FB7185'];
    for (let x = 20; x < WORLD_W + 260; x += 44 + Math.random() * 42) {
      const r = Math.random();
      props.push({
        x,
        kind: r < 0.35 ? 'fern' : r < 0.62 ? 'flower' : r < 0.85 ? 'pebble' : 'bush',
        scale: 0.75 + Math.random() * 0.6,
        color: flowerPalette[Math.floor(Math.random() * flowerPalette.length)],
      });
    }

    // Ambient golden jungle fireflies/sun motes
    const motes = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random() * WORLD_W,
      y: 60 + Math.random() * (GROUND_Y - 100),
      r: 1.5 + Math.random() * 2.4,
      phase: i * 0.9 + Math.random() * Math.PI * 2,
      speed: 14 + Math.random() * 22,
    }));

    // Fluttering tropical butterflies along the jungle trail
    const butterflies = Array.from({ length: 6 }, (_, i) => ({
      x: (i * 190 + 90) % WORLD_W,
      baseY: 165 + (i % 3) * 65,
      phase: i * 1.3,
      speed: 38 + (i % 3) * 16,
      color: i % 3 === 0 ? '#F472B6' : i % 3 === 1 ? '#38BDF8' : '#FACC15',
    }));

    // Kelu (the player character chasing bananas on the flat jungle floor)
    const kelu = {
      x: 200,
      y: GROUND_Y, // feet Y coordinate
      vy: 0,
      grounded: true,
      coyoteTimer: 0.14,
      jumpsLeft: 2,
      dashTimer: 0,
      dashCharge: 100,
      invulnTimer: 0,
      scaleX: 1,
      scaleY: 1,
      runAnim: 0,
      dustTimer: 0,
      cheerTimer: 0,
    };

    const pickupRings: { x: number; y: number; r: number; color: string; life: number }[] = [];
    const jungleBirds = Array.from({ length: 5 }, (_, i) => ({
      x: 160 + i * 210,
      y: 72 + (i % 3) * 34,
      phase: i * 1.4,
      speed: 28 + (i % 2) * 12,
    }));

    let speed = 295;
    let distancePx = 0;
    let bananaCount = 0;
    let combo = 0;
    let comboTimer = 0;
    let maxCombo = 0;
    let dashesUsed = 0;
    let hearts = MAX_HEARTS;
    let hitstop = 0;
    let shake = 0;
    let ended = false;
    let hudTick = 0;
    let worldTime = 0;
    let nextBananaWaveX = 410;
    let nextObstacleX = 860;

    // Spawn an inviting, easy-to-grab ribbon of bananas along the flat trail
    const spawnBananaRibbon = (startX: number) => {
      const pattern = Math.random();
      const count = 4 + Math.floor(Math.random() * 4);
      const spacing = 58;

      for (let i = 0; i < count; i++) {
        const bx = startX + i * spacing;
        let by = GROUND_Y - 46;
        if (pattern < 0.42) {
          // Ground-level effortless ribbon
          by = GROUND_Y - 44 - (i % 2) * 8;
        } else if (pattern < 0.78) {
          // Gentle low wave arc
          const t = i / Math.max(1, count - 1);
          by = GROUND_Y - 46 - Math.sin(t * Math.PI) * 76;
        } else {
          // Easy hop high-arc with golden center banana
          const t = i / Math.max(1, count - 1);
          by = GROUND_Y - 52 - Math.sin(t * Math.PI) * 115;
        }

        bananas.push({
          x: bx,
          y: by,
          baseY: by,
          phase: i * 0.55 + Math.random() * 0.4,
          collected: false,
          golden: i === Math.floor(count / 2) && Math.random() > 0.45,
        });
      }

      nextBananaWaveX = startX + count * spacing + 120 + Math.random() * 110;
    };

    // Spawn Chrome Dino-style varied obstacles: small, tall totems, multi-clusters, and flying jungle birds!
    const spawnObstacle = (x: number) => {
      const distanceMeters = distancePx / 18;
      const roll = Math.random();
      let type: Obstacle['type'] = 'durian';
      if (distanceMeters > 80 && roll < 0.2) {
        type = 'bird';
      } else if (roll < 0.44) {
        type = 'totem';
      } else if (roll < 0.68) {
        type = 'thorns';
      } else if (roll < 0.85) {
        type = 'boulder';
      } else {
        type = 'durian';
      }

      if (type === 'durian') {
        const r = 17 + Math.random() * 5;
        obstacles.push({
          x,
          y: GROUND_Y - r,
          r,
          rx: r,
          ry: r,
          type,
          phase: Math.random() * Math.PI * 2,
          speedBonus: 0,
          smashed: false,
        });
      } else if (type === 'boulder') {
        const r = 21 + Math.random() * 11; // medium to big boulder
        obstacles.push({
          x,
          y: GROUND_Y - r + 2,
          r,
          rx: r + 3,
          ry: r,
          type,
          phase: Math.random() * Math.PI * 2,
          speedBonus: 0,
          smashed: false,
        });
      } else if (type === 'totem') {
        // Tall bamboo/stone totem (like big Chrome Dino tall cactus!)
        const halfH = 30 + Math.random() * 14;
        obstacles.push({
          x,
          y: GROUND_Y - halfH,
          r: halfH,
          rx: 15,
          ry: halfH,
          type,
          phase: Math.random() * Math.PI * 2,
          speedBonus: 0,
          smashed: false,
        });
      } else if (type === 'thorns') {
        // Wide triple-spike thorn cluster (like Chrome Dino 3-cactus group!)
        const count = Math.random() < 0.5 ? 2 : 3;
        const halfW = count === 3 ? 34 : 23;
        const halfH = 22 + Math.random() * 8;
        obstacles.push({
          x,
          y: GROUND_Y - halfH,
          r: halfH,
          rx: halfW,
          ry: halfH,
          type,
          phase: count, // store spike cluster count cleanly
          speedBonus: 0,
          smashed: false,
        });
      } else {
        // Flying hornbill / jungle bird at low or high altitude (like Chrome Dino pterodactyl!)
        const highFly = Math.random() < 0.45;
        const alt = highFly ? 78 : 34;
        obstacles.push({
          x,
          y: GROUND_Y - alt,
          r: 18,
          rx: 20,
          ry: 13,
          type: 'bird',
          phase: Math.random() * Math.PI * 2,
          speedBonus: 55 + Math.random() * 45,
          smashed: false,
        });
      }

      // Place a guiding arc of bananas above ground obstacles (or beneath high birds!)
      if (type === 'bird' && obstacles[obstacles.length - 1].y < GROUND_Y - 60) {
        for (let i = -1; i <= 1; i++) {
          bananas.push({
            x: x + i * 52,
            y: GROUND_Y - 26,
            baseY: GROUND_Y - 26,
            phase: i * 0.5,
            collected: false,
            golden: i === 0,
          });
        }
      } else {
        const arcPeak = type === 'totem' ? 142 : 118;
        for (let i = -1; i <= 1; i++) {
          const bx = x + i * 54;
          const by = GROUND_Y - (i === 0 ? arcPeak : arcPeak - 28);
          bananas.push({
            x: bx,
            y: by,
            baseY: by,
            phase: i * 0.6,
            collected: false,
            golden: i === 0,
          });
        }
      }

      // Wild Chrome Dino-style randomized gap pacing (tight bursts, normal hops, or wide breathers)
      const minSafeGap = Math.max(255, speed * 0.72);
      const paceRoll = Math.random();
      let extraGap = 140 + Math.random() * 260;
      if (paceRoll < 0.25) {
        extraGap = 25 + Math.random() * 85; // fast double-obstacle rhythm!
      } else if (paceRoll > 0.82) {
        extraGap = 360 + Math.random() * 280; // dramatic breather gap
      }
      nextObstacleX = x + minSafeGap + extraGap;
    };

    // Initial welcoming trail of bananas so Kelu starts chasing immediately
    for (let i = 0; i < 6; i++) {
      const by = GROUND_Y - 44;
      bananas.push({
        x: 340 + i * 58,
        y: by,
        baseY: by,
        phase: i * 0.5,
        collected: false,
        golden: i === 5,
      });
    }
    nextBananaWaveX = 760;
    while (nextBananaWaveX < WORLD_W + 400) {
      spawnBananaRibbon(nextBananaWaveX);
    }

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

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) {
          inputRef.current.jumpQueued = 0.16;
        }
        inputRef.current.jumpHeld = true;
      } else if (
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
        if (!e.repeat) {
          inputRef.current.dashQueued = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        inputRef.current.jumpHeld = false;
      }
    };

    const onBlur = () => {
      inputRef.current.jumpHeld = false;
      inputRef.current.jumpQueued = 0;
      inputRef.current.dashQueued = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const finishRun = () => {
      if (ended) return;
      ended = true;
      const distanceMeters = Math.floor(distancePx / 18);
      const kuhhPoints = MARKING_SCHEMES['kelu-adventure'].computeKuhhPoints({
        bananas: bananaCount,
        maxCombo,
        distanceMeters,
        dashes: dashesUsed,
      });
      onGameOverRef.current({
        gameId: 'kelu-adventure',
        rawScore: bananaCount * 100 + distanceMeters,
        kuhhPoints,
        summaryMetric: `${bananaCount} Bananas · ${distanceMeters}m · ${maxCombo}x Combo`,
        breakdown: [
          { label: 'Bananas Chased', value: `${bananaCount}` },
          { label: 'Max Combo', value: `${maxCombo}x` },
          { label: 'Trail Distance', value: `${distanceMeters} m` },
          { label: 'Golden Dashes', value: `${dashesUsed}` },
        ],
        metrics: {
          bananas: bananaCount,
          maxCombo,
          distanceMeters,
          dashes: dashesUsed,
        },
      });
    };

    // Helper: draw realistic banana with highlight, stem, and glow
    const drawRealisticBanana = (
      x: number,
      y: number,
      phaseVal: number,
      golden: boolean,
      enableGlow: boolean,
    ) => {
      ctx.save();
      ctx.translate(x, y);

      if (enableGlow) {
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, golden ? 28 : 20);
        glow.addColorStop(0, golden ? 'rgba(254, 240, 138, 0.55)' : 'rgba(250, 204, 21, 0.3)');
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, golden ? 28 : 20, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.rotate(-0.28 + Math.sin(worldTime * 3.2 + phaseVal) * 0.14);
      const scaleB = golden ? 1.18 : 1.0;
      ctx.scale(scaleB, scaleB);

      // Curved banana body gradient
      const bodyGrad = ctx.createLinearGradient(-14, -12, 14, 14);
      if (golden) {
        bodyGrad.addColorStop(0, '#FEF9C3');
        bodyGrad.addColorStop(0.45, '#FDE047');
        bodyGrad.addColorStop(1, '#D97706');
      } else {
        bodyGrad.addColorStop(0, '#FEF08A');
        bodyGrad.addColorStop(0.5, '#FACC15');
        bodyGrad.addColorStop(1, '#CA8A04');
      }

      ctx.beginPath();
      ctx.moveTo(-13, -8);
      ctx.bezierCurveTo(-11, 9, 4, 15, 16, 4);
      ctx.bezierCurveTo(10, 6, -3, 2, -9, -11);
      ctx.closePath();
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = golden ? '#92400E' : '#854D0E';
      ctx.stroke();

      // Specular banana ridge highlight
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.quadraticCurveTo(-2, 4, 11, 5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Woody green-brown stem and dark blossom tip
      ctx.fillStyle = '#5C3A16';
      ctx.beginPath();
      ctx.roundRect(-14, -13, 5, 5, 1.5);
      ctx.fill();
      ctx.fillStyle = '#422006';
      ctx.beginPath();
      ctx.arc(16, 4, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    // Helper: draw realistic articulated runner "Kelu"
    const drawKeluCharacter = (enableTrails: boolean) => {
      const blinkHide = kelu.invulnTimer > 0 && Math.floor(worldTime * 16) % 2 === 0;
      if (blinkHide) return;

      const heightAboveGround = Math.max(0, GROUND_Y - kelu.y);
      const shadowScale = Math.max(0.35, 1 - heightAboveGround / 260);

      // Soft ground contact shadow
      ctx.save();
      ctx.fillStyle = `rgba(6, 20, 14, ${0.42 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(kelu.x, GROUND_Y + 4, 24 * shadowScale, 6.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(kelu.x, kelu.y);
      ctx.scale(kelu.scaleX, kelu.scaleY);

      // Golden speed aura & afterimages during Dash
      if (kelu.dashTimer > 0 && enableTrails) {
        const trailGrad = ctx.createLinearGradient(-90, -32, 18, -32);
        trailGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
        trailGrad.addColorStop(1, 'rgba(253, 224, 71, 0.55)');
        ctx.fillStyle = trailGrad;
        ctx.beginPath();
        ctx.ellipse(-34, -34, 52, 26, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let g = 1; g <= 2; g++) {
          ctx.fillStyle = `rgba(250, 204, 21, ${0.22 / g})`;
          ctx.beginPath();
          ctx.ellipse(-g * 22, -34, 15, 24, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const cycle = kelu.runAnim;
      const bodyBob = kelu.grounded ? Math.abs(Math.sin(cycle)) * 4.5 : 0;
      const airPitch = !kelu.grounded ? Math.max(-0.22, Math.min(0.22, kelu.vy / 2600)) : 0;
      const lean = (kelu.dashTimer > 0 ? 0.28 : 0.12) + airPitch;

      const drawLeg = (phaseOffset: number, isBack: boolean) => {
        let thighAng: number;
        let shinAng: number;
        if (kelu.grounded) {
          const swing = Math.sin(cycle + phaseOffset);
          const kneeBend = Math.max(0, -Math.cos(cycle + phaseOffset)) * 0.65;
          thighAng = swing * 0.75;
          shinAng = thighAng - kneeBend;
        } else if (kelu.vy < 0) {
          // Heroic tucked knee jump pose
          thighAng = isBack ? -0.45 : 0.72;
          shinAng = isBack ? -1.05 : -0.35;
        } else {
          // Active landing kick pose
          thighAng = isBack ? -0.32 : 0.44;
          shinAng = isBack ? -0.52 : 0.12;
        }
        const hipX = isBack ? -2 : 2;
        const hipY = -24 - bodyBob;
        const thighLen = 14;
        const shinLen = 13;
        const kneeX = hipX + Math.sin(thighAng) * thighLen;
        const kneeY = hipY + Math.cos(thighAng) * thighLen;
        const footX = kneeX + Math.sin(shinAng) * shinLen;
        const footY = kneeY + Math.cos(shinAng) * shinLen;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = isBack ? '#1E293B' : '#334155';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, footY);
        ctx.stroke();

        // Hiking boot
        ctx.fillStyle = isBack ? '#5C3A1E' : '#78350F';
        ctx.beginPath();
        ctx.ellipse(footX + 3, footY + 1, 6.5, 3.6, 0.1, 0, Math.PI * 2);
        ctx.fill();
      };

      const drawArm = (phaseOffset: number, isBack: boolean) => {
        const shX = isBack ? -2 : 4;
        const shY = -43 - bodyBob;
        let ang: number;
        let forearmOffset = 0.75;
        if (!kelu.grounded && kelu.vy < 0 && !isBack) {
          // Reach arm skyward for bananas while jumping!
          ang = 2.35;
          forearmOffset = 0.35;
        } else if (!kelu.grounded) {
          ang = isBack ? -0.95 : 0.85;
          forearmOffset = 0.5;
        } else {
          ang = Math.sin(cycle + phaseOffset) * 0.78;
        }
        const elbowX = shX + Math.sin(ang) * 11;
        const elbowY = shY + Math.cos(ang) * 11;
        const handX = elbowX + Math.sin(ang + forearmOffset) * 10;
        const handY = elbowY + Math.cos(ang + forearmOffset) * 10;

        ctx.lineCap = 'round';
        ctx.strokeStyle = isBack ? '#14532D' : '#166534';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.lineTo(elbowX, elbowY);
        ctx.stroke();

        ctx.strokeStyle = isBack ? '#D9A077' : '#F3C69F';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(elbowX, elbowY);
        ctx.lineTo(handX, handY);
        ctx.stroke();
      };

      // Flowing adventurer scarf & bandana tails trailing in wind
      const windSpeed = kelu.dashTimer > 0 ? 18 : 11;
      const wave1 = Math.sin(worldTime * windSpeed) * 4.5;
      const wave2 = Math.cos(worldTime * windSpeed) * 5.5;
      ctx.beginPath();
      ctx.moveTo(-4, -46 - bodyBob);
      ctx.quadraticCurveTo(-22, -48 - bodyBob + wave1, -38 - (kelu.dashTimer > 0 ? 10 : 0), -40 - bodyBob + wave2);
      ctx.quadraticCurveTo(-22, -39 - bodyBob + wave1, -3, -41 - bodyBob);
      ctx.closePath();
      const scarfGrad = ctx.createLinearGradient(-42, -46, 0, -40);
      scarfGrad.addColorStop(0, '#F59E0B');
      scarfGrad.addColorStop(1, '#FDE047');
      ctx.fillStyle = scarfGrad;
      ctx.fill();

      // Back limbs
      drawLeg(Math.PI, true);
      drawArm(0, true);

      // Torso & leather adventurer vest (tilted slightly forward)
      ctx.save();
      ctx.translate(0, -26 - bodyBob);
      ctx.rotate(lean);

      // Leather backpack
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.roundRect(-16, -20, 10, 18, 4);
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.roundRect(-15, -19, 8, 6, 2);
      ctx.fill();

      // Tunic torso with shaded gradient
      const torsoGrad = ctx.createLinearGradient(-9, -22, 10, 4);
      torsoGrad.addColorStop(0, '#22C55E');
      torsoGrad.addColorStop(1, '#15803D');
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.roundRect(-9, -22, 18, 24, 7);
      ctx.fill();

      // Brown leather vest & brass belt
      ctx.fillStyle = '#6B3E1D';
      ctx.beginPath();
      ctx.roundRect(-8, -21, 15, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#451A03';
      ctx.fillRect(-9, -4, 18, 4);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(1, -4.5, 5, 5);

      // Head & expressive smiling face
      const headGrad = ctx.createRadialGradient(2, -33, 2, 1, -31, 11);
      headGrad.addColorStop(0, '#FDE0C6');
      headGrad.addColorStop(1, '#DFAA80');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.arc(1, -31, 10.5, 0, Math.PI * 2);
      ctx.fill();

      // Hair & sporty jungle bandana
      ctx.fillStyle = '#29170D';
      ctx.beginPath();
      ctx.arc(0, -34, 10.5, Math.PI * 0.92, Math.PI * 2.02);
      ctx.fill();
      // Bandana ribbon + fluttering tails
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(-9.5, -37.5, 20.5, 3.8, 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -35.5);
      ctx.quadraticCurveTo(-16, -37 + wave1 * 0.6, -22, -33 + wave2 * 0.7);
      ctx.stroke();

      // Rosy cheek + Blinking Eye + Expressive Smile / Cheer
      ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
      ctx.beginPath();
      ctx.ellipse(4.5, -28.5, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const keluBlink = (worldTime % 3.5) > 3.34;
      if (keluBlink) {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(4.5, -31.5);
        ctx.lineTo(8.5, -31.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(6.5, -31.5, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(7.1, -32.2, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      if (kelu.invulnTimer > 0.7) {
        ctx.fillStyle = '#7C2D12';
        ctx.beginPath();
        ctx.arc(6.5, -26.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (kelu.cheerTimer > 0 || kelu.dashTimer > 0) {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(6.2, -27.5, 3.4, 0, Math.PI);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#7C2D12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(6.2, -27.5, 3.2, 0.1 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }

      ctx.restore();

      // Front limbs
      drawLeg(0, false);
      drawArm(Math.PI, false);

      ctx.restore();

      // Crisp "Kelu" Nameplate right above the player's head!
      const tagY = kelu.y - 78 - bodyBob;
      ctx.save();
      ctx.font = '800 14px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const labelW = 54;
      ctx.fillStyle = 'rgba(11, 17, 28, 0.82)';
      ctx.beginPath();
      ctx.roundRect(kelu.x - labelW / 2, tagY - 14, labelW, 20, 8);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('Kelu', kelu.x, tagY + 0.5);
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
        if (hitstop > 0) {
          hitstop -= dt;
        } else {
          worldTime += dt;
          const activeSpeed = kelu.dashTimer > 0 ? speed * 1.8 : speed;
          const moveDx = activeSpeed * dt;
          distancePx += moveDx;
          // Gentle, approachable speed curve
          speed = Math.min(470, 295 + distancePx * 0.0042);

          if (inputRef.current.jumpQueued > 0) inputRef.current.jumpQueued -= dt;
          if (kelu.coyoteTimer > 0) kelu.coyoteTimer -= dt;
          if (kelu.invulnTimer > 0) kelu.invulnTimer -= dt;
          if (kelu.dashTimer > 0) kelu.dashTimer -= dt;
          if (kelu.cheerTimer > 0) kelu.cheerTimer -= dt;
          if (shake > 0) shake = Math.max(0, shake - dt * 28);
          if (comboTimer > 0) {
            comboTimer -= dt;
            if (comboTimer <= 0) combo = 0;
          }

          kelu.dashCharge = Math.min(100, kelu.dashCharge + dt * 14);

          // Dash trigger
          if (inputRef.current.dashQueued) {
            inputRef.current.dashQueued = false;
            if (kelu.dashCharge >= 45 && kelu.dashTimer <= 0) {
              kelu.dashTimer = 0.42;
              kelu.dashCharge = Math.max(0, kelu.dashCharge - 45);
              kelu.scaleX = 1.28;
              kelu.scaleY = 0.8;
              dashesUsed++;
              shake = 4;
              soundEngine.playDash();
              spawnParticles(kelu.x - 10, kelu.y - 30, '#FDE047', 16, 260, 120);
              floatingTexts.push({
                x: kelu.x + 12,
                y: kelu.y - 84,
                text: 'GOLDEN DASH!',
                life: 0.8,
                color: '#FDE047',
              });
            }
          }

          // Jump trigger (generous double jump)
          if (inputRef.current.jumpQueued > 0) {
            if (kelu.grounded || kelu.coyoteTimer > 0 || kelu.jumpsLeft > 0) {
              kelu.vy = kelu.grounded || kelu.coyoteTimer > 0 ? JUMP_VEL : JUMP_VEL * 0.92;
              if (kelu.grounded || kelu.coyoteTimer > 0) {
                kelu.jumpsLeft = 1;
              } else {
                kelu.jumpsLeft = Math.max(0, kelu.jumpsLeft - 1);
              }
              kelu.grounded = false;
              kelu.coyoteTimer = 0;
              inputRef.current.jumpQueued = 0;
              kelu.scaleX = 0.82;
              kelu.scaleY = 1.22;
              soundEngine.playJump();
              spawnParticles(kelu.x, GROUND_Y, '#D9F99D', 8, 130, 260);
            }
          }

          if (!inputRef.current.jumpHeld && kelu.vy < -260) {
            kelu.vy += GRAVITY * dt * 1.1;
          }

          kelu.vy += GRAVITY * dt;
          kelu.y += kelu.vy * dt;

          // Flat ground collision (never falls into any pit!)
          if (kelu.y >= GROUND_Y) {
            if (!kelu.grounded && kelu.vy > 280) {
              kelu.scaleX = 1.18;
              kelu.scaleY = 0.84;
              spawnParticles(kelu.x, GROUND_Y, '#A3E635', 5, 95, 240);
            }
            kelu.y = GROUND_Y;
            kelu.vy = 0;
            kelu.grounded = true;
            kelu.coyoteTimer = 0.14;
            kelu.jumpsLeft = 2;
          }

          kelu.scaleX += (1 - kelu.scaleX) * Math.min(1, dt * 14);
          kelu.scaleY += (1 - kelu.scaleY) * Math.min(1, dt * 14);
          if (kelu.grounded) {
            kelu.runAnim += dt * (activeSpeed * 0.036);
            kelu.dustTimer -= dt;
            if (kelu.dustTimer <= 0) {
              kelu.dustTimer = 0.16;
              spawnParticles(kelu.x - 10, GROUND_Y - 2, 'rgba(217, 194, 152, 0.7)', 1, 55, 80);
            }
          }

          // Scroll scenery props
          for (const pr of props) {
            pr.x -= moveDx;
            if (pr.x < -80) {
              pr.x = WORLD_W + 40 + Math.random() * 140;
            }
          }

          // Scroll sun motes & fluttering butterflies
          for (const m of motes) {
            m.x -= (moveDx * 0.22 + m.speed * dt);
            if (m.x < -20) {
              m.x = WORLD_W + 20;
              m.y = 60 + Math.random() * (GROUND_Y - 110);
            }
          }
          for (const bf of butterflies) {
            bf.x -= (moveDx * 0.32 + bf.speed * dt);
            if (bf.x < -30) {
              bf.x = WORLD_W + 30 + Math.random() * 80;
              bf.baseY = 140 + Math.random() * (GROUND_Y - 190);
            }
          }
          for (const bird of jungleBirds) {
            bird.x -= (moveDx * 0.08 + bird.speed * dt);
            if (bird.x < -40) {
              bird.x = WORLD_W + 40 + Math.random() * 100;
              bird.y = 54 + Math.random() * 110;
            }
          }
          for (let i = pickupRings.length - 1; i >= 0; i--) {
            pickupRings[i].r += 110 * dt;
            pickupRings[i].life -= dt;
            if (pickupRings[i].life <= 0) pickupRings.splice(i, 1);
          }

          // Spawn upcoming bananas & easy obstacles
          nextBananaWaveX -= moveDx;
          while (nextBananaWaveX < WORLD_W + 320) {
            spawnBananaRibbon(nextBananaWaveX);
          }

          nextObstacleX -= moveDx;
          if (nextObstacleX < WORLD_W + 220) {
            spawnObstacle(nextObstacleX);
          }

          // Collect bananas (very generous hitbox + magnet)
          const pcx = kelu.x;
          const pcy = kelu.y - 32;
          for (let i = bananas.length - 1; i >= 0; i--) {
            const b = bananas[i];
            b.x -= moveDx;
            b.y = b.baseY + Math.sin(worldTime * 4.2 + b.phase) * 6;

            const magnetRadius = kelu.dashTimer > 0 ? 220 : 92;
            const dx = pcx - b.x;
            const dy = pcy - b.y;
            const dist = Math.hypot(dx, dy);

            if (!b.collected && dist < magnetRadius) {
              const pull = kelu.dashTimer > 0 ? 640 : 280;
              b.x += (dx / Math.max(1, dist)) * pull * dt;
              b.baseY += (dy / Math.max(1, dist)) * pull * dt;
            }

            if (!b.collected && dist < 44) {
              b.collected = true;
              const gain = b.golden ? 2 : 1;
              bananaCount += gain;
              combo += 1;
              comboTimer = 3.8;
              kelu.cheerTimer = 0.45;
              if (combo > maxCombo) maxCombo = combo;
              kelu.dashCharge = Math.min(100, kelu.dashCharge + (b.golden ? 22 : 11));
              soundEngine.playBananaPickup(combo);
              pickupRings.push({
                x: b.x,
                y: b.y,
                r: 10,
                color: b.golden ? '#FEF08A' : '#FACC15',
                life: 0.3,
              });
              spawnParticles(
                b.x,
                b.y,
                b.golden ? '#FEF08A' : '#FACC15',
                b.golden ? 14 : 8,
                190,
                220,
              );
              floatingTexts.push({
                x: b.x,
                y: b.y - 18,
                text: b.golden ? 'GOLDEN +2' : '+1 BANANA',
                life: 0.72,
                color: b.golden ? '#FEF08A' : '#F8FAFC',
              });
            }

            if (b.collected || b.x < -80) {
              bananas.splice(i, 1);
            }
          }

          // Varied Chrome Dino-style obstacles
          for (let i = obstacles.length - 1; i >= 0; i--) {
            const o = obstacles[i];
            o.x -= moveDx + o.speedBonus * dt;

            // Forgiving box collision against Kelu's torso/legs
            const keluTop = kelu.y - 52;
            const keluBottom = kelu.y - 4;
            const hitX = Math.abs(pcx - o.x) < o.rx + 10;
            const hitY = keluBottom > o.y - o.ry + 4 && keluTop < o.y + o.ry - 4;
            if (!o.smashed && hitX && hitY) {
              if (kelu.dashTimer > 0) {
                o.smashed = true;
                bananaCount += 2;
                shake = 6;
                hitstop = 0.03;
                soundEngine.playBananaPickup(combo + 2);
                spawnParticles(o.x, o.y, '#F59E0B', 16, 260, 320);
                floatingTexts.push({
                  x: o.x,
                  y: o.y - 24,
                  text: 'SMASH +2!',
                  life: 0.75,
                  color: '#FDE047',
                });
              } else if (kelu.invulnTimer <= 0) {
                hearts -= 1;
                combo = 0;
                kelu.invulnTimer = 1.65;
                kelu.vy = -380;
                hitstop = 0.045;
                shake = 9;
                soundEngine.playHit();
                spawnParticles(pcx, pcy, '#EF4444', 14, 220, 320);
                floatingTexts.push({
                  x: pcx,
                  y: kelu.y - 76,
                  text: 'WHOA!',
                  life: 0.75,
                  color: '#FCA5A5',
                });
                if (hearts <= 0) {
                  finishRun();
                }
              }
            }

            if (o.smashed || o.x < -100) {
              obstacles.splice(i, 1);
            }
          }

          // Particles & floating texts
          for (let i = 0; i < MAX_PARTICLES; i++) {
            const p = particles[i];
            if (!p.active) continue;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.gravity * dt;
            p.life -= dt;
            if (p.life <= 0) p.active = false;
          }

          for (let i = floatingTexts.length - 1; i >= 0; i--) {
            floatingTexts[i].y -= 46 * dt;
            floatingTexts[i].life -= dt;
            if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
          }

          hudTick += dt;
          if (hudTick >= 0.1) {
            hudTick = 0;
            const distanceMeters = Math.floor(distancePx / 18);
            const kuhhPreview = MARKING_SCHEMES['kelu-adventure'].computeKuhhPoints({
              bananas: bananaCount,
              maxCombo,
              distanceMeters,
              dashes: dashesUsed,
            });
            setHud({
              bananas: bananaCount,
              combo,
              kuhhPreview,
              hearts,
              dashCharge: Math.round(kelu.dashCharge),
              distanceMeters,
            });
            multiplayerRef.current?.sendState({
              x: kelu.x / WORLD_W,
              y: kelu.y / WORLD_H,
              score: bananaCount,
              kuhh: kuhhPreview,
              alive: hearts > 0,
              action: kelu.dashTimer > 0 ? 'dash' : !kelu.grounded ? 'jump' : 'run',
            });
          }
        }
      }

      // === RENDER HIGH-REALISM FLAT JUNGLE WORLD ===
      const q = getQualityConfig(qualityRef.current);
      const cw = canvas.width;
      const ch = canvas.height;

      // Golden-hour sunlit rainforest sky
      const sky = ctx.createLinearGradient(0, 0, 0, ch);
      sky.addColorStop(0, '#0F3D3E');
      sky.addColorStop(0.42, '#2B6E5B');
      sky.addColorStop(0.75, '#729B63');
      sky.addColorStop(1, '#1E3A2B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, cw, ch);

      const scale = Math.min(cw / WORLD_W, ch / WORLD_H);
      const offsetX = (cw - WORLD_W * scale) / 2;
      const offsetY = (ch - WORLD_H * scale) / 2;

      ctx.save();
      const shakeX = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      const shakeY = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
      ctx.scale(scale, scale);

      // Clip to logical world frame
      ctx.beginPath();
      ctx.rect(0, 0, WORLD_W, WORLD_H);
      ctx.clip();

      // Glowing golden sun behind the canopy
      const sunGrad = ctx.createRadialGradient(820, 92, 12, 820, 92, 220);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
      sunGrad.addColorStop(0.28, 'rgba(253, 224, 71, 0.42)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(820, 92, 220, 0, Math.PI * 2);
      ctx.fill();

      // Volumetric sunbeams piercing down through trees
      if (q.enableGlow) {
        ctx.save();
        for (let r = 0; r < 4; r++) {
          const rx = 210 + r * 220 - ((distancePx * 0.04) % 220);
          const beam = ctx.createLinearGradient(rx, 0, rx - 140, GROUND_Y);
          beam.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
          beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(rx, 0);
          ctx.lineTo(rx + 68, 0);
          ctx.lineTo(rx - 95, GROUND_Y);
          ctx.lineTo(rx - 185, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Distant misty mountain hills (Parallax layer 1) + soaring jungle birds
      const hillShift = (distancePx * 0.08) % 520;
      ctx.fillStyle = '#1E5146';
      ctx.beginPath();
      ctx.moveTo(-520, GROUND_Y);
      for (let x = -520; x < WORLD_W + 520; x += 260) {
        const hx = x - hillShift;
        ctx.quadraticCurveTo(hx + 130, 210 + ((x / 260) % 2) * 35, hx + 260, GROUND_Y);
      }
      ctx.lineTo(WORLD_W + 520, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      if (q.enableExtraParallax) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        for (const bird of jungleBirds) {
          const flap = Math.sin(worldTime * 7 + bird.phase) * 4.5;
          ctx.beginPath();
          ctx.moveTo(bird.x - 9, bird.y + flap);
          ctx.quadraticCurveTo(bird.x - 4, bird.y - 3, bird.x, bird.y);
          ctx.quadraticCurveTo(bird.x + 4, bird.y - 3, bird.x + 9, bird.y + flap);
          ctx.stroke();
        }
      }

      // Midground sunlit rainforest trees with organic curved trunks & lush canopies
      const treeStep = 230;
      const treeShift = (distancePx * 0.24) % treeStep;
      for (let x = -treeStep; x < WORLD_W + treeStep; x += treeStep) {
        const tx = x - treeShift;
        // Organic curved bark trunk
        const trunkGrad = ctx.createLinearGradient(tx - 16, 0, tx + 22, 0);
        trunkGrad.addColorStop(0, '#18342A');
        trunkGrad.addColorStop(0.55, '#294D3B');
        trunkGrad.addColorStop(1, '#122820');
        ctx.fillStyle = trunkGrad;
        ctx.beginPath();
        ctx.moveTo(tx - 18, GROUND_Y);
        ctx.quadraticCurveTo(tx - 8, 250, tx - 14, 0);
        ctx.lineTo(tx + 18, 0);
        ctx.quadraticCurveTo(tx + 10, 250, tx + 24, GROUND_Y);
        ctx.closePath();
        ctx.fill();

        // Lush canopy leaves overhead
        ctx.fillStyle = '#194633';
        ctx.beginPath();
        ctx.arc(tx - 38, 42, 68, 0, Math.PI * 2);
        ctx.arc(tx + 30, 32, 76, 0, Math.PI * 2);
        ctx.fill();

        // Hanging jungle vine
        if (q.enableExtraParallax) {
          const sway = Math.sin(worldTime * 1.8 + x * 0.01) * 10;
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.28)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(tx + 46, 0);
          ctx.quadraticCurveTo(tx + 56 + sway, 125, tx + 42 + sway * 1.4, 235);
          ctx.stroke();
        }
      }

      // Soft horizon forest mist
      const mist = ctx.createLinearGradient(0, GROUND_Y - 120, 0, GROUND_Y + 10);
      mist.addColorStop(0, 'rgba(187, 247, 208, 0)');
      mist.addColorStop(1, 'rgba(167, 243, 208, 0.16)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, GROUND_Y - 120, WORLD_W, 130);

      // Ambient floating golden sun motes & tropical butterflies
      if (q.enableExtraParallax) {
        for (const m of motes) {
          const alpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(worldTime * 2.5 + m.phase));
          ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y + Math.sin(worldTime * 1.8 + m.phase) * 6, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const bf of butterflies) {
          const by = bf.baseY + Math.sin(worldTime * 4 + bf.phase) * 18;
          const flap = Math.max(0.25, Math.abs(Math.sin(worldTime * 14 + bf.phase)));
          ctx.save();
          ctx.translate(bf.x, by);
          ctx.fillStyle = bf.color;
          ctx.beginPath();
          ctx.ellipse(-4, 0, 5 * flap, 3.6, -0.3, 0, Math.PI * 2);
          ctx.ellipse(4, 0, 5 * flap, 3.6, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Golden Peel Dash wind streaks
      if (kelu.dashTimer > 0 && q.enableTrails) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
        ctx.lineWidth = 2.2;
        for (let s = 0; s < 6; s++) {
          const sx = ((s * 210 - worldTime * 900) % WORLD_W + WORLD_W) % WORLD_W;
          const sy = 150 + s * 46;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 54, sy);
          ctx.stroke();
        }
      }

      // === FLAT CONTINUOUS MEADOW GROUND ===
      // Lush emerald grass top edge
      const grassGrad = ctx.createLinearGradient(0, GROUND_Y - 10, 0, GROUND_Y + 26);
      grassGrad.addColorStop(0, '#4ADE80');
      grassGrad.addColorStop(0.45, '#22C55E');
      grassGrad.addColorStop(1, '#15803D');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, GROUND_Y - 6, WORLD_W, 24);

      // Warm realistic earthen jungle trail below
      const soilGrad = ctx.createLinearGradient(0, GROUND_Y + 14, 0, WORLD_H);
      soilGrad.addColorStop(0, '#6B4423');
      soilGrad.addColorStop(0.35, '#4A2E16');
      soilGrad.addColorStop(1, '#24160A');
      ctx.fillStyle = soilGrad;
      ctx.fillRect(0, GROUND_Y + 14, WORLD_W, WORLD_H - (GROUND_Y + 14));

      // Scrolling sunlight trail sheen + grass blades + wildflowers + ferns
      const bladeStep = 34;
      const bladeShift = distancePx % bladeStep;
      ctx.strokeStyle = '#86EFAC';
      ctx.lineWidth = 1.6;
      for (let x = -bladeStep; x < WORLD_W + bladeStep; x += bladeStep) {
        const bx = x - bladeShift;
        ctx.beginPath();
        ctx.moveTo(bx, GROUND_Y - 4);
        ctx.quadraticCurveTo(bx - 3, GROUND_Y - 12, bx - 6, GROUND_Y - 15);
        ctx.moveTo(bx + 8, GROUND_Y - 4);
        ctx.quadraticCurveTo(bx + 10, GROUND_Y - 11, bx + 13, GROUND_Y - 13);
        ctx.stroke();
      }

      for (const pr of props) {
        ctx.save();
        ctx.translate(pr.x, GROUND_Y);
        ctx.scale(pr.scale, pr.scale);
        if (pr.kind === 'bush') {
          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.arc(0, -8, 16, Math.PI, 0);
          ctx.arc(-13, -4, 11, Math.PI, 0);
          ctx.arc(13, -4, 11, Math.PI, 0);
          ctx.fill();
        } else if (pr.kind === 'fern') {
          ctx.strokeStyle = '#4ADE80';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.quadraticCurveTo(-10, -18, -20, -14);
          ctx.moveTo(0, -2);
          ctx.quadraticCurveTo(10, -20, 21, -15);
          ctx.stroke();
        } else if (pr.kind === 'flower') {
          ctx.strokeStyle = '#22C55E';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.lineTo(0, -14);
          ctx.stroke();
          ctx.fillStyle = pr.color;
          ctx.beginPath();
          ctx.arc(0, -15, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(0, -15, 1.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(203, 178, 138, 0.35)';
          ctx.beginPath();
          ctx.ellipse(0, 32, 10, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Bananas
      for (const b of bananas) {
        drawRealisticBanana(b.x, b.y, b.phase, b.golden, q.enableGlow);
      }

      // Varied Obstacles (durians, big boulders, tall totems, triple thorns, & flying birds)
      for (const o of obstacles) {
        ctx.save();
        ctx.translate(o.x, o.y);

        // Ground contact shadow
        if (o.type !== 'bird') {
          ctx.fillStyle = 'rgba(8, 22, 14, 0.45)';
          ctx.beginPath();
          ctx.ellipse(0, o.ry + 2, o.rx * 1.1, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (o.type === 'durian') {
          ctx.rotate(-worldTime * 3.2 + o.phase);
          const spikeGrad = ctx.createRadialGradient(-4, -5, 3, 0, 0, o.r + 5);
          spikeGrad.addColorStop(0, '#F59E0B');
          spikeGrad.addColorStop(0.65, '#B45309');
          spikeGrad.addColorStop(1, '#7C2D12');
          ctx.fillStyle = spikeGrad;
          ctx.beginPath();
          const spikes = 12;
          for (let s = 0; s < spikes; s++) {
            const ang = (s / spikes) * Math.PI * 2;
            const ang2 = ang + Math.PI / spikes;
            ctx.lineTo(Math.cos(ang) * (o.r + 5), Math.sin(ang) * (o.r + 5));
            ctx.lineTo(Math.cos(ang2) * (o.r - 3), Math.sin(ang2) * (o.r - 3));
          }
          ctx.closePath();
          ctx.fill();
        } else if (o.type === 'totem') {
          // Tall carved jungle stone/bamboo totem!
          const tGrad = ctx.createLinearGradient(-o.rx, 0, o.rx, 0);
          tGrad.addColorStop(0, '#475569');
          tGrad.addColorStop(0.5, '#64748B');
          tGrad.addColorStop(1, '#1E293B');
          ctx.fillStyle = tGrad;
          ctx.beginPath();
          ctx.roundRect(-o.rx, -o.ry, o.rx * 2, o.ry * 2, 7);
          ctx.fill();
          // Glowing warning carved eyes on totem
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(-5, -o.ry + 16, 2.8, 0, Math.PI * 2);
          ctx.arc(5, -o.ry + 16, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4ADE80';
          ctx.beginPath();
          ctx.ellipse(0, -o.ry + 3, o.rx * 0.8, 5, 0, Math.PI, 0);
          ctx.fill();
        } else if (o.type === 'thorns') {
          // Multi-cluster spiky jungle brambles (2 or 3 spikes like Chrome Dino!)
          const count = Math.round(o.phase) || 2;
          const stepX = (o.rx * 2) / count;
          for (let c = 0; c < count; c++) {
            const cx = -o.rx + stepX * (c + 0.5);
            const hScale = c === 1 ? 1 : 0.82;
            ctx.fillStyle = '#14532D';
            ctx.strokeStyle = '#84CC16';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cx - 10, o.ry);
            ctx.lineTo(cx, -o.ry * hScale);
            ctx.lineTo(cx + 10, o.ry);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else if (o.type === 'bird') {
          // Swooping jungle hornbill!
          const wingY = Math.sin(worldTime * 16 + o.phase) * 14;
          ctx.fillStyle = '#1E1B4B';
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.quadraticCurveTo(4, -18 + wingY, 18, wingY - 4);
          ctx.quadraticCurveTo(6, 4, -4, 4);
          ctx.closePath();
          ctx.fill();
          // Bird body & big orange hornbill beak
          ctx.fillStyle = '#312E81';
          ctx.beginPath();
          ctx.ellipse(0, 2, 16, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.moveTo(-14, -1);
          ctx.lineTo(-27, 4);
          ctx.lineTo(-14, 7);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(-10, 0, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Moss-topped rainforest boulder (medium or large)
          const rockGrad = ctx.createRadialGradient(-6, -8, 3, 0, 0, o.r + 4);
          rockGrad.addColorStop(0, '#94A3B8');
          rockGrad.addColorStop(0.55, '#475569');
          rockGrad.addColorStop(1, '#1E293B');
          ctx.fillStyle = rockGrad;
          ctx.beginPath();
          ctx.ellipse(0, 2, o.r + 3, o.r - 2, 0, Math.PI, 0);
          ctx.lineTo(o.r + 3, o.r - 2);
          ctx.lineTo(-o.r - 3, o.r - 2);
          ctx.closePath();
          ctx.fill();

          // Moss cap
          ctx.fillStyle = '#4ADE80';
          ctx.beginPath();
          ctx.ellipse(-2, -o.r + 8, o.r * 0.72, 5.5, -0.1, Math.PI, 0);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw Player 2 Ghost / Partner Runner when in 2P Multiplayer
      const mp = multiplayerRef.current;
      if (mp?.active && mp.remoteConnected) {
        const p2X = kelu.x - 44;
        const p2Y = Math.max(80, Math.min(GROUND_Y, (mp.remoteState.y || GROUND_Y / WORLD_H) * WORLD_H));
        const p2Dashing = mp.remoteState.action === 'dash';
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(p2X, GROUND_Y + 6, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (p2Dashing) {
          ctx.strokeStyle = mp.remoteColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p2X - 42, p2Y - 22);
          ctx.lineTo(p2X - 10, p2Y - 22);
          ctx.stroke();
        }

        // Stylized P2 Jungle Runner body
        ctx.fillStyle = mp.remoteColor;
        ctx.beginPath();
        ctx.roundRect(p2X - 13, p2Y - 40, 26, 26, 9);
        ctx.fill();
        ctx.fillStyle = '#0B1220';
        ctx.beginPath();
        ctx.arc(p2X + 5, p2Y - 31, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // P2 Headband
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(p2X - 13, p2Y - 38, 26, 4);
        // Legs
        const legSwing = Math.sin(worldTime * 18) * 7;
        ctx.strokeStyle = mp.remoteColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p2X - 4, p2Y - 14);
        ctx.lineTo(p2X - 4 + legSwing, p2Y);
        ctx.moveTo(p2X + 4, p2Y - 14);
        ctx.lineTo(p2X + 4 - legSwing, p2Y);
        ctx.stroke();
        ctx.restore();
        drawRemoteNameTag(ctx, p2X, p2Y - 56, mp.remoteName, mp.remoteColor, mp.remoteState.kuhh);
      }

      // Draw Kelu chasing bananas!
      drawKeluCharacter(q.enableTrails);

      // Banana pickup burst rings
      for (const pr of pickupRings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pr.life / 0.3) * 0.7;
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft round particles
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating Pop Text
      for (const ft of floatingTexts) {
        ctx.globalAlpha = Math.min(1, ft.life * 1.9);
        ctx.font = '800 15px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(11, 17, 28, 0.85)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    rafId = requestAnimationFrame(step);
    if (finishRunRef) finishRunRef.current = finishRun;

    return () => {
      if (finishRunRef) finishRunRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [runKey]);

  const triggerJumpStart = (e?: React.PointerEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    inputRef.current.jumpQueued = 0.16;
    inputRef.current.jumpHeld = true;
  };
  const triggerJumpEnd = (e?: React.PointerEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    inputRef.current.jumpHeld = false;
  };
  const triggerDash = (e?: React.PointerEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    inputRef.current.dashQueued = true;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'PLAYING') return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.65) {
      inputRef.current.jumpQueued = 0.16;
      inputRef.current.jumpHeld = true;
    } else {
      inputRef.current.dashQueued = true;
    }
  };

  const handleCanvasPointerUp = () => {
    inputRef.current.jumpHeld = false;
  };

  return (
    <div className="relative w-full h-full touch-game-surface">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="w-full h-full block touch-none"
      />

      {phase === 'PLAYING' && (
        <>
          <div className="pointer-events-none fixed top-3 left-3 right-[156px] sm:right-52 z-20 flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-1 bg-[#0B111C]/88 border border-[#F8FAFC]/14 rounded-xl px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs backdrop-blur-md w-fit max-w-[calc(100vw-168px)] sm:max-w-none">
            <div className="font-bold text-[#FEF08A]">Kelu</div>
            <span className="text-[#F8FAFC]/25">·</span>
            <div>
              <span className="text-[#94A3B8]">Bananas </span>
              <span className="font-mono font-bold text-[#FACC15] tabular-nums">{hud.bananas}</span>
            </div>
            <span className="text-[#F8FAFC]/25">·</span>
            <div>
              <span className="text-[#94A3B8]">Kuhh </span>
              <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
                +{hud.kuhhPreview}
              </span>
            </div>
            <span className="text-[#F8FAFC]/25">·</span>
            <div className="font-mono font-bold text-[#F8FAFC] tabular-nums">
              {hud.distanceMeters}m
            </div>
            {hud.combo > 1 && (
              <>
                <span className="text-[#F8FAFC]/25">·</span>
                <span className="font-mono font-bold text-[#34D399] tabular-nums">
                  {hud.combo}x
                </span>
              </>
            )}
            <span className="text-[#F8FAFC]/25">·</span>
            <div className="font-mono font-bold text-[#FB7185] tabular-nums">
              HP {hud.hearts}/{MAX_HEARTS}
            </div>
          </div>

          <div className="pointer-events-none fixed inset-x-4 bottom-5 pb-[env(safe-area-inset-bottom)] z-20 flex items-end justify-between lg:hidden">
            <button
              type="button"
              onPointerDown={triggerJumpStart}
              onPointerUp={triggerJumpEnd}
              onPointerCancel={triggerJumpEnd}
              onPointerLeave={triggerJumpEnd}
              className="pointer-events-auto w-28 h-16 rounded-2xl bg-[#0B111C]/90 border border-[#F8FAFC]/25 text-sm font-bold text-[#F8FAFC] active:bg-[#FACC15] active:text-[#0B111C] touch-none select-none shadow-lg"
            >
              JUMP
            </button>
            <button
              type="button"
              onPointerDown={triggerDash}
              className={`pointer-events-auto w-28 h-16 rounded-2xl border text-sm font-bold touch-none select-none shadow-lg ${
                hud.dashCharge >= 45
                  ? 'bg-[#FACC15] border-[#FEF08A] text-[#0B111C]'
                  : 'bg-[#0B111C]/80 border-[#F8FAFC]/15 text-[#94A3B8]'
              }`}
            >
              DASH {hud.dashCharge}%
            </button>
          </div>
        </>
      )}
    </div>
  );
}
