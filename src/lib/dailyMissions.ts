import type { GameId, RunResult } from '../games/markingSchemes';
import type { PlayerProfile, ScoreEntry } from './leaderboardService';
import type { AchievementIconId } from './achievements';

export interface DailyMissionDefinition {
  id: string;
  title: string;
  description: string;
  bonusKuhh: number;
  icon: AchievementIconId;
  accentHex: string;
  relatedGame?: GameId;
  target: number;
  evaluate: (progress: DailyProgressState) => {
    current: number;
    target: number;
    completed: boolean;
    progressLabel: string;
    progressPct: number;
  };
}

export interface EvaluatedDailyMission {
  id: string;
  title: string;
  description: string;
  bonusKuhh: number;
  icon: AchievementIconId;
  accentHex: string;
  relatedGame?: GameId;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  progressLabel: string;
  progressPct: number;
}

export interface DailyProgressState {
  dateKey: string;
  runsToday: number;
  gamesPlayedToday: GameId[];
  kuhhEarnedToday: number;
  // Kelu daily bests
  maxKeluKuhh: number;
  maxKeluBananas: number;
  maxKeluCombo: number;
  maxKeluDistance: number;
  // Sachin daily bests
  maxSachinKuhh: number;
  maxSachinKm: number;
  maxSachinNearMisses: number;
  maxSachinChai: number;
  // Hanish daily bests
  maxHanishKuhh: number;
  maxHanishBlooms: number;
  maxHanishBeetles: number;
  maxHanishWaves: number;
  // Atharva daily bests
  maxAtharvaKuhh: number;
  maxAtharvaBugs: number;
  // Rudra daily bests
  maxRudraKuhh: number;
  maxRudraVips: number;
  // Modi daily bests
  maxModiKuhh: number;
  maxModiCups: number;
  maxModiClogs: number;
  // Vivek daily bests
  maxVivekKuhh: number;
  maxVivekReps: number;
  // Tanishq daily bests
  maxTanishqKuhh: number;
  maxTanishqLotuses: number;
  // Spandan daily bests
  maxSpandanKuhh: number;
  maxSpandanCommits: number;
  claimedIds: string[];
}

const STORAGE_PREFIX = 'kpsi_daily_missions_v1_';

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTimeUntilReset(now = new Date()): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

function getDaySeed(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDays = Math.floor(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86400000);
  // Offset so 2026-12-04 lands cleanly on index 0 of each slot pool
  const anchor = Math.floor(Date.UTC(2026, 11, 4) / 86400000);
  const delta = utcDays - anchor;
  return ((delta % 1000) + 1000) % 1000;
}

function emptyDailyProgress(dateKey: string): DailyProgressState {
  return {
    dateKey,
    runsToday: 0,
    gamesPlayedToday: [],
    kuhhEarnedToday: 0,
    maxKeluKuhh: 0,
    maxKeluBananas: 0,
    maxKeluCombo: 0,
    maxKeluDistance: 0,
    maxSachinKuhh: 0,
    maxSachinKm: 0,
    maxSachinNearMisses: 0,
    maxSachinChai: 0,
    maxHanishKuhh: 0,
    maxHanishBlooms: 0,
    maxHanishBeetles: 0,
    maxHanishWaves: 0,
    maxAtharvaKuhh: 0,
    maxAtharvaBugs: 0,
    maxRudraKuhh: 0,
    maxRudraVips: 0,
    maxModiKuhh: 0,
    maxModiCups: 0,
    maxModiClogs: 0,
    maxVivekKuhh: 0,
    maxVivekReps: 0,
    maxTanishqKuhh: 0,
    maxTanishqLotuses: 0,
    maxSpandanKuhh: 0,
    maxSpandanCommits: 0,
    claimedIds: [],
  };
}

function safeNum(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
}

function storageKey(playerId: string, dateKey: string): string {
  return `${STORAGE_PREFIX}${playerId}_${dateKey}`;
}

