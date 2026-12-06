import { useEffect, useRef, useState } from 'react';
import type { GameCanvasProps } from '../../components/GameShell';
import { MARKING_SCHEMES } from '../markingSchemes';
import { getQualityConfig } from '../../lib/quality';
import { soundEngine } from '../../lib/audio';
import { drawRemoteNameTag } from '../../lib/multiplayerCanvas';

interface Checkpoint {
  km: number;
  name: string;
}

const TOTAL_ROUTE_KM = 1420;

const ROUTE_CHECKPOINTS: Checkpoint[] = [
  { km: 0, name: 'Raipur' },
  { km: 180, name: 'Bilaspur' },
  { km: 420, name: 'Katni' },
  { km: 680, name: 'Jhansi' },
  { km: 920, name: 'Agra' },
  { km: 1140, name: 'Delhi NCR' },
  { km: 1280, name: 'Karnal' },
  { km: 1360, name: 'Ambala' },
  { km: TOTAL_ROUTE_KM, name: 'Chandigarh' },
];

interface WorldDestination {
  name: string;
  routeCode: string;
  distanceKm: number;
  stops: [string, string, string];
}

const WORLD_DESTINATIONS: WorldDestination[] = [
  { name: 'Tokyo', routeCode: 'SHUTO-1', distanceKm: 1350, stops: ['Nagoya', 'Yokohama', 'Shinjuku'] },
  { name: 'Paris', routeCode: 'A-1', distanceKm: 1280, stops: ['Lyon', 'Dijon', 'Versailles'] },
  { name: 'Cairo', routeCode: 'DESERT-7', distanceKm: 1440, stops: ['Alexandria', 'Luxor', 'Giza'] },
  { name: 'New York', routeCode: 'I-95', distanceKm: 1520, stops: ['Philadelphia', 'Newark', 'Manhattan'] },
  { name: 'London', routeCode: 'M-25', distanceKm: 1180, stops: ['Oxford', 'Reading', 'Westminster'] },
  { name: 'Istanbul', routeCode: 'E-80', distanceKm: 1320, stops: ['Ankara', 'Bursa', 'Bosphorus'] },
  { name: 'Sydney', routeCode: 'M-1', distanceKm: 1480, stops: ['Canberra', 'Wollongong', 'Harbour'] },
  { name: 'Rio de Janeiro', routeCode: 'BR-101', distanceKm: 1390, stops: ['Sao Paulo', 'Santos', 'Copacabana'] },
  { name: 'Reykjavik', routeCode: 'RING-1', distanceKm: 1240, stops: ['Vik', 'Akureyri', 'Blue Lagoon'] },
  { name: 'Seoul', routeCode: 'K-EXP', distanceKm: 1260, stops: ['Busan', 'Daegu', 'Gangnam'] },
  { name: 'Dubai', routeCode: 'E-11', distanceKm: 1160, stops: ['Abu Dhabi', 'Sharjah', 'Downtown'] },
  { name: 'Zurich', routeCode: 'A-2', distanceKm: 1220, stops: ['Geneva', 'Lucerne', 'Alps Pass'] },
  { name: 'Singapore', routeCode: 'PIE-1', distanceKm: 1120, stops: ['Johor', 'Jurong', 'Marina Bay'] },
  { name: 'Cape Town', routeCode: 'N-1', distanceKm: 1460, stops: ['Stellenbosch', 'Paarl', 'Table Bay'] },
];

type TrafficKind = 'truck' | 'auto' | 'bus' | 'suv';

interface TrafficVehicle {
  lane: number;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  kind: TrafficKind;
  color: string;
  nearMissed: boolean;
  honked: boolean;
}

interface ChaiPickup {
  lane: number;
  x: number;
  y: number;
  collected: boolean;
  phase: number;
}