function readDailyProgress(playerId: string | null, dateKey: string): DailyProgressState {
  const empty = emptyDailyProgress(dateKey);
  if (!playerId || typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(storageKey(playerId, dateKey));
    if (!raw) return empty;
    const p = JSON.parse(raw) as Partial<DailyProgressState>;
    const validGames = new Set<GameId>([
      'kelu-adventure',
      'sachins-drive',
      'hanish-trees',
      'atharva-mendhak',
      'rudra-maid',
      'modi-chaiwala',
      'vivek-exercise',
      'tanishq-andhbhakt',
      'spandan-coder',
    ]);
    const gamesPlayedToday = Array.isArray(p.gamesPlayedToday)
      ? Array.from(new Set(p.gamesPlayedToday.filter((g): g is GameId => validGames.has(g as GameId))))
      : [];
    return {
      dateKey,
      runsToday: safeNum(p.runsToday),
      gamesPlayedToday,
      kuhhEarnedToday: safeNum(p.kuhhEarnedToday),
      maxKeluKuhh: safeNum(p.maxKeluKuhh),
      maxKeluBananas: safeNum(p.maxKeluBananas),
      maxKeluCombo: safeNum(p.maxKeluCombo),
      maxKeluDistance: safeNum(p.maxKeluDistance),
      maxSachinKuhh: safeNum(p.maxSachinKuhh),
      maxSachinKm: safeNum(p.maxSachinKm),
      maxSachinNearMisses: safeNum(p.maxSachinNearMisses),
      maxSachinChai: safeNum(p.maxSachinChai),
      maxHanishKuhh: safeNum(p.maxHanishKuhh),
      maxHanishBlooms: safeNum(p.maxHanishBlooms),
      maxHanishBeetles: safeNum(p.maxHanishBeetles),
      maxHanishWaves: safeNum(p.maxHanishWaves),
      maxAtharvaKuhh: safeNum(p.maxAtharvaKuhh),
      maxAtharvaBugs: safeNum(p.maxAtharvaBugs),
      maxRudraKuhh: safeNum(p.maxRudraKuhh),
      maxRudraVips: safeNum(p.maxRudraVips),
      maxModiKuhh: safeNum(p.maxModiKuhh),
      maxModiCups: safeNum(p.maxModiCups),
      maxModiClogs: safeNum(p.maxModiClogs),
      maxVivekKuhh: safeNum(p.maxVivekKuhh),
      maxVivekReps: safeNum(p.maxVivekReps),
      maxTanishqKuhh: safeNum(p.maxTanishqKuhh),
      maxTanishqLotuses: safeNum(p.maxTanishqLotuses),
      maxSpandanKuhh: safeNum(p.maxSpandanKuhh),
      maxSpandanCommits: safeNum(p.maxSpandanCommits),
      claimedIds: Array.isArray(p.claimedIds)
        ? p.claimedIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return empty;
  }
}

function writeDailyProgress(playerId: string, state: DailyProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(playerId, state.dateKey), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

// ============================================================================
// DAILY MISSION POOLS (4 slots rotate deterministically every day)
// Note: Every mission ID is <= 24 chars matching ^[a-z0-9_\-]+$ in firestore.rules
// ============================================================================

const SACHIN_POOL: DailyMissionDefinition[] = [
  {
    id: 'sachin_score_100',
    title: "Score 100 in Sachin's Drive",
    description: "Earn 100+ Kuhh Points in a single run of Sachin's Drive.",
    bonusKuhh: 150,
    icon: 'car',
    accentHex: '#FF9F43',
    relatedGame: 'sachins-drive',
    target: 100,
    evaluate: (p) => {
      const current = p.maxSachinKuhh;
      const completed = current >= 100;
      return {
        current,
        target: 100,
        completed,
        progressLabel: `${Math.min(current, 100)} / 100 Kuhh`,
        progressPct: Math.min(100, Math.round((current / 100) * 100)),
      };
    },
  },
  {
    id: 'sachin_km_180',
    title: 'Drive 180 km to Bilaspur',
    description: "Reach 180 km in a single Sachin's Drive run.",
    bonusKuhh: 175,
    icon: 'mappin',
    accentHex: '#FF9F43',
    relatedGame: 'sachins-drive',
    target: 180,
    evaluate: (p) => {
      const current = p.maxSachinKm;
      const completed = current >= 180;
      return {
        current,
        target: 180,
        completed,
        progressLabel: `${Math.min(current, 180)} / 180 km`,
        progressPct: Math.min(100, Math.round((current / 180) * 100)),
      };
    },
  },
  {
    id: 'sachin_pass_8',
    title: '8 Slipstream Overtakes',
    description: "Pull off 8 near-miss overtakes in one Sachin's Drive run.",
    bonusKuhh: 160,
    icon: 'wind',
    accentHex: '#FF9F43',
    relatedGame: 'sachins-drive',
    target: 8,
    evaluate: (p) => {
      const current = p.maxSachinNearMisses;
      const completed = current >= 8;
      return {
        current,
        target: 8,
        completed,
        progressLabel: `${Math.min(current, 8)} / 8 overtakes`,
        progressPct: Math.min(100, Math.round((current / 8) * 100)),
      };
    },
  },
  {
    id: 'sachin_chai_2',
    title: 'Double Dhaba Chai',
    description: "Grab 2 Dhaba Chai boosts in one Sachin's Drive run.",
    bonusKuhh: 140,
    icon: 'coffee',
    accentHex: '#FF9F43',
    relatedGame: 'sachins-drive',
    target: 2,
    evaluate: (p) => {
      const current = p.maxSachinChai;
      const completed = current >= 2;
      return {
        current,
        target: 2,
        completed,
        progressLabel: `${Math.min(current, 2)} / 2 chai`,
        progressPct: Math.min(100, Math.round((current / 2) * 100)),
      };
    },
  },
];

const KELU_POOL: DailyMissionDefinition[] = [
  {
    id: 'kelu_bananas_15',
    title: 'Grab 15 Kelu Bananas',
    description: 'Collect 15 Kelu bananas in a single run of Kelu Adventure.',
    bonusKuhh: 150,
    icon: 'sparkles',
    accentHex: '#F5C84B',
    relatedGame: 'kelu-adventure',
    target: 15,
    evaluate: (p) => {
      const current = p.maxKeluBananas;
      const completed = current >= 15;
      return {
        current,
        target: 15,
        completed,
        progressLabel: `${Math.min(current, 15)} / 15 Kelus`,
        progressPct: Math.min(100, Math.round((current / 15) * 100)),
      };
    },
  },
  {
    id: 'kelu_score_180',
    title: 'Score 180 in Kelu',
    description: 'Earn 180+ Kuhh Points in one Kelu Adventure run.',
    bonusKuhh: 165,
    icon: 'star',
    accentHex: '#F5C84B',
    relatedGame: 'kelu-adventure',
    target: 180,
    evaluate: (p) => {
      const current = p.maxKeluKuhh;
      const completed = current >= 180;
      return {
        current,
        target: 180,
        completed,
        progressLabel: `${Math.min(current, 180)} / 180 Kuhh`,
        progressPct: Math.min(100, Math.round((current / 180) * 100)),
      };
    },
  },
  {
    id: 'kelu_combo_5',
    title: 'Hit a 5x Kelu Combo',
    description: 'Chain 5 Kelu bananas in a row without missing.',
    bonusKuhh: 145,
    icon: 'flame',
    accentHex: '#F5C84B',
    relatedGame: 'kelu-adventure',
    target: 5,
    evaluate: (p) => {
      const current = p.maxKeluCombo;
      const completed = current >= 5;
      return {
        current,
        target: 5,
        completed,
        progressLabel: `${Math.min(current, 5)} / 5x combo`,
        progressPct: Math.min(100, Math.round((current / 5) * 100)),
      };
    },
  },
  {
    id: 'kelu_dist_350',
    title: 'Sprint 350m Canopy',
    description: 'Cover 350 meters across the jungle canopy in one run.',
    bonusKuhh: 160,
    icon: 'mountain',
    accentHex: '#F5C84B',
    relatedGame: 'kelu-adventure',
    target: 350,
    evaluate: (p) => {
      const current = p.maxKeluDistance;
      const completed = current >= 350;
      return {
        current,
        target: 350,
        completed,
        progressLabel: `${Math.min(current, 350)} / 350 m`,
        progressPct: Math.min(100, Math.round((current / 350) * 100)),
      };
    },
  },
];

const HANISH_POOL: DailyMissionDefinition[] = [
  {
    id: 'hanish_blooms_8',
    title: 'Harvest 8 Hanish Blooms',
    description: 'Grow and harvest 8 Hanish Blooms in a single run.',
    bonusKuhh: 160,
    icon: 'trees',
    accentHex: '#34D399',
    relatedGame: 'hanish-trees',
    target: 8,
    evaluate: (p) => {
      const current = p.maxHanishBlooms;
      const completed = current >= 8;
      return {
        current,
        target: 8,
        completed,
        progressLabel: `${Math.min(current, 8)} / 8 Blooms`,
        progressPct: Math.min(100, Math.round((current / 8) * 100)),
      };
    },
  },
  {
    id: 'hanish_beetles_8',
    title: 'Swat 8 Atharva Bats',
    description: 'Defend the grove by swatting 8 Atharva bats in one run.',
    bonusKuhh: 150,
    icon: 'bug',
    accentHex: '#34D399',
    relatedGame: 'hanish-trees',
    target: 8,
    evaluate: (p) => {
      const current = p.maxHanishBeetles;
      const completed = current >= 8;
      return {
        current,
        target: 8,
        completed,
        progressLabel: `${Math.min(current, 8)} / 8 Atharvas`,
        progressPct: Math.min(100, Math.round((current / 8) * 100)),
      };
    },
  },
  {
    id: 'hanish_score_200',
    title: 'Score 200 in Hanish Trees',
    description: 'Earn 200+ Kuhh Points in one Hanish Trees run.',
    bonusKuhh: 175,
    icon: 'sun',
    accentHex: '#34D399',
    relatedGame: 'hanish-trees',
    target: 200,
    evaluate: (p) => {
      const current = p.maxHanishKuhh;
      const completed = current >= 200;
      return {
        current,
        target: 200,
        completed,
        progressLabel: `${Math.min(current, 200)} / 200 Kuhh`,
        progressPct: Math.min(100, Math.round((current / 200) * 100)),
      };
    },
  },
  {
    id: 'hanish_waves_2',
    title: 'Survive 2 Grove Waves',
    description: 'Clear 2 full waves in a single Hanish Trees run.',
    bonusKuhh: 170,
    icon: 'shield',
    accentHex: '#34D399',
    relatedGame: 'hanish-trees',
    target: 2,
    evaluate: (p) => {
      const current = p.maxHanishWaves;
      const completed = current >= 2;
      return {
        current,
        target: 2,
        completed,
        progressLabel: `${Math.min(current, 2)} / 2 waves`,
        progressPct: Math.min(100, Math.round((current / 2) * 100)),
      };
    },
  },
];

const BASECAMP_POOL: DailyMissionDefinition[] = [
  {
    id: 'play_each_game',
    title: 'Play Each Game Once',
    description: "Complete at least 1 run in Kelu, Sachin's Drive, and Hanish Trees today.",
    bonusKuhh: 250,
    icon: 'compass',
    accentHex: '#38BDF8',
    target: 3,
    evaluate: (p) => {
      const current = p.gamesPlayedToday.length;
      const completed = current >= 3;
      return {
        current,
        target: 3,
        completed,
        progressLabel: `${current} / 3 games played`,
        progressPct: Math.round((current / 3) * 100),
      };
    },
  },
  {
    id: 'daily_runs_3',
    title: 'Complete 3 Runs Today',
    description: 'Finish 3 expedition runs across any KPSI Adventure games today.',
    bonusKuhh: 200,
    icon: 'flag',
    accentHex: '#F5B73B',
    target: 3,
    evaluate: (p) => {
      const current = p.runsToday;
      const completed = current >= 3;
      return {
        current,
        target: 3,
        completed,
        progressLabel: `${Math.min(current, 3)} / 3 runs`,
        progressPct: Math.min(100, Math.round((current / 3) * 100)),
      };
    },
  },
  {
    id: 'daily_kuhh_400',
    title: 'Stack 400 Kuhh Today',
    description: 'Earn 400 cumulative Kuhh Points from runs today.',
    bonusKuhh: 225,
    icon: 'trophy',
    accentHex: '#F5B73B',
    target: 400,
    evaluate: (p) => {
      const current = p.kuhhEarnedToday;
      const completed = current >= 400;
      return {
        current,
        target: 400,
        completed,
        progressLabel: `${Math.min(current, 400)} / 400 Kuhh`,
        progressPct: Math.min(100, Math.round((current / 400) * 100)),
      };
    },
  },
];

const NEW_ARCADE_POOL: DailyMissionDefinition[] = [
  {
    id: 'modi_chais_10',
    title: 'Serve 10 Modi Chais',
    description: 'Pour 10 piping-hot kulhad chais in one Modi Chaiwala shift.',
    bonusKuhh: 175,
    icon: 'coffee',
    accentHex: '#F59E0B',
    relatedGame: 'modi-chaiwala',
    target: 10,
    evaluate: (p) => {
      const current = p.maxModiCups;
      const completed = current >= 10;
      return {
        current,
        target: 10,
        completed,
        progressLabel: `${Math.min(current, 10)} / 10 chais`,
        progressPct: Math.min(100, Math.round((current / 10) * 100)),
      };
    },
  },
  {
    id: 'atharva_bugs_12',
    title: 'Snatch 12 Pond Bugs',
    description: 'Catch 12 bugs with Atharva Mendhak in a single run.',
    bonusKuhh: 165,
    icon: 'bug',
    accentHex: '#84CC16',
    relatedGame: 'atharva-mendhak',
    target: 12,
    evaluate: (p) => {
      const current = p.maxAtharvaBugs;
      const completed = current >= 12;
      return {
        current,
        target: 12,
        completed,
        progressLabel: `${Math.min(current, 12)} / 12 bugs`,
        progressPct: Math.min(100, Math.round((current / 12) * 100)),
      };
    },
  },
  {
    id: 'rudra_vips_2',
    title: 'Serve 2 Rudra VIP Bells',
    description: 'Catch 2 Golden Cat-Bell VIP orders in one Rudra Maid shift.',
    bonusKuhh: 170,
    icon: 'sparkles',
    accentHex: '#F472B6',
    relatedGame: 'rudra-maid',
    target: 2,
    evaluate: (p) => {
      const current = p.maxRudraVips;
      const completed = current >= 2;
      return {
        current,
        target: 2,
        completed,
        progressLabel: `${Math.min(current, 2)} / 2 VIPs`,
        progressPct: Math.min(100, Math.round((current / 2) * 100)),
      };
    },
  },
  {
    id: 'vivek_reps_20',
    title: 'Pump 15 Barbell Reps',
    description: 'Complete 15 full barbell reps in one Vivek Exercise session.',
    bonusKuhh: 175,
    icon: 'dumbbell',
    accentHex: '#22D3EE',
    relatedGame: 'vivek-exercise',
    target: 15,
    evaluate: (p) => {
      const current = p.maxVivekReps;
      const completed = current >= 15;
      return {
        current,
        target: 15,
        completed,
        progressLabel: `${Math.min(current, 15)} / 15 reps`,
        progressPct: Math.min(100, Math.round((current / 15) * 100)),
      };
    },
  },
  {
    id: 'tanishq_lotus_18',
    title: 'Light 20 Rally Targets',
    description: 'Light up 20 festival targets in one Tanishq Andhbhakt rally.',
    bonusKuhh: 175,
    icon: 'flower',
    accentHex: '#FF6B00',
    relatedGame: 'tanishq-andhbhakt',
    target: 20,
    evaluate: (p) => {
      const current = p.maxTanishqLotuses;
      const completed = current >= 20;
      return {
        current,
        target: 20,
        completed,
        progressLabel: `${Math.min(current, 20)} / 20 lit`,
        progressPct: Math.min(100, Math.round((current / 20) * 100)),
      };
    },
  },
  {
    id: 'spandan_commits_18',
    title: 'Solve 12 Coding Tasks',
    description: 'Solve 12 coding puzzles for Spandan in one Spandan Coder sprint.',
    bonusKuhh: 175,
    icon: 'code',
    accentHex: '#A855F7',
    relatedGame: 'spandan-coder',
    target: 12,
    evaluate: (p) => {
      const current = p.maxSpandanCommits;
      const completed = current >= 12;
      return {
        current,
        target: 12,
        completed,
        progressLabel: `${Math.min(current, 12)} / 12 solved`,
        progressPct: Math.min(100, Math.round((current / 12) * 100)),
      };
    },
  },
];

export function getDailyMissionsForDate(dateKey: string): DailyMissionDefinition[] {
  const seed = getDaySeed(dateKey);
  return [
    NEW_ARCADE_POOL[seed % NEW_ARCADE_POOL.length],
    BASECAMP_POOL[seed % BASECAMP_POOL.length],
    SACHIN_POOL[seed % SACHIN_POOL.length],
    seed % 2 === 0
      ? KELU_POOL[seed % KELU_POOL.length]
      : HANISH_POOL[seed % HANISH_POOL.length],
  ];
}

function parseNum(text: string, regex: RegExp): number {
  const match = text.match(regex);
  if (!match) return 0;
  const n = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function mergeTodayCloudScores(
  local: DailyProgressState,
  playerId: string | null,
  scores: ScoreEntry[],
  dateKey: string,
): DailyProgressState {
  if (!playerId) return local;
  const gamesSet = new Set<GameId>(local.gamesPlayedToday);
  let cloudRuns = 0;
  let cloudKuhh = 0;

  const merged: DailyProgressState = { ...local, gamesPlayedToday: [...local.gamesPlayedToday] };

  for (const s of scores) {
    if (s.playerId !== playerId || !s.createdAt) continue;
    const d = s.createdAt.toDate();
    if (getTodayDateKey(d) !== dateKey) continue;

    cloudRuns += 1;
    cloudKuhh += s.kuhhPoints;
    gamesSet.add(s.gameId);

    if (s.gameId === 'kelu-adventure') {
      merged.maxKeluKuhh = Math.max(merged.maxKeluKuhh, s.kuhhPoints);
      merged.maxKeluBananas = Math.max(merged.maxKeluBananas, parseNum(s.summaryMetric, /([\d,]+)\s*(?:Kelus?|Bananas?)/i));
      merged.maxKeluDistance = Math.max(merged.maxKeluDistance, parseNum(s.summaryMetric, /([\d,]+)\s*m\b/i));
      merged.maxKeluCombo = Math.max(merged.maxKeluCombo, parseNum(s.summaryMetric, /([\d,]+)x\s*Combo/i));
    } else if (s.gameId === 'sachins-drive') {
      merged.maxSachinKuhh = Math.max(merged.maxSachinKuhh, s.kuhhPoints);
      merged.maxSachinKm = Math.max(merged.maxSachinKm, parseNum(s.summaryMetric, /([\d,]+)\s*km/i));
      merged.maxSachinNearMisses = Math.max(
        merged.maxSachinNearMisses,
        parseNum(s.summaryMetric, /([\d,]+)\s*Overtakes?/i),
      );
    } else if (s.gameId === 'hanish-trees') {
      merged.maxHanishKuhh = Math.max(merged.maxHanishKuhh, s.kuhhPoints);
      merged.maxHanishBlooms = Math.max(
        merged.maxHanishBlooms,
        parseNum(s.summaryMetric, /([\d,]+)\s*Hanish\s*Blooms?/i),
      );
      merged.maxHanishBeetles = Math.max(
        merged.maxHanishBeetles,
        parseNum(s.summaryMetric, /([\d,]+)\s*(?:Beetles?|Atharvas?|Bats?)/i),
      );
      const w = parseNum(s.summaryMetric, /Wave\s*([\d,]+)/i);
      merged.maxHanishWaves = Math.max(merged.maxHanishWaves, Math.max(0, w - 1));
    } else if (s.gameId === 'atharva-mendhak') {
      merged.maxAtharvaKuhh = Math.max(merged.maxAtharvaKuhh, s.kuhhPoints);
      merged.maxAtharvaBugs = Math.max(merged.maxAtharvaBugs, parseNum(s.summaryMetric, /([\d,]+)\s*bugs?/i));
    } else if (s.gameId === 'rudra-maid') {
      merged.maxRudraKuhh = Math.max(merged.maxRudraKuhh, s.kuhhPoints);
      merged.maxRudraVips = Math.max(merged.maxRudraVips, parseNum(s.summaryMetric, /([\d,]+)\s*VIPs?/i));
    } else if (s.gameId === 'modi-chaiwala') {
      merged.maxModiKuhh = Math.max(merged.maxModiKuhh, s.kuhhPoints);
      merged.maxModiCups = Math.max(merged.maxModiCups, parseNum(s.summaryMetric, /([\d,]+)\s*chais?/i));
      merged.maxModiClogs = Math.max(merged.maxModiClogs, parseNum(s.summaryMetric, /([\d,]+)\s*clogs?/i));
    } else if (s.gameId === 'vivek-exercise') {
      merged.maxVivekKuhh = Math.max(merged.maxVivekKuhh, s.kuhhPoints);
      merged.maxVivekReps = Math.max(merged.maxVivekReps, parseNum(s.summaryMetric, /([\d,]+)\s*reps?/i));
    } else if (s.gameId === 'tanishq-andhbhakt') {
      merged.maxTanishqKuhh = Math.max(merged.maxTanishqKuhh, s.kuhhPoints);
      merged.maxTanishqLotuses = Math.max(merged.maxTanishqLotuses, parseNum(s.summaryMetric, /([\d,]+)\s*(?:lit|lotus(?:es)?)/i));
    } else if (s.gameId === 'spandan-coder') {
      merged.maxSpandanKuhh = Math.max(merged.maxSpandanKuhh, s.kuhhPoints);
      merged.maxSpandanCommits = Math.max(merged.maxSpandanCommits, parseNum(s.summaryMetric, /([\d,]+)\s*(?:solved|commits?)/i));
    }
  }

  merged.gamesPlayedToday = Array.from(gamesSet);
  merged.runsToday = Math.max(local.runsToday, cloudRuns);
  merged.kuhhEarnedToday = Math.max(local.kuhhEarnedToday, cloudKuhh);
  return merged;
}

export function evaluateDailyMissions(
  player: PlayerProfile | null,
  scores: ScoreEntry[],
  cloudClaimedIds: string[],
  dateKey = getTodayDateKey(),
): EvaluatedDailyMission[] {
  const local = readDailyProgress(player?.playerId ?? null, dateKey);
  const progress = mergeTodayCloudScores(local, player?.playerId ?? null, scores, dateKey);
  const claimedSet = new Set([...progress.claimedIds, ...cloudClaimedIds]);
  const missions = getDailyMissionsForDate(dateKey);

  return missions.map((def) => {
    const res = def.evaluate(progress);
    const claimed = claimedSet.has(def.id);
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      bonusKuhh: def.bonusKuhh,
      icon: def.icon,
      accentHex: def.accentHex,
      relatedGame: def.relatedGame,
      current: res.current,
      target: res.target,
      completed: res.completed || claimed,
      claimed,
      progressLabel: claimed ? 'Claimed' : res.progressLabel,
      progressPct: res.completed || claimed ? 100 : res.progressPct,
    };
  });
}

export function markMissionClaimedLocal(
  playerId: string,
  missionId: string,
  dateKey = getTodayDateKey(),
): void {
  const current = readDailyProgress(playerId, dateKey);
  if (!current.claimedIds.includes(missionId)) {
    current.claimedIds = [...current.claimedIds, missionId];
    writeDailyProgress(playerId, current);
  }
}

/**
 * Updates today's Daily Mission ledger after a completed run and returns
 * any missions that were newly completed on this run (ready to claim).
 */
export function recordDailyMissionRun(
  playerId: string,
  run: RunResult,
  dateKey = getTodayDateKey(),
): DailyMissionDefinition[] {
  const before = readDailyProgress(playerId, dateKey);
  const missions = getDailyMissionsForDate(dateKey);
  const completedBefore = new Set(
    missions.filter((m) => m.evaluate(before).completed || before.claimedIds.includes(m.id)).map((m) => m.id),
  );

  const next: DailyProgressState = {
    ...before,
    runsToday: before.runsToday + 1,
    kuhhEarnedToday: before.kuhhEarnedToday + Math.max(0, Math.round(run.kuhhPoints)),
    gamesPlayedToday: before.gamesPlayedToday.includes(run.gameId)
      ? before.gamesPlayedToday
      : [...before.gamesPlayedToday, run.gameId],
  };

  if (run.gameId === 'kelu-adventure') {
    const bananas = run.metrics?.bananas ?? parseNum(run.summaryMetric, /([\d,]+)\s*(?:Kelus?|Bananas?)/i);
    const distance = run.metrics?.distanceMeters ?? parseNum(run.summaryMetric, /([\d,]+)\s*m\b/i);
    const combo = run.metrics?.maxCombo ?? parseNum(run.summaryMetric, /([\d,]+)x\s*Combo/i);
    next.maxKeluKuhh = Math.max(next.maxKeluKuhh, run.kuhhPoints);
    next.maxKeluBananas = Math.max(next.maxKeluBananas, bananas);
    next.maxKeluDistance = Math.max(next.maxKeluDistance, distance);
    next.maxKeluCombo = Math.max(next.maxKeluCombo, combo);
  } else if (run.gameId === 'sachins-drive') {
    const km = run.metrics?.distanceKm ?? parseNum(run.summaryMetric, /([\d,]+)\s*km/i);
    const nearMisses =
      run.metrics?.nearMisses ?? parseNum(run.summaryMetric, /([\d,]+)\s*Overtakes?/i);
    const chai = run.metrics?.chaiBoosts ?? 0;
    next.maxSachinKuhh = Math.max(next.maxSachinKuhh, run.kuhhPoints);
    next.maxSachinKm = Math.max(next.maxSachinKm, km);
    next.maxSachinNearMisses = Math.max(next.maxSachinNearMisses, nearMisses);
    next.maxSachinChai = Math.max(next.maxSachinChai, chai);
  } else if (run.gameId === 'hanish-trees') {
    const blooms =
      run.metrics?.blooms ?? parseNum(run.summaryMetric, /([\d,]+)\s*Hanish\s*Blooms?/i);
    const beetles =
      run.metrics?.beetlesSwatted ?? parseNum(run.summaryMetric, /([\d,]+)\s*(?:Beetles?|Atharvas?|Bats?)/i);
    const waveNum = parseNum(run.summaryMetric, /Wave\s*([\d,]+)/i);
    const waves = run.metrics?.wavesCleared ?? Math.max(0, waveNum - 1);
    next.maxHanishKuhh = Math.max(next.maxHanishKuhh, run.kuhhPoints);
    next.maxHanishBlooms = Math.max(next.maxHanishBlooms, blooms);
    next.maxHanishBeetles = Math.max(next.maxHanishBeetles, beetles);
    next.maxHanishWaves = Math.max(next.maxHanishWaves, waves);
  } else if (run.gameId === 'atharva-mendhak') {
    next.maxAtharvaKuhh = Math.max(next.maxAtharvaKuhh, run.kuhhPoints);
    next.maxAtharvaBugs = Math.max(
      next.maxAtharvaBugs,
      run.metrics?.bugs ?? parseNum(run.summaryMetric, /([\d,]+)\s*bugs?/i),
    );
  } else if (run.gameId === 'rudra-maid') {
    next.maxRudraKuhh = Math.max(next.maxRudraKuhh, run.kuhhPoints);
    next.maxRudraVips = Math.max(
      next.maxRudraVips,
      run.metrics?.vipServed ?? parseNum(run.summaryMetric, /([\d,]+)\s*VIPs?/i),
    );
  } else if (run.gameId === 'modi-chaiwala') {
    next.maxModiKuhh = Math.max(next.maxModiKuhh, run.kuhhPoints);
    next.maxModiCups = Math.max(
      next.maxModiCups,
      run.metrics?.cupsServed ?? parseNum(run.summaryMetric, /([\d,]+)\s*chais?/i),
    );
    next.maxModiClogs = Math.max(
      next.maxModiClogs,
      run.metrics?.clogsCleared ?? parseNum(run.summaryMetric, /([\d,]+)\s*clogs?/i),
    );
  } else if (run.gameId === 'vivek-exercise') {
    next.maxVivekKuhh = Math.max(next.maxVivekKuhh, run.kuhhPoints);
    next.maxVivekReps = Math.max(
      next.maxVivekReps,
      run.metrics?.reps ?? parseNum(run.summaryMetric, /([\d,]+)\s*reps?/i),
    );
  } else if (run.gameId === 'tanishq-andhbhakt') {
    next.maxTanishqKuhh = Math.max(next.maxTanishqKuhh, run.kuhhPoints);
    next.maxTanishqLotuses = Math.max(
      next.maxTanishqLotuses,
      run.metrics?.targetsLit ?? parseNum(run.summaryMetric, /([\d,]+)\s*(?:lit|lotus(?:es)?)/i),
    );
  } else if (run.gameId === 'spandan-coder') {
    next.maxSpandanKuhh = Math.max(next.maxSpandanKuhh, run.kuhhPoints);
    next.maxSpandanCommits = Math.max(
      next.maxSpandanCommits,
      run.metrics?.tasksSolved ?? parseNum(run.summaryMetric, /([\d,]+)\s*(?:solved|commits?)/i),
    );
  }

  writeDailyProgress(playerId, next);
  recordDailyStreak(playerId, dateKey);

  return missions.filter((m) => !completedBefore.has(m.id) && m.evaluate(next).completed);
}

export interface DailyStreakInfo {
  currentStreak: number;
  bestStreak: number;
  lastActiveDateKey: string;
}

const STREAK_PREFIX = 'kpsi_daily_streak_v1_';

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) - 1);
  return getTodayDateKey(dt);
}

export function getDailyStreakInfo(playerId: string | null): DailyStreakInfo {
  if (!playerId || typeof window === 'undefined') {
    return { currentStreak: 0, bestStreak: 0, lastActiveDateKey: '' };
  }
  try {
    const raw = window.localStorage.getItem(`${STREAK_PREFIX}${playerId}`);
    if (!raw) return { currentStreak: 0, bestStreak: 0, lastActiveDateKey: '' };
    const parsed = JSON.parse(raw) as Partial<DailyStreakInfo>;
    const today = getTodayDateKey();
    const yesterday = getPreviousDateKey(today);
    const last = typeof parsed.lastActiveDateKey === 'string' ? parsed.lastActiveDateKey : '';
    const rawCurrent = safeNum(parsed.currentStreak);
    const active = last === today || last === yesterday ? rawCurrent : 0;
    return {
      currentStreak: active,
      bestStreak: Math.max(active, safeNum(parsed.bestStreak)),
      lastActiveDateKey: last,
    };
  } catch {
    return { currentStreak: 0, bestStreak: 0, lastActiveDateKey: '' };
  }
}

export function recordDailyStreak(playerId: string, dateKey = getTodayDateKey()): DailyStreakInfo {
  const prev = getDailyStreakInfo(playerId);
  if (prev.lastActiveDateKey === dateKey) return prev;
  const yesterday = getPreviousDateKey(dateKey);
  const nextCurrent = prev.lastActiveDateKey === yesterday ? prev.currentStreak + 1 : 1;
  const next: DailyStreakInfo = {
    currentStreak: nextCurrent,
    bestStreak: Math.max(prev.bestStreak, nextCurrent),
    lastActiveDateKey: dateKey,
  };
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`${STREAK_PREFIX}${playerId}`, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}