interface Spark {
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

interface ToastPop {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

interface Firefly {
  x: number;
  y: number;
  r: number;
  phase: number;
  driftX: number;
  side: 'left' | 'right';
}

const MAX_SPARKS = 100;

function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.ceil(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function SachinsDriveGame({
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

  const controlsRef = useRef({
    left: false,
    right: false,
    turbo: false,
    hornQueued: false,
    dragTargetX: null as number | null,
    dragPointerId: null as number | null,
  });

  const [hud, setHud] = useState({
    km: 0,
    speedKmh: 98,
    speedTier: 1,
    nextCity: 'Bilaspur',
    destinationName: 'Chandigarh',
    kmToDest: TOTAL_ROUTE_KM,
    etaLabel: '1:45',
    progressPct: 0,
    reachedChandigarh: false,
    worldStopsCleared: 0,
    hull: 3,
    nitro: 100,
    kuhhPreview: 0,
    bannerText: '',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const WORLD_W = 900;
    const WORLD_H = 620;
    const ROAD_LEFT = 210;
    const ROAD_W = 480;
    const LANE_COUNT = 4;
    const LANE_W = ROAD_W / LANE_COUNT;
    const laneCenterX = (lane: number) => ROAD_LEFT + LANE_W * (lane + 0.5);

    const sparks: Spark[] = Array.from({ length: MAX_SPARKS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      color: '#F5C84B',
      size: 4,
    }));

    // Fantasy roadside golden fireflies & midnight stars + horn rings
    const fireflies: Firefly[] = Array.from({ length: 34 }, (_, i) => {
      const side = i % 2 === 0 ? 'left' : 'right';
      return {
        x: side === 'left' ? 15 + Math.random() * (ROAD_LEFT - 35) : ROAD_LEFT + ROAD_W + 20 + Math.random() * (WORLD_W - ROAD_LEFT - ROAD_W - 35),
        y: Math.random() * WORLD_H,
        r: 1.8 + Math.random() * 2.4,
        phase: i * 0.7 + Math.random() * Math.PI * 2,
        driftX: (Math.random() - 0.5) * 18,
        side,
      };
    });
    const valleyStars = Array.from({ length: 28 }, (_, i) => ({
      x: i % 2 === 0 ? (i * 37) % (ROAD_LEFT - 14) : ROAD_LEFT + ROAD_W + 14 + ((i * 43) % (WORLD_W - ROAD_LEFT - ROAD_W - 24)),
      y: (i * 71) % WORLD_H,
      r: 0.9 + (i % 3) * 0.55,
      phase: i * 0.9,
    }));
    const hornWaves: { x: number; y: number; r: number; life: number }[] = [];

    const emitSparks = (x: number, y: number, color: string, count: number, speed = 220) => {
      const q = getQualityConfig(qualityRef.current);
      const total = Math.round(count * q.particleScale);
      if (total <= 0) return;
      let made = 0;
      for (let i = 0; i < MAX_SPARKS && made < total; i++) {
        if (!sparks[i].active) {
          const ang = Math.random() * Math.PI * 2;
          const mag = speed * (0.35 + Math.random() * 0.85);
          sparks[i].active = true;
          sparks[i].x = x;
          sparks[i].y = y;
          sparks[i].vx = Math.cos(ang) * mag;
          sparks[i].vy = Math.sin(ang) * mag;
          sparks[i].life = 0.36 + Math.random() * 0.28;
          sparks[i].maxLife = sparks[i].life;
          sparks[i].color = color;
          sparks[i].size = 2.8 + Math.random() * 4;
          made++;
        }
      }
    };

    const car = {
      x: laneCenterX(1),
      y: WORLD_H - 122,
      w: 46,
      h: 88,
      vx: 0,
      tilt: 0,
      invuln: 0,
      nitro: 100,
      turboActive: false,
    };

    const traffic: TrafficVehicle[] = [];
    const chais: ChaiPickup[] = [];
    const pops: ToastPop[] = [];

    let distanceKm = 0;
    let lastSpeedStep = 0; // Increments every 40 km!
    let roadScroll = 0;
    let baseSpeed = 395;
    let hull = 3;
    let checkpointsReached = 0;
    let activeCheckpoints: Checkpoint[] = [...ROUTE_CHECKPOINTS];
    let nextCheckpointIdx = 1;
    let legStartKm = 0;
    let legEndKm = TOTAL_ROUTE_KM;
    let destinationName = 'Chandigarh';
    let routeCode = 'NH-44';
    let reachedChandigarh = 0;
    let worldStopsCleared = 0;
    let nearMisses = 0;
    let chaiBoosts = 0;
    let spawnTimer = 0.75;
    let chaiTimer = 4.0;
    let hitstop = 0;
    let shake = 0;
    let bannerText = 'LEAVING RAIPUR UNDER STARLIGHT · 1,420 KM TO CHANDIGARH';
    let bannerTimer = 3.6;
    let ended = false;
    let hudTick = 0;
    let elapsed = 0;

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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        controlsRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        controlsRef.current.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        controlsRef.current.turbo = true;
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        if (!e.repeat) controlsRef.current.hornQueued = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') controlsRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') controlsRef.current.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space')
        controlsRef.current.turbo = false;
    };

    const onBlur = () => {
      controlsRef.current.left = false;
      controlsRef.current.right = false;
      controlsRef.current.turbo = false;
      controlsRef.current.hornQueued = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const spawnTrafficVehicle = () => {
      const busyLanes = new Set<number>();
      for (const v of traffic) {
        if (v.y < 185) busyLanes.add(v.lane);
      }
      const openLanes = [0, 1, 2, 3].filter((l) => !busyLanes.has(l));
      if (openLanes.length <= 1) return;

      const lane = openLanes[Math.floor(Math.random() * openLanes.length)];
      const roll = Math.random();
      let kind: TrafficKind = 'suv';
      let w = 48;
      let h = 88;
      let speed = 195 + Math.random() * 55;
      let color = '#60A5FA';

      if (roll < 0.32) {
        kind = 'truck';
        w = 58;
        h = 132;
        speed = 145 + Math.random() * 35;
        color = '#EA580C';
      } else if (roll < 0.58) {
        kind = 'auto';
        w = 40;
        h = 64;
        speed = 165 + Math.random() * 35;
        color = '#16A34A';
      } else if (roll < 0.78) {
        kind = 'bus';
        w = 56;
        h = 138;
        speed = 180 + Math.random() * 32;
        color = '#DC2626';
      } else {
        const suvPalette = ['#94A3B8', '#E2E8F0', '#38BDF8', '#A78BFA'];
        color = suvPalette[Math.floor(Math.random() * suvPalette.length)];
      }

      traffic.push({
        lane,
        x: laneCenterX(lane),
        y: -h - 24,
        w,
        h,
        speed,
        kind,
        color,
        nearMissed: false,
        honked: false,
      });
    };

    const finishRun = () => {
      if (ended) return;
      ended = true;
      const roundedKm = Math.round(distanceKm);
      const kuhhPoints = MARKING_SCHEMES['sachins-drive'].computeKuhhPoints({
        distanceKm: roundedKm,
        checkpoints: checkpointsReached,
        nearMisses,
        chaiBoosts,
        reachedChandigarh,
      });
      const lastCity =
        activeCheckpoints[Math.max(0, Math.min(nextCheckpointIdx - 1, activeCheckpoints.length - 1))]
          ?.name || destinationName;
      onGameOverRef.current({
        gameId: 'sachins-drive',
        rawScore: roundedKm * 10 + nearMisses * 50,
        kuhhPoints,
        summaryMetric:
          worldStopsCleared > 0
            ? `World Tour (${worldStopsCleared} world cities) · ${roundedKm} km · ${nearMisses} Overtakes`
            : reachedChandigarh > 0
              ? `Reunited in Chandigarh · ${roundedKm} km · ${nearMisses} Overtakes`
              : `${roundedKm} km from Raipur · En route to ${destinationName}`,
        breakdown: [
          { label: 'Distance Driven', value: `${roundedKm.toLocaleString()} km` },
          { label: 'Cities Cleared', value: `${checkpointsReached}` },
          { label: 'Speed Tiers (+40km)', value: `Tier ${lastSpeedStep + 1}` },
          { label: 'Near-Miss Overtakes', value: `${nearMisses}` },
        ],
        metrics: {
          distanceKm: roundedKm,
          checkpoints: checkpointsReached,
          nearMisses,
          chaiBoosts,
          reachedChandigarh,
        },
      });
    };

    // Draw realistic sculpted traffic vehicles (no flat boxes)
    const drawTrafficVehicle = (v: TrafficVehicle, enableGlow: boolean) => {
      ctx.save();
      ctx.translate(v.x, v.y);

      // Soft road shadow
      ctx.fillStyle = 'rgba(2, 6, 14, 0.55)';
      ctx.beginPath();
      ctx.roundRect(-v.w / 2 + 5, -v.h / 2 + 7, v.w, v.h, 10);
      ctx.fill();

      // Subtle forward headlight glow on wet road
      if (enableGlow) {
        const hl = ctx.createLinearGradient(0, -v.h / 2, 0, -v.h / 2 - 58);
        hl.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
        hl.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = hl;
        ctx.beginPath();
        ctx.moveTo(-v.w * 0.36, -v.h / 2);
        ctx.lineTo(-v.w * 0.55, -v.h / 2 - 58);
        ctx.lineTo(v.w * 0.55, -v.h / 2 - 58);
        ctx.lineTo(v.w * 0.36, -v.h / 2);
        ctx.closePath();
        ctx.fill();
      }

      if (v.kind === 'truck') {
        // Painted Indian Highway Truck
        const bodyGrad = ctx.createLinearGradient(-v.w / 2, 0, v.w / 2, 0);
        bodyGrad.addColorStop(0, '#9A3412');
        bodyGrad.addColorStop(0.5, '#EA580C');
        bodyGrad.addColorStop(1, '#7C2D12');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2, -v.h / 2, v.w, v.h, 8);
        ctx.fill();

        // Tarped cargo deck with rope ribs
        const tarpGrad = ctx.createLinearGradient(-v.w / 2 + 4, 0, v.w / 2 - 4, 0);
        tarpGrad.addColorStop(0, '#78350F');
        tarpGrad.addColorStop(0.5, '#B45309');
        tarpGrad.addColorStop(1, '#78350F');
        ctx.fillStyle = tarpGrad;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 4, -v.h / 2 + 28, v.w - 8, v.h - 42, 5);
        ctx.fill();

        ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
        ctx.lineWidth = 1.5;
        for (let ry = -v.h / 2 + 42; ry < v.h / 2 - 20; ry += 18) {
          ctx.beginPath();
          ctx.moveTo(-v.w / 2 + 5, ry);
          ctx.lineTo(v.w / 2 - 5, ry);
          ctx.stroke();
        }

        // Decorated golden-amber cabin roof
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 2, -v.h / 2 + 2, v.w - 4, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 7, -v.h / 2 + 6, v.w - 14, 9, 3);
        ctx.fill();

        // Glowing rear bumper + HORN OK
        ctx.fillStyle = '#0B111C';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 3, v.h / 2 - 15, v.w - 6, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('HORN OK', 0, v.h / 2 - 6.5);
      } else if (v.kind === 'auto') {
        // Curved Auto-Rickshaw
        const autoGrad = ctx.createLinearGradient(-v.w / 2, 0, v.w / 2, 0);
        autoGrad.addColorStop(0, '#14532D');
        autoGrad.addColorStop(0.5, '#22C55E');
        autoGrad.addColorStop(1, '#14532D');
        ctx.fillStyle = autoGrad;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2, -v.h / 2 + 6, v.w, v.h - 6, 10);
        ctx.fill();

        // Rounded front nose & yellow canopy
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 2, -v.h / 2, v.w - 4, 26, [12, 12, 4, 4]);
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 6, -v.h / 2 + 8, v.w - 12, 10, 4);
        ctx.fill();
      } else if (v.kind === 'bus') {
        // Midnight Express Coach
        const busGrad = ctx.createLinearGradient(-v.w / 2, 0, v.w / 2, 0);
        busGrad.addColorStop(0, '#991B1B');
        busGrad.addColorStop(0.5, '#EF4444');
        busGrad.addColorStop(1, '#7F1D1D');
        ctx.fillStyle = busGrad;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2, -v.h / 2, v.w, v.h, 10);
        ctx.fill();

        // Cream roof deck with AC pods
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 6, -v.h / 2 + 16, v.w - 12, v.h - 28, 6);
        ctx.fill();
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(-12, -26, 24, 34, 4);
        ctx.fill();

        // Panoramic tinted windshield
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 5, -v.h / 2 + 4, v.w - 10, 11, 4);
        ctx.fill();
      } else {
        // Sleek SUV
        const suvGrad = ctx.createLinearGradient(-v.w / 2, 0, v.w / 2, 0);
        suvGrad.addColorStop(0, '#334155');
        suvGrad.addColorStop(0.5, v.color);
        suvGrad.addColorStop(1, '#1E293B');
        ctx.fillStyle = suvGrad;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2, -v.h / 2, v.w, v.h, 12);
        ctx.fill();

        // Windshield & panoramic sunroof
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 6, -v.h / 2 + 16, v.w - 12, 18, 5);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 8, v.h / 2 - 22, v.w - 16, 11, 4);
        ctx.fill();
      }

      // Crisp LED Tail lights
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(-v.w / 2 + 4, v.h / 2 - 4, 10, 4, 2);
      ctx.roundRect(v.w / 2 - 14, v.h / 2 - 4, 10, 4, 2);
      ctx.fill();

      ctx.restore();
    };

    // Draw Sachin's super-realistic fantasy grand-tourer car
    const drawSachinCar = (enableExtra: boolean) => {
      const hideCar = car.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
      if (hideCar) return;

      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.tilt);

      // Volumetric golden-white headlight cones across the wet highway
      if (enableExtra) {
        const beam = ctx.createLinearGradient(0, -car.h / 2, 0, -car.h / 2 - 185);
        beam.addColorStop(0, 'rgba(254, 249, 195, 0.44)');
        beam.addColorStop(0.5, 'rgba(253, 224, 71, 0.14)');
        beam.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-17, -car.h / 2 + 2);
        ctx.lineTo(-56, -car.h / 2 - 185);
        ctx.lineTo(56, -car.h / 2 - 185);
        ctx.lineTo(17, -car.h / 2 + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Astral cyan-gold turbo exhaust flames
      if (car.turboActive) {
        const flameLen = 28 + Math.random() * 18;
        const outerGrad = ctx.createLinearGradient(0, car.h / 2, 0, car.h / 2 + flameLen);
        outerGrad.addColorStop(0, '#38BDF8');
        outerGrad.addColorStop(0.5, '#F59E0B');
        outerGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.moveTo(-14, car.h / 2 - 1);
        ctx.lineTo(-8, car.h / 2 + flameLen);
        ctx.lineTo(-2, car.h / 2 - 1);
        ctx.moveTo(2, car.h / 2 - 1);
        ctx.lineTo(8, car.h / 2 + flameLen);
        ctx.lineTo(14, car.h / 2 - 1);
        ctx.fill();
      }

      // Underbody ground shadow & subtle fantasy glow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 + 4, -car.h / 2 + 7, car.w, car.h, 14);
      ctx.fill();

      // Side mirrors
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 - 4, -car.h / 2 + 24, 5, 8, 2);
      ctx.roundRect(car.w / 2 - 1, -car.h / 2 + 24, 5, 8, 2);
      ctx.fill();

      // Sculpted aerodynamic metallic sunset-gold body
      const bodyGrad = ctx.createLinearGradient(-car.w / 2, -car.h / 2, car.w / 2, car.h / 2);
      bodyGrad.addColorStop(0, '#FEF08A');
      bodyGrad.addColorStop(0.28, '#F59E0B');
      bodyGrad.addColorStop(0.65, '#EA580C');
      bodyGrad.addColorStop(1, '#9A3412');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-car.w / 2, -car.h / 2, car.w, car.h, [18, 18, 12, 12]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Center obsidian racing stripe & hood contour lines
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(-4.5, -car.h / 2 + 2, 9, car.h - 4, 3);
      ctx.fill();

      // Curved reflective windshield & cabin glass
      const glassGrad = ctx.createLinearGradient(-15, -24, 15, 20);
      glassGrad.addColorStop(0, '#38BDF8');
      glassGrad.addColorStop(0.35, '#0F172A');
      glassGrad.addColorStop(1, '#020617');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 + 6, -car.h / 2 + 20, car.w - 12, 22, [8, 8, 4, 4]);
      ctx.fill();

      // Rear fastback glass
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 + 8, car.h / 2 - 24, car.w - 16, 13, [4, 4, 6, 6]);
      ctx.fill();

      // Carbon rear spoiler
      ctx.fillStyle = '#0B111C';
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 + 2, car.h / 2 - 9, car.w - 4, 4.5, 2);
      ctx.fill();

      // Bright LED Headlights & Crimson Tail Light Bar
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 + 5, -car.h / 2 + 1, 9, 4.5, 2);
      ctx.roundRect(car.w / 2 - 14, -car.h / 2 + 1, 9, 4.5, 2);
      ctx.fill();

      ctx.fillStyle = '#FF2A55';
      ctx.beginPath();
      ctx.roundRect(-car.w / 2 + 4, car.h / 2 - 4, car.w - 8, 3.5, 2);
      ctx.fill();

      ctx.restore();

      // Crisp glowing "Sachin" nameplate right above the car!
      ctx.save();
      const labelY = car.y - car.h / 2 - 16;
      ctx.font = '800 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(11, 17, 28, 0.86)';
      ctx.beginPath();
      ctx.roundRect(car.x - 32, labelY - 12, 64, 19, 8);
      ctx.fill();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('Sachin', car.x, labelY + 2);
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
          elapsed += dt;
          if (car.invuln > 0) car.invuln -= dt;
          if (shake > 0) shake = Math.max(0, shake - dt * 28);
          if (bannerTimer > 0) bannerTimer -= dt;

          const wantsTurbo = controlsRef.current.turbo && car.nitro > 4;
          car.turboActive = wantsTurbo;
          if (wantsTurbo) {
            car.nitro = Math.max(0, car.nitro - dt * 32);
          } else {
            car.nitro = Math.min(100, car.nitro + dt * 11);
          }

          // Faster with EVERY 40 km driven — infinite world tour!
          const currentSpeedStep = Math.floor(distanceKm / 40);
          if (currentSpeedStep > lastSpeedStep) {
            lastSpeedStep = currentSpeedStep;
            const milestoneKm = currentSpeedStep * 40;
            soundEngine.playTone(540 + Math.min(660, currentSpeedStep * 14), 0.14, 'triangle', 0.12, 780);
            emitSparks(car.x, car.y + 30, milestoneKm > TOTAL_ROUTE_KM ? '#F43F5E' : '#38BDF8', 12, 240);
            pops.push({
              x: car.x,
              y: car.y - 68,
              text:
                milestoneKm > TOTAL_ROUTE_KM
                  ? `${milestoneKm} KM · WORLD SPEED UP!`
                  : `${milestoneKm} KM · SPEED UP!`,
              life: 1.0,
              color: milestoneKm > TOTAL_ROUTE_KM ? '#FB7185' : '#38BDF8',
            });
          }

          // Base speed steps up every 40 km forever (395 + 28 per 40 km, uncapped)
          baseSpeed = 395 + currentSpeedStep * 28;
          const roadSpeed = car.turboActive ? baseSpeed * 1.42 : baseSpeed;
          roadScroll += roadSpeed * dt;

          const kmPerSec = roadSpeed / 28;
          distanceKm += kmPerSec * dt;

          // Responsive steering that scales with speed tiers (supports keyboard, buttons, and direct touch-drag)
          const steerDir = (controlsRef.current.right ? 1 : 0) - (controlsRef.current.left ? 1 : 0);
          const steerSpeed = (car.turboActive ? 490 : 430) + currentSpeedStep * 4.0;
          let targetVx = steerDir * steerSpeed;
          if (steerDir !== 0) {
            controlsRef.current.dragTargetX = null;
          } else if (controlsRef.current.dragTargetX !== null) {
            const dx = controlsRef.current.dragTargetX - car.x;
            targetVx = Math.max(-steerSpeed * 1.15, Math.min(steerSpeed * 1.15, dx * 9.5));
          }
          car.vx += (targetVx - car.vx) * Math.min(1, dt * 16);
          car.x += car.vx * dt;
          const minX = ROAD_LEFT + car.w / 2 + 12;
          const maxX = ROAD_LEFT + ROAD_W - car.w / 2 - 12;
          if (car.x < minX) {
            car.x = minX;
            car.vx = 0;
          } else if (car.x > maxX) {
            car.x = maxX;
            car.vx = 0;
          }
          car.tilt = (car.vx / 440) * 0.14;

          // Scroll magical roadside fireflies
          for (const f of fireflies) {
            f.y += roadSpeed * 0.36 * dt;
            f.x += Math.sin(elapsed * 2.2 + f.phase) * f.driftX * dt;
            if (f.y > WORLD_H + 20) {
              f.y = -20;
              f.x =
                f.side === 'left'
                  ? 15 + Math.random() * (ROAD_LEFT - 35)
                  : ROAD_LEFT + ROAD_W + 20 + Math.random() * (WORLD_W - ROAD_LEFT - ROAD_W - 35);
            }
          }

          if (controlsRef.current.hornQueued) {
            controlsRef.current.hornQueued = false;
            soundEngine.playHorn();
            hornWaves.push({ x: car.x, y: car.y - 26, r: 16, life: 0.48 });
            pops.push({
              x: car.x,
              y: car.y - 62,
              text: 'BEEP BEEP!',
              life: 0.65,
              color: '#FDE047',
            });
            for (const v of traffic) {
              if (!v.honked && Math.abs(v.x - car.x) < 66 && v.y < car.y && car.y - v.y < 300) {
                v.honked = true;
                v.speed = Math.max(95, v.speed - 42);
              }
            }
          }

          // Route checkpoints & infinite random world tour after Chandigarh
          if (
            nextCheckpointIdx < activeCheckpoints.length &&
            distanceKm >= activeCheckpoints[nextCheckpointIdx].km
          ) {
            const cp = activeCheckpoints[nextCheckpointIdx];
            checkpointsReached++;
            nextCheckpointIdx++;
            soundEngine.playCheckpoint();

            if (nextCheckpointIdx >= activeCheckpoints.length) {
              const wasFirstChandigarh = reachedChandigarh === 0;
              if (wasFirstChandigarh) {
                reachedChandigarh = 1;
              } else {
                worldStopsCleared++;
              }
              hull = Math.min(3, hull + 1);
              car.nitro = 100;

              // Pick a random world destination different from the current city
              const candidates = WORLD_DESTINATIONS.filter((d) => d.name !== destinationName);
              const nextDest = candidates[Math.floor(Math.random() * candidates.length)] || WORLD_DESTINATIONS[0];
              const prevCityName = cp.name;

              legStartKm = distanceKm;
              legEndKm = distanceKm + nextDest.distanceKm;
              destinationName = nextDest.name;
              routeCode = nextDest.routeCode;
              activeCheckpoints = [
                { km: Math.round(legStartKm + nextDest.distanceKm * 0.25), name: nextDest.stops[0] },
                { km: Math.round(legStartKm + nextDest.distanceKm * 0.52), name: nextDest.stops[1] },
                { km: Math.round(legStartKm + nextDest.distanceKm * 0.78), name: nextDest.stops[2] },
                { km: Math.round(legEndKm), name: nextDest.name },
              ];
              nextCheckpointIdx = 0;

              bannerText = wasFirstChandigarh
                ? `CHANDIGARH ARRIVED (+350 KUHH)! NEXT WORLD STOP: ${nextDest.name.toUpperCase()}`
                : `ARRIVED IN ${prevCityName.toUpperCase()}! NEXT WORLD STOP: ${nextDest.name.toUpperCase()}`;
              bannerTimer = 5.2;
              emitSparks(car.x, car.y - 40, '#34D399', 28, 320);
            } else {
              bannerText = `PASSED ${cp.name.toUpperCase()} · +75 KUHH POINTS`;
              bannerTimer = 3.0;
              emitSparks(car.x, car.y - 30, '#FACC15', 16, 250);
            }
          }

          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            spawnTrafficVehicle();
            const density = Math.max(0.14, 0.98 - currentSpeedStep * 0.012);
            spawnTimer = density * (0.75 + Math.random() * 0.5);
          }

          chaiTimer -= dt;
          if (chaiTimer <= 0) {
            const lane = Math.floor(Math.random() * LANE_COUNT);
            chais.push({ lane, x: laneCenterX(lane), y: -40, collected: false, phase: Math.random() * 6 });
            chaiTimer = 5.2 + Math.random() * 3.2;
          }

          for (let i = chais.length - 1; i >= 0; i--) {
            const c = chais[i];
            c.y += roadSpeed * 0.84 * dt;
            if (!c.collected && Math.hypot(c.x - car.x, c.y - car.y) < 44) {
              c.collected = true;
              chaiBoosts++;
              car.nitro = Math.min(100, car.nitro + 45);
              soundEngine.playChaiBoost();
              emitSparks(c.x, c.y, '#FDE047', 16, 230);
              pops.push({
                x: c.x,
                y: c.y - 26,
                text: 'DHABA CHAI +15',
                life: 0.9,
                color: '#FDE047',
              });
            }
            if (c.collected || c.y > WORLD_H + 60) chais.splice(i, 1);
          }

          for (let i = traffic.length - 1; i >= 0; i--) {
            const v = traffic[i];
            const prevY = v.y;
            v.y += (roadSpeed - v.speed) * dt;

            const dx = Math.abs(v.x - car.x);
            const dy = Math.abs(v.y - car.y);
            const hitX = (v.w + car.w) * 0.42;
            const hitY = (v.h + car.h) * 0.43;
            const sweptCross = prevY <= car.y + hitY && v.y >= car.y - hitY;

            if (dx < hitX && (dy < hitY || sweptCross)) {
              if (car.invuln <= 0) {
                hull -= 1;
                car.invuln = 1.55;
                hitstop = 0.055;
                shake = 14;
                soundEngine.playHit();
                emitSparks((v.x + car.x) / 2, (v.y + car.y) / 2, '#FB7185', 22, 300);
                pops.push({
                  x: car.x,
                  y: car.y - 45,
                  text: 'IMPACT!',
                  life: 0.8,
                  color: '#FB7185',
                });
                traffic.splice(i, 1);
                if (hull <= 0) {
                  finishRun();
                }
                continue;
              }
            } else if (!v.nearMissed && v.y > car.y + 15 && dx < hitX + 48 && dy < hitY + 26) {
              v.nearMissed = true;
              nearMisses++;
              car.nitro = Math.min(100, car.nitro + 12);
              soundEngine.playBananaPickup(2);
              pops.push({
                x: car.x,
                y: car.y - 52,
                text: 'OVERTAKE +8',
                life: 0.78,
                color: '#34D399',
              });
            }

            if (v.y > WORLD_H + 160) {
              traffic.splice(i, 1);
            }
          }

          if (car.turboActive && Math.random() < 0.55) {
            emitSparks(car.x, car.y + car.h / 2 + 6, '#38BDF8', 2, 120);
          }

          for (let i = 0; i < MAX_SPARKS; i++) {
            const s = sparks[i];
            if (!s.active) continue;
            s.x += s.vx * dt;
            s.y += s.vy * dt + roadSpeed * 0.24 * dt;
            s.life -= dt;
            if (s.life <= 0) s.active = false;
          }
          for (let i = pops.length - 1; i >= 0; i--) {
            pops[i].y -= 55 * dt;
            pops[i].life -= dt;
            if (pops[i].life <= 0) pops.splice(i, 1);
          }
          for (let i = hornWaves.length - 1; i >= 0; i--) {
            hornWaves[i].r += 270 * dt;
            hornWaves[i].life -= dt;
            if (hornWaves[i].life <= 0) hornWaves.splice(i, 1);
          }

          hudTick += dt;
          if (hudTick >= 0.1) {
            hudTick = 0;
            const roundedKm = Math.round(distanceKm);
            const kmLeft = Math.max(0, legEndKm - distanceKm);
            const legSpan = Math.max(1, legEndKm - legStartKm);
            const etaSeconds = kmLeft > 0 ? kmLeft / Math.max(1, kmPerSec) : 0;
            const nextCity =
              nextCheckpointIdx < activeCheckpoints.length
                ? activeCheckpoints[nextCheckpointIdx].name
                : destinationName;
            const kuhhPreview = MARKING_SCHEMES['sachins-drive'].computeKuhhPoints({
              distanceKm: roundedKm,
              checkpoints: checkpointsReached,
              nearMisses,
              chaiBoosts,
              reachedChandigarh,
            });
            setHud({
              km: roundedKm,
              speedKmh: Math.round(roadSpeed * 0.27),
              speedTier: currentSpeedStep + 1,
              nextCity,
              destinationName,
              kmToDest: Math.max(0, Math.round(kmLeft)),
              etaLabel: kmLeft <= 0 ? 'ARRIVED' : formatEta(etaSeconds),
              progressPct: Math.min(100, Math.max(0, ((distanceKm - legStartKm) / legSpan) * 100)),
              reachedChandigarh: reachedChandigarh > 0,
              worldStopsCleared,
              hull,
              nitro: Math.round(car.nitro),
              kuhhPreview,
              bannerText: bannerTimer > 0 ? bannerText : '',
            });
            multiplayerRef.current?.sendState({
              x: car.x / WORLD_W,
              y: car.y / WORLD_H,
              score: roundedKm,
              kuhh: kuhhPreview,
              alive: hull > 0,
              action: car.turboActive ? 'turbo' : '',
            });
          }
        }
      }

      // === SUPER FANTASY & REALISTIC HIGHWAY RENDER ===
      const q = getQualityConfig(qualityRef.current);
      const cw = canvas.width;
      const ch = canvas.height;

      // Deep starlit midnight valley background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ch);
      bgGrad.addColorStop(0, '#091124');
      bgGrad.addColorStop(0.5, '#0F1C30');
      bgGrad.addColorStop(1, '#08121E');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      const scale = Math.min(cw / WORLD_W, ch / WORLD_H);
      const offsetX = (cw - WORLD_W * scale) / 2;
      const offsetY = (ch - WORLD_H * scale) / 2;

      ctx.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      ctx.translate(offsetX + sx * scale, offsetY + sy * scale);
      ctx.scale(scale, scale);

      // Clip to logical world frame
      ctx.beginPath();
      ctx.rect(0, 0, WORLD_W, WORLD_H);
      ctx.clip();

      // Twilight emerald-violet aurora ribbons shimmering along the valleys
      const valleyGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
      valleyGrad.addColorStop(0, '#0B162C');
      valleyGrad.addColorStop(0.45, '#11263B');
      valleyGrad.addColorStop(1, '#091625');
      ctx.fillStyle = valleyGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Twinkling midnight valley stars
      if (q.enableExtraParallax) {
        for (const st of valleyStars) {
          const alpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * 2.6 + st.phase));
          ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (q.enableGlow) {
        const auroraShift = Math.sin(elapsed * 0.7) * 40;
        const auroraL = ctx.createRadialGradient(85, 180 + auroraShift, 15, 85, 180 + auroraShift, 220);
        auroraL.addColorStop(0, 'rgba(52, 211, 153, 0.22)');
        auroraL.addColorStop(0.5, 'rgba(139, 92, 246, 0.12)');
        auroraL.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = auroraL;
        ctx.fillRect(0, 0, ROAD_LEFT, WORLD_H);

        const auroraR = ctx.createRadialGradient(WORLD_W - 85, 360 - auroraShift, 15, WORLD_W - 85, 360 - auroraShift, 230);
        auroraR.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
        auroraR.addColorStop(0.55, 'rgba(251, 146, 60, 0.12)');
        auroraR.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = auroraR;
        ctx.fillRect(ROAD_LEFT + ROAD_W, 0, WORLD_W - ROAD_LEFT - ROAD_W, WORLD_H);
      }

      // Lush moonlit banyan canopies & glowing dhaba lanterns along roadside
      const sceneryStep = 148;
      const sceneryOffset = roadScroll % sceneryStep;
      for (let y = -sceneryStep; y < WORLD_H + sceneryStep; y += sceneryStep) {
        const py = y + sceneryOffset;

        // Left & right layered moonlit banyan crowns
        const drawTreeCrown = (tx: number, ty: number, rad: number) => {
          ctx.fillStyle = 'rgba(4, 12, 20, 0.5)';
          ctx.beginPath();
          ctx.arc(tx + 6, ty + 8, rad, 0, Math.PI * 2);
          ctx.fill();

          const crownGrad = ctx.createRadialGradient(tx - 8, ty - 8, 4, tx, ty, rad);
          crownGrad.addColorStop(0, '#1E4E46');
          crownGrad.addColorStop(0.7, '#0F302D');
          crownGrad.addColorStop(1, '#091E20');
          ctx.fillStyle = crownGrad;
          ctx.beginPath();
          ctx.arc(tx, ty, rad, 0, Math.PI * 2);
          ctx.arc(tx - rad * 0.45, ty + 10, rad * 0.65, 0, Math.PI * 2);
          ctx.arc(tx + rad * 0.42, ty - 8, rad * 0.62, 0, Math.PI * 2);
          ctx.fill();
        };

        drawTreeCrown(96, py, 42);
        drawTreeCrown(WORLD_W - 96, py + 68, 44);

        // Glowing golden roadside lantern posts
        if (q.enableExtraParallax) {
          const drawLamp = (lx: number, ly: number) => {
            const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24);
            lampGlow.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
            lampGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = lampGlow;
            ctx.beginPath();
            ctx.arc(lx, ly, 24, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
            ctx.fill();
          };
          drawLamp(ROAD_LEFT - 24, py + 16);
          drawLamp(ROAD_LEFT + ROAD_W + 24, py + 84);
        }
      }

      // Enchanted drifting fireflies
      if (q.enableExtraParallax) {
        for (const f of fireflies) {
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 4 + f.phase));
          ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Wet reflective midnight asphalt highway
      const asphaltGrad = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_LEFT + ROAD_W, 0);
      asphaltGrad.addColorStop(0, '#141B29');
      asphaltGrad.addColorStop(0.25, '#1E283B');
      asphaltGrad.addColorStop(0.5, '#253147');
      asphaltGrad.addColorStop(0.75, '#1E283B');
      asphaltGrad.addColorStop(1, '#141B29');
      ctx.fillStyle = asphaltGrad;
      ctx.fillRect(ROAD_LEFT, 0, ROAD_W, WORLD_H);

      // Subtle aurora moonlight wet reflection sheen down center highway
      // Twinkling midnight valley stars
      if (q.enableExtraParallax) {
        for (const st of valleyStars) {
          const alpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * 2.6 + st.phase));
          ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (q.enableGlow) {
        const sheenGrad = ctx.createLinearGradient(ROAD_LEFT + 90, 0, ROAD_LEFT + ROAD_W - 90, 0);
        sheenGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        sheenGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.07)');
        sheenGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(ROAD_LEFT + 70, 0, ROAD_W - 140, WORLD_H);
      }

      // Glowing amber-and-slate safety curbs
      const curbStep = 52;
      const curbOffset = roadScroll % curbStep;
      for (let y = -curbStep; y < WORLD_H + curbStep; y += curbStep) {
        const py = y + curbOffset;
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(ROAD_LEFT - 10, py, 10, 26);
        ctx.fillRect(ROAD_LEFT + ROAD_W, py, 10, 26);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(ROAD_LEFT - 10, py + 26, 10, 26);
        ctx.fillRect(ROAD_LEFT + ROAD_W, py + 26, 10, 26);
      }

      // Crisp luminous lane dividers
      ctx.fillStyle = 'rgba(241, 245, 249, 0.52)';
      const dashStep = 76;
      const dashOffset = roadScroll % dashStep;
      for (let lane = 1; lane < LANE_COUNT; lane++) {
        const lx = ROAD_LEFT + lane * LANE_W;
        for (let y = -dashStep; y < WORLD_H + dashStep; y += dashStep) {
          ctx.beginPath();
          ctx.roundRect(lx - 2, y + dashOffset, 4, 36, 2);
          ctx.fill();
        }
      }

      // Glowing overhead NH-44 highway sign gantry
      const gantryPeriod = 1950;
      const gantryY = ((roadScroll + 920) % gantryPeriod) - 200;
      if (gantryY > -80 && gantryY < WORLD_H + 80) {
        ctx.fillStyle = '#065F46';
        ctx.beginPath();
        ctx.roundRect(ROAD_LEFT + 14, gantryY, ROAD_W - 28, 36, 6);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        const remain = Math.max(0, Math.round(legEndKm - distanceKm));
        ctx.fillText(
          `${routeCode}  ${destinationName.toUpperCase()} ↑ ${remain} KM`,
          ROAD_LEFT + ROAD_W / 2,
          gantryY + 23,
        );
      }

      // Steaming Enchanted Dhaba Chai pickups
      for (const c of chais) {
        ctx.save();
        ctx.translate(c.x, c.y);
        if (q.enableGlow) {
          const chaiGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
          chaiGlow.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
          chaiGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = chaiGlow;
          ctx.beginPath();
          ctx.arc(0, 0, 32, 0, Math.PI * 2);
          ctx.fill();
        }
        // Terracotta kulhad cup
        const cupGrad = ctx.createLinearGradient(-12, -10, 12, 12);
        cupGrad.addColorStop(0, '#EA580C');
        cupGrad.addColorStop(1, '#9A3412');
        ctx.fillStyle = cupGrad;
        ctx.beginPath();
        ctx.moveTo(-12, -10);
        ctx.lineTo(12, -10);
        ctx.lineTo(8.5, 13);
        ctx.lineTo(-8.5, 13);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.ellipse(0, -10, 11.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling aroma steam
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.75)';
        ctx.lineWidth = 1.6;
        const steamWave = Math.sin(elapsed * 6 + c.phase) * 3;
        ctx.beginPath();
        ctx.moveTo(-3, -15);
        ctx.quadraticCurveTo(-3 + steamWave, -22, -1, -28);
        ctx.moveTo(4, -15);
        ctx.quadraticCurveTo(4 - steamWave, -23, 3, -29);
        ctx.stroke();

        ctx.font = '800 11px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('CHAI', 0, 26);
        ctx.restore();
      }

      // Realistic traffic vehicles
      for (const v of traffic) {
        drawTrafficVehicle(v, q.enableGlow);
      }

      // Player 2 Rival Car on the Highway (2-Player Multiplayer)
      const mp = multiplayerRef.current;
      if (mp?.active && mp.remoteConnected) {
        const p2X = Math.max(ROAD_LEFT + 34, Math.min(ROAD_LEFT + ROAD_W - 34, (mp.remoteState.x || 0.5) * WORLD_W));
        const p2Y = car.y - 34;
        const p2Turbo = mp.remoteState.action === 'turbo';
        ctx.save();
        ctx.translate(p2X, p2Y);
        ctx.globalAlpha = 0.92;
        // Headlight beams
        const beamGrad = ctx.createLinearGradient(0, -40, 0, -130);
        beamGrad.addColorStop(0, 'rgba(244, 114, 182, 0.35)');
        beamGrad.addColorStop(1, 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-16, -40);
        ctx.lineTo(-36, -130);
        ctx.lineTo(36, -130);
        ctx.lineTo(16, -40);
        ctx.closePath();
        ctx.fill();
        // Car chassis
        ctx.fillStyle = mp.remoteColor;
        ctx.beginPath();
        ctx.roundRect(-21, -40, 42, 80, 12);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Windshield
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-15, -22, 30, 22, 6);
        ctx.fill();
        // Turbo exhaust
        if (p2Turbo) {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.ellipse(-9, 46, 4, 12, 0, 0, Math.PI * 2);
          ctx.ellipse(9, 46, 4, 12, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        drawRemoteNameTag(ctx, p2X, p2Y - 54, mp.remoteName, mp.remoteColor, mp.remoteState.kuhh);
      }

      // Sachin's sculpted grand-tourer car
      drawSachinCar(q.enableExtraParallax);

      // Radial Horn Sound Waves
      for (const hw of hornWaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, hw.life / 0.48) * 0.75;
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hw.x, hw.y, hw.r, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
      }

      // Turbo high-speed wind streaks along highway edges
      if (car.turboActive && q.enableExtraParallax) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const sx = ROAD_LEFT + 14 + (i % 2 === 0 ? 8 : ROAD_W - 36);
          const sy = ((i * 140 + elapsed * 980) % (WORLD_H + 80)) - 40;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 52);
          ctx.stroke();
        }
      }

      // Soft sparks
      for (let i = 0; i < MAX_SPARKS; i++) {
        const s = sparks[i];
        if (!s.active) continue;
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating callout pops
      for (const p of pops) {
        ctx.globalAlpha = Math.min(1, p.life * 1.8);
        ctx.font = '800 14px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(11, 17, 28, 0.9)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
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

  const updateDragSteer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, rect.width);
    const px = (e.clientX - rect.left) * dpr;
    const scale = Math.min(canvas.width / 900, canvas.height / 620);
    const offsetX = (canvas.width - 900 * scale) / 2;
    const wx = (px - offsetX) / Math.max(0.01, scale);
    controlsRef.current.dragTargetX = Math.max(245, Math.min(655, wx));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'PLAYING') return;
    e.preventDefault();
    controlsRef.current.dragPointerId = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
    updateDragSteer(e);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'PLAYING') return;
    if (controlsRef.current.dragPointerId !== e.pointerId) return;
    updateDragSteer(e);
  };

  const handleCanvasPointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (controlsRef.current.dragPointerId === e.pointerId) {
      controlsRef.current.dragPointerId = null;
      controlsRef.current.dragTargetX = null;
    }
  };

  return (
    <div className="relative w-full h-full touch-game-surface">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerEnd}
        onPointerCancel={handleCanvasPointerEnd}
        className="w-full h-full block touch-none"
      />

      {phase === 'PLAYING' && (
        <>
          {/* Top Route & Chandigarh ETA Progress Bar */}
          <div className="pointer-events-none fixed top-3 left-3 right-[156px] sm:right-52 z-20 max-w-2xl">
            <div className="bg-[#0B111C]/90 border border-[#F8FAFC]/15 rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 backdrop-blur-md space-y-1.5 sm:space-y-2 shadow-xl">
              {/* Top line: Sachin · ETA to Chandigarh · Speed & Tier · HP */}
              <div className="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-3 gap-y-1 text-[11px] sm:text-xs">
                <div className="flex items-center gap-1.5 sm:gap-2.5">
                  <span className="font-bold text-[#FEF08A]">Sachin</span>
                  <span className="text-[#F8FAFC]/25">·</span>
                  <span>
                    <span className="text-[#94A3B8] hidden sm:inline">To {hud.destinationName}: </span>
                    <span className="text-[#94A3B8] sm:hidden">ETA </span>
                    <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
                      {hud.etaLabel}
                    </span>
                  </span>
                  <span className="text-[#F8FAFC]/25 hidden sm:inline">·</span>
                  <span className="hidden sm:inline font-mono text-[#CBD5E1] tabular-nums">
                    {hud.kmToDest.toLocaleString()} km left
                  </span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2.5">
                  <span className="font-mono font-bold text-[#34D399] tabular-nums">
                    {hud.speedKmh} km/h
                  </span>
                  <span className="text-[#F8FAFC]/25 hidden sm:inline">·</span>
                  <span className="hidden sm:inline font-mono font-semibold text-[#FB923C] tabular-nums">
                    Tier {hud.speedTier}
                  </span>
                  <span className="text-[#F8FAFC]/25">·</span>
                  <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                    +{hud.kuhhPreview} Kuhh
                  </span>
                  <span className="text-[#F8FAFC]/25">·</span>
                  <span className="font-mono font-bold text-[#FB7185] tabular-nums">
                    HP {hud.hull}/3
                  </span>
                </div>
              </div>

              {/* Live Visual Progress Bar: Raipur -> Chandigarh */}
              <div className="space-y-1">
                <div className="relative h-2 sm:h-2.5 rounded-full bg-[#1E293B] overflow-hidden border border-[#F8FAFC]/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FB923C] via-[#FACC15] to-[#34D399] transition-all duration-150"
                    style={{ width: `${Math.max(2, hud.progressPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8] tabular-nums">
                  <span>{hud.km} km</span>
                  <span className="text-[#F8FAFC] truncate px-1">Next: {hud.nextCity}</span>
                  <span className={hud.reachedChandigarh ? 'text-[#34D399] font-bold' : 'text-[#FEF08A]'}>
                    {hud.destinationName}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {hud.bannerText && (
            <div className="pointer-events-none fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-20 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#065F46]/92 border border-[#FEF08A]/35 text-[11px] sm:text-sm font-mono font-bold text-[#F8FAFC] max-w-[92vw] truncate shadow-xl">
              {hud.bannerText}
            </div>
          )}

          {/* Mobile & Tablet Touch Controls */}
          <div className="pointer-events-none fixed inset-x-3 sm:inset-x-5 bottom-5 pb-[env(safe-area-inset-bottom)] z-20 flex items-end justify-between lg:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.left = true;
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.left = false;
                }}
                onPointerCancel={() => {
                  controlsRef.current.left = false;
                }}
                onPointerLeave={() => {
                  controlsRef.current.left = false;
                }}
                className="pointer-events-auto w-16 h-16 rounded-2xl bg-[#0B111C]/90 border border-[#F8FAFC]/22 text-xl font-bold text-[#F8FAFC] active:bg-[#FB923C] active:text-[#0B111C] touch-none select-none shadow-lg"
              >
                ←
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.right = true;
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.right = false;
                }}
                onPointerCancel={() => {
                  controlsRef.current.right = false;
                }}
                onPointerLeave={() => {
                  controlsRef.current.right = false;
                }}
                className="pointer-events-auto w-16 h-16 rounded-2xl bg-[#0B111C]/90 border border-[#F8FAFC]/22 text-xl font-bold text-[#F8FAFC] active:bg-[#FB923C] active:text-[#0B111C] touch-none select-none shadow-lg"
              >
                →
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.hornQueued = true;
                }}
                className="pointer-events-auto w-14 h-16 rounded-2xl bg-[#0B111C]/90 border border-[#F8FAFC]/22 text-xs font-bold text-[#F8FAFC] active:bg-[#FACC15] active:text-[#0B111C] touch-none select-none shadow-lg"
              >
                HORN
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.turbo = true;
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  controlsRef.current.turbo = false;
                }}
                onPointerCancel={() => {
                  controlsRef.current.turbo = false;
                }}
                onPointerLeave={() => {
                  controlsRef.current.turbo = false;
                }}
                className="pointer-events-auto w-22 h-16 rounded-2xl bg-[#FB923C] border border-[#FDE047] text-xs font-bold text-[#0B111C] touch-none select-none shadow-lg"
              >
                TURBO {hud.nitro}%
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
