import type { GameId, RunResult } from '../games/markingSchemes';
import type { PlayerProfile, ScoreEntry } from './leaderboardService';

export type AchievementId = string;
export type AchievementCategory = 'general' | GameId;
export type AchievementTab = 'all' | GameId;
export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'mythic';

export type AchievementIconId =
  | 'flag'
  | 'car'
  | 'mappin'
  | 'sparkles'
  | 'trees'
  | 'compass'
  | 'award'
  | 'crown'
  | 'zap'
  | 'flame'
  | 'trophy'
  | 'shield'
  | 'star'
  | 'target'
  | 'wind'
  | 'coffee'
  | 'bug'
  | 'sun'
  | 'medal'
  | 'mountain'
  | 'gauge'
  | 'gem'
  | 'leaf'
  | 'rocket'
  | 'dumbbell'
  | 'flower'
  | 'code';

export interface AchievementTabOption {
  id: AchievementTab;
  label: string;
  accentHex: string;
}

export const ACHIEVEMENT_TABS: AchievementTabOption[] = [
  { id: 'all', label: 'All', accentHex: '#F5B73B' },
  { id: 'kelu-adventure', label: 'Kelu', accentHex: '#F5C84B' },
  { id: 'sachins-drive', label: 'Sachin', accentHex: '#FF9F43' },
  { id: 'hanish-trees', label: 'Hanish', accentHex: '#34D399' },
  { id: 'atharva-mendhak', label: 'Atharva', accentHex: '#84CC16' },
  { id: 'rudra-maid', label: 'Rudra', accentHex: '#F472B6' },
  { id: 'modi-chaiwala', label: 'Modi', accentHex: '#F59E0B' },
  { id: 'vivek-exercise', label: 'Vivek', accentHex: '#22D3EE' },
  { id: 'tanishq-andhbhakt', label: 'Tanishq', accentHex: '#FF6B00' },
  { id: 'spandan-coder', label: 'Spandan', accentHex: '#A855F7' },
];

export const TIER_META: Record<
  AchievementTier,
  { label: string; colorHex: string; ringHex: string }
> = {
  bronze: { label: 'Bronze', colorHex: '#CD8B52', ringHex: 'rgba(205, 139, 82, 0.45)' },
  silver: { label: 'Silver', colorHex: '#CBD5E1', ringHex: 'rgba(203, 213, 225, 0.45)' },
  gold: { label: 'Gold', colorHex: '#F5B73B', ringHex: 'rgba(245, 183, 59, 0.55)' },
  platinum: { label: 'Platinum', colorHex: '#38BDF8', ringHex: 'rgba(56, 189, 248, 0.55)' },
  mythic: { label: 'Mythic', colorHex: '#C084FC', ringHex: 'rgba(192, 132, 252, 0.6)' },
};

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  shortLabel: string;
  description: string;
  icon: AchievementIconId;
  accentHex: string;
  category: AchievementCategory;
  tier: AchievementTier;
  relatedGame?: GameId;
  evaluate: (ctx: EvaluationContext) => {
    conditionMet: boolean;
    progressLabel: string;
    progressPct: number;
  };
}

export interface EvaluatedAchievement {
  id: AchievementId;
  title: string;
  shortLabel: string;
  description: string;
  icon: AchievementIconId;
  accentHex: string;
  category: AchievementCategory;
  tier: AchievementTier;
  relatedGame?: GameId;
  unlocked: boolean;
  progressLabel: string;
  progressPct: number;
}

interface StoredAchievementRecord {
  unlockedIds: AchievementId[];
  // Kelu single-run bests & cumulative totals
  maxKeluBananas: number;
  totalKeluBananas: number;
  maxKeluDistance: number;
  totalKeluDistance: number;
  maxKeluCombo: number;
  maxKeluDashes: number;
  totalKeluDashes: number;
  totalKeluRuns: number;
  // Sachin single-run bests & cumulative totals
  maxSachinKm: number;
  totalSachinKm: number;
  maxSachinNearMisses: number;
  totalSachinNearMisses: number;
  maxSachinChai: number;
  totalSachinChai: number;
  totalChandigarhArrivals: number;
  totalSachinRuns: number;
  // Hanish single-run bests & cumulative totals
  maxHanishBlooms: number;
  totalHanishBlooms: number;
  maxHanishCombo: number;
  maxHanishBeetles: number;
  totalHanishBeetles: number;
  maxHanishWaves: number;
  totalHanishWaves: number;
  totalHanishRuns: number;
  // Atharva Mendhak bests
  maxAtharvaBugs: number;
  maxAtharvaDragonflies: number;
  maxAtharvaPads: number;
  maxAtharvaCombo: number;
  totalAtharvaRuns: number;
  // Rudra Maid bests
  maxRudraTips: number;
  maxRudraVips: number;
  maxRudraUpgrades: number;
  maxRudraFevers: number;
  totalRudraRuns: number;
  // Modi Chaiwala bests
  maxModiCups: number;
  maxModiMasala: number;
  maxModiClogs: number;
  maxModiWaves: number;
  totalModiRuns: number;
  // Vivek Exercise bests
  maxVivekReps: number;
  maxVivekPerfects: number;
  maxVivekJunk: number;
  maxVivekSets: number;
  totalVivekRuns: number;
  // Tanishq Andhbhakt bests
  maxTanishqLotuses: number;
  maxTanishqGolden: number;
  maxTanishqDrones: number;
  maxTanishqSupernovas: number;
  totalTanishqRuns: number;
  // Spandan Coder bests
  maxSpandanCommits: number;
  maxSpandanBugs: number;
  maxSpandanFeatures: number;
  maxSpandanFlows: number;
  totalSpandanRuns: number;
}

interface EvaluationContext {
  player: PlayerProfile | null;
  globalRank: number | null;
  stats: StoredAchievementRecord;
  distinctGamesPlayed: number;
  unlockedNonMetaCount: number;
}

const STORAGE_V1_PREFIX = 'kpsi_achievements_v1_';
const STORAGE_V2_PREFIX = 'kpsi_achievements_v2_';

function createEmptyRecord(): StoredAchievementRecord {
  return {
    unlockedIds: [],
    maxKeluBananas: 0,
    totalKeluBananas: 0,
    maxKeluDistance: 0,
    totalKeluDistance: 0,
    maxKeluCombo: 0,
    maxKeluDashes: 0,
    totalKeluDashes: 0,
    totalKeluRuns: 0,
    maxSachinKm: 0,
    totalSachinKm: 0,
    maxSachinNearMisses: 0,
    totalSachinNearMisses: 0,
    maxSachinChai: 0,
    totalSachinChai: 0,
    totalChandigarhArrivals: 0,
    totalSachinRuns: 0,
    maxHanishBlooms: 0,
    totalHanishBlooms: 0,
    maxHanishCombo: 0,
    maxHanishBeetles: 0,
    totalHanishBeetles: 0,
    maxHanishWaves: 0,
    totalHanishWaves: 0,
    totalHanishRuns: 0,
    maxAtharvaBugs: 0,
    maxAtharvaDragonflies: 0,
    maxAtharvaPads: 0,
    maxAtharvaCombo: 0,
    totalAtharvaRuns: 0,
    maxRudraTips: 0,
    maxRudraVips: 0,
    maxRudraUpgrades: 0,
    maxRudraFevers: 0,
    totalRudraRuns: 0,
    maxModiCups: 0,
    maxModiMasala: 0,
    maxModiClogs: 0,
    maxModiWaves: 0,
    totalModiRuns: 0,
    maxVivekReps: 0,
    maxVivekPerfects: 0,
    maxVivekJunk: 0,
    maxVivekSets: 0,
    totalVivekRuns: 0,
    maxTanishqLotuses: 0,
    maxTanishqGolden: 0,
    maxTanishqDrones: 0,
    maxTanishqSupernovas: 0,
    totalTanishqRuns: 0,
    maxSpandanCommits: 0,
    maxSpandanBugs: 0,
    maxSpandanFeatures: 0,
    maxSpandanFlows: 0,
    totalSpandanRuns: 0,
  };
}

function num(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
}

function readStoredRecord(playerId: string | null): StoredAchievementRecord {
  const empty = createEmptyRecord();
  if (!playerId || typeof window === 'undefined') return empty;
  try {
    const rawV2 = window.localStorage.getItem(`${STORAGE_V2_PREFIX}${playerId}`);
    if (rawV2) {
      const p = JSON.parse(rawV2) as Partial<StoredAchievementRecord>;
      return {
        unlockedIds: Array.isArray(p.unlockedIds) ? p.unlockedIds.filter((x): x is string => typeof x === 'string') : [],
        maxKeluBananas: num(p.maxKeluBananas),
        totalKeluBananas: num(p.totalKeluBananas),
        maxKeluDistance: num(p.maxKeluDistance),
        totalKeluDistance: num(p.totalKeluDistance),
        maxKeluCombo: num(p.maxKeluCombo),
        maxKeluDashes: num(p.maxKeluDashes),
        totalKeluDashes: num(p.totalKeluDashes),
        totalKeluRuns: num(p.totalKeluRuns),
        maxSachinKm: num(p.maxSachinKm),
        totalSachinKm: num(p.totalSachinKm),
        maxSachinNearMisses: num(p.maxSachinNearMisses),
        totalSachinNearMisses: num(p.totalSachinNearMisses),
        maxSachinChai: num(p.maxSachinChai),
        totalSachinChai: num(p.totalSachinChai),
        totalChandigarhArrivals: num(p.totalChandigarhArrivals),
        totalSachinRuns: num(p.totalSachinRuns),
        maxHanishBlooms: num(p.maxHanishBlooms),
        totalHanishBlooms: num(p.totalHanishBlooms),
        maxHanishCombo: num(p.maxHanishCombo),
        maxHanishBeetles: num(p.maxHanishBeetles),
        totalHanishBeetles: num(p.totalHanishBeetles),
        maxHanishWaves: num(p.maxHanishWaves),
        totalHanishWaves: num(p.totalHanishWaves),
        totalHanishRuns: num(p.totalHanishRuns),
        maxAtharvaBugs: num(p.maxAtharvaBugs),
        maxAtharvaDragonflies: num(p.maxAtharvaDragonflies),
        maxAtharvaPads: num(p.maxAtharvaPads),
        maxAtharvaCombo: num(p.maxAtharvaCombo),
        totalAtharvaRuns: num(p.totalAtharvaRuns),
        maxRudraTips: num(p.maxRudraTips),
        maxRudraVips: num(p.maxRudraVips),
        maxRudraUpgrades: num(p.maxRudraUpgrades),
        maxRudraFevers: num(p.maxRudraFevers),
        totalRudraRuns: num(p.totalRudraRuns),
        maxModiCups: num(p.maxModiCups),
        maxModiMasala: num(p.maxModiMasala),
        maxModiClogs: num(p.maxModiClogs),
        maxModiWaves: num(p.maxModiWaves),
        totalModiRuns: num(p.totalModiRuns),
        maxVivekReps: num(p.maxVivekReps),
        maxVivekPerfects: num(p.maxVivekPerfects),
        maxVivekJunk: num(p.maxVivekJunk),
        maxVivekSets: num(p.maxVivekSets),
        totalVivekRuns: num(p.totalVivekRuns),
        maxTanishqLotuses: num(p.maxTanishqLotuses),
        maxTanishqGolden: num(p.maxTanishqGolden),
        maxTanishqDrones: num(p.maxTanishqDrones),
        maxTanishqSupernovas: num(p.maxTanishqSupernovas),
        totalTanishqRuns: num(p.totalTanishqRuns),
        maxSpandanCommits: num(p.maxSpandanCommits),
        maxSpandanBugs: num(p.maxSpandanBugs),
        maxSpandanFeatures: num(p.maxSpandanFeatures),
        maxSpandanFlows: num(p.maxSpandanFlows),
        totalSpandanRuns: num(p.totalSpandanRuns),
      };
    }

    // Migrate from v1 storage if present
    const rawV1 = window.localStorage.getItem(`${STORAGE_V1_PREFIX}${playerId}`);
    if (rawV1) {
      const p1 = JSON.parse(rawV1) as {
        unlockedIds?: string[];
        maxSachinKm?: number;
        maxKeluBananas?: number;
        maxHanishBlooms?: number;
      };
      return {
        ...empty,
        unlockedIds: Array.isArray(p1.unlockedIds) ? p1.unlockedIds : [],
        maxSachinKm: num(p1.maxSachinKm),
        totalSachinKm: num(p1.maxSachinKm),
        maxKeluBananas: num(p1.maxKeluBananas),
        totalKeluBananas: num(p1.maxKeluBananas),
        maxHanishBlooms: num(p1.maxHanishBlooms),
        totalHanishBlooms: num(p1.maxHanishBlooms),
      };
    }

    return empty;
  } catch {
    return empty;
  }
}

function writeStoredRecord(playerId: string, record: StoredAchievementRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_V2_PREFIX}${playerId}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

// --- Metric Parsers (fallback for historical cloud ScoreEntries) ---
function parseNumMatch(text: string, regex: RegExp): number {
  const match = text.match(regex);
  if (!match) return 0;
  const parsed = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseKeluFromSummary(summaryMetric: string) {
  return {
    bananas: parseNumMatch(summaryMetric, /([\d,]+)\s*(?:Kelus?|Bananas?)/i),
    distanceMeters: parseNumMatch(summaryMetric, /([\d,]+)\s*m\b/i),
    maxCombo: parseNumMatch(summaryMetric, /([\d,]+)x\s*Combo/i),
    dashes: 0,
  };
}

function parseSachinFromSummary(summaryMetric: string) {
  const distanceKm = parseNumMatch(summaryMetric, /([\d,]+)\s*km/i);
  const nearMisses = parseNumMatch(summaryMetric, /([\d,]+)\s*Overtakes?/i);
  const reachedChandigarh =
    (/chandigarh/i.test(summaryMetric) && distanceKm >= 1400) || distanceKm >= 1420 ? 1 : 0;
  return {
    distanceKm,
    nearMisses,
    chaiBoosts: 0,
    reachedChandigarh,
  };
}

function parseHanishFromSummary(summaryMetric: string) {
  const blooms = parseNumMatch(summaryMetric, /([\d,]+)\s*Hanish\s*Blooms?/i);
  const beetlesSwatted = parseNumMatch(summaryMetric, /([\d,]+)\s*(?:Beetles?|Atharvas?|Bats?)/i);
  const waveNum = parseNumMatch(summaryMetric, /Wave\s*([\d,]+)/i);
  const wavesCleared = Math.max(0, waveNum - 1);
  return {
    blooms,
    beetlesSwatted,
    maxCombo: 0,
    wavesCleared,
  };
}

function extractCloudStats(playerId: string | null, scores: ScoreEntry[]): StoredAchievementRecord {
  const acc = createEmptyRecord();
  if (!playerId) return acc;

  for (const entry of scores) {
    if (entry.playerId !== playerId) continue;

    if (entry.gameId === 'kelu-adventure') {
      const m = parseKeluFromSummary(entry.summaryMetric);
      acc.totalKeluRuns += 1;
      acc.maxKeluBananas = Math.max(acc.maxKeluBananas, m.bananas);
      acc.totalKeluBananas += m.bananas;
      acc.maxKeluDistance = Math.max(acc.maxKeluDistance, m.distanceMeters);
      acc.totalKeluDistance += m.distanceMeters;
      acc.maxKeluCombo = Math.max(acc.maxKeluCombo, m.maxCombo);
    } else if (entry.gameId === 'sachins-drive') {
      const m = parseSachinFromSummary(entry.summaryMetric);
      acc.totalSachinRuns += 1;
      acc.maxSachinKm = Math.max(acc.maxSachinKm, m.distanceKm);
      acc.totalSachinKm += m.distanceKm;
      acc.maxSachinNearMisses = Math.max(acc.maxSachinNearMisses, m.nearMisses);
      acc.totalSachinNearMisses += m.nearMisses;
      acc.totalChandigarhArrivals += m.reachedChandigarh;
    } else if (entry.gameId === 'hanish-trees') {
      const m = parseHanishFromSummary(entry.summaryMetric);
      acc.totalHanishRuns += 1;
      acc.maxHanishBlooms = Math.max(acc.maxHanishBlooms, m.blooms);
      acc.totalHanishBlooms += m.blooms;
      acc.maxHanishBeetles = Math.max(acc.maxHanishBeetles, m.beetlesSwatted);
      acc.totalHanishBeetles += m.beetlesSwatted;
      acc.maxHanishWaves = Math.max(acc.maxHanishWaves, m.wavesCleared);
      acc.totalHanishWaves += m.wavesCleared;
    } else if (entry.gameId === 'atharva-mendhak') {
      acc.totalAtharvaRuns += 1;
      acc.maxAtharvaBugs = Math.max(acc.maxAtharvaBugs, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*bugs?/i));
      acc.maxAtharvaPads = Math.max(acc.maxAtharvaPads, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*pads?/i));
      acc.maxAtharvaCombo = Math.max(acc.maxAtharvaCombo, parseNumMatch(entry.summaryMetric, /([\d,]+)x\s*combo/i));
    } else if (entry.gameId === 'rudra-maid') {
      acc.totalRudraRuns += 1;
      acc.maxRudraTips = Math.max(acc.maxRudraTips, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*tips?/i));
      acc.maxRudraVips = Math.max(acc.maxRudraVips, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*VIPs?/i));
      acc.maxRudraUpgrades = Math.max(acc.maxRudraUpgrades, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*upgrades?/i));
    } else if (entry.gameId === 'modi-chaiwala') {
      acc.totalModiRuns += 1;
      acc.maxModiCups = Math.max(acc.maxModiCups, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*chais?/i));
      acc.maxModiClogs = Math.max(acc.maxModiClogs, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*clogs?/i));
    } else if (entry.gameId === 'vivek-exercise') {
      acc.totalVivekRuns += 1;
      acc.maxVivekReps = Math.max(acc.maxVivekReps, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*reps?/i));
      acc.maxVivekSets = Math.max(acc.maxVivekSets, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*sets?/i));
      acc.maxVivekJunk = Math.max(acc.maxVivekJunk, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*whey/i));
    } else if (entry.gameId === 'tanishq-andhbhakt') {
      acc.totalTanishqRuns += 1;
      acc.maxTanishqLotuses = Math.max(acc.maxTanishqLotuses, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*(?:lit|lotus(?:es)?)/i));
      acc.maxTanishqDrones = Math.max(acc.maxTanishqDrones, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*waves?/i));
    } else if (entry.gameId === 'spandan-coder') {
      acc.totalSpandanRuns += 1;
      acc.maxSpandanCommits = Math.max(acc.maxSpandanCommits, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*(?:solved|commits?)/i));
      acc.maxSpandanBugs = Math.max(acc.maxSpandanBugs, parseNumMatch(entry.summaryMetric, /([\d,]+)\s*bugs?/i));
      acc.maxSpandanFeatures = Math.max(acc.maxSpandanFeatures, parseNumMatch(entry.summaryMetric, /v([\d,]+)\.0/i));
    }
  }

  return acc;
}

function mergeRecords(
  stored: StoredAchievementRecord,
  cloud: StoredAchievementRecord,
): StoredAchievementRecord {
  return {
    unlockedIds: stored.unlockedIds,
    maxKeluBananas: Math.max(stored.maxKeluBananas, cloud.maxKeluBananas),
    totalKeluBananas: Math.max(stored.totalKeluBananas, cloud.totalKeluBananas),
    maxKeluDistance: Math.max(stored.maxKeluDistance, cloud.maxKeluDistance),
    totalKeluDistance: Math.max(stored.totalKeluDistance, cloud.totalKeluDistance),
    maxKeluCombo: Math.max(stored.maxKeluCombo, cloud.maxKeluCombo),
    maxKeluDashes: Math.max(stored.maxKeluDashes, cloud.maxKeluDashes),
    totalKeluDashes: Math.max(stored.totalKeluDashes, cloud.totalKeluDashes),
    totalKeluRuns: Math.max(stored.totalKeluRuns, cloud.totalKeluRuns),
    maxSachinKm: Math.max(stored.maxSachinKm, cloud.maxSachinKm),
    totalSachinKm: Math.max(stored.totalSachinKm, cloud.totalSachinKm),
    maxSachinNearMisses: Math.max(stored.maxSachinNearMisses, cloud.maxSachinNearMisses),
    totalSachinNearMisses: Math.max(stored.totalSachinNearMisses, cloud.totalSachinNearMisses),
    maxSachinChai: Math.max(stored.maxSachinChai, cloud.maxSachinChai),
    totalSachinChai: Math.max(stored.totalSachinChai, cloud.totalSachinChai),
    totalChandigarhArrivals: Math.max(stored.totalChandigarhArrivals, cloud.totalChandigarhArrivals),
    totalSachinRuns: Math.max(stored.totalSachinRuns, cloud.totalSachinRuns),
    maxHanishBlooms: Math.max(stored.maxHanishBlooms, cloud.maxHanishBlooms),
    totalHanishBlooms: Math.max(stored.totalHanishBlooms, cloud.totalHanishBlooms),
    maxHanishCombo: Math.max(stored.maxHanishCombo, cloud.maxHanishCombo),
    maxHanishBeetles: Math.max(stored.maxHanishBeetles, cloud.maxHanishBeetles),
    totalHanishBeetles: Math.max(stored.totalHanishBeetles, cloud.totalHanishBeetles),
    maxHanishWaves: Math.max(stored.maxHanishWaves, cloud.maxHanishWaves),
    totalHanishWaves: Math.max(stored.totalHanishWaves, cloud.totalHanishWaves),
    totalHanishRuns: Math.max(stored.totalHanishRuns, cloud.totalHanishRuns),
    maxAtharvaBugs: Math.max(stored.maxAtharvaBugs, cloud.maxAtharvaBugs),
    maxAtharvaDragonflies: Math.max(stored.maxAtharvaDragonflies, cloud.maxAtharvaDragonflies),
    maxAtharvaPads: Math.max(stored.maxAtharvaPads, cloud.maxAtharvaPads),
    maxAtharvaCombo: Math.max(stored.maxAtharvaCombo, cloud.maxAtharvaCombo),
    totalAtharvaRuns: Math.max(stored.totalAtharvaRuns, cloud.totalAtharvaRuns),
    maxRudraTips: Math.max(stored.maxRudraTips, cloud.maxRudraTips),
    maxRudraVips: Math.max(stored.maxRudraVips, cloud.maxRudraVips),
    maxRudraUpgrades: Math.max(stored.maxRudraUpgrades, cloud.maxRudraUpgrades),
    maxRudraFevers: Math.max(stored.maxRudraFevers, cloud.maxRudraFevers),
    totalRudraRuns: Math.max(stored.totalRudraRuns, cloud.totalRudraRuns),
    maxModiCups: Math.max(stored.maxModiCups, cloud.maxModiCups),
    maxModiMasala: Math.max(stored.maxModiMasala, cloud.maxModiMasala),
    maxModiClogs: Math.max(stored.maxModiClogs, cloud.maxModiClogs),
    maxModiWaves: Math.max(stored.maxModiWaves, cloud.maxModiWaves),
    totalModiRuns: Math.max(stored.totalModiRuns, cloud.totalModiRuns),
    maxVivekReps: Math.max(stored.maxVivekReps, cloud.maxVivekReps),
    maxVivekPerfects: Math.max(stored.maxVivekPerfects, cloud.maxVivekPerfects),
    maxVivekJunk: Math.max(stored.maxVivekJunk, cloud.maxVivekJunk),
    maxVivekSets: Math.max(stored.maxVivekSets, cloud.maxVivekSets),
    totalVivekRuns: Math.max(stored.totalVivekRuns, cloud.totalVivekRuns),
    maxTanishqLotuses: Math.max(stored.maxTanishqLotuses, cloud.maxTanishqLotuses),
    maxTanishqGolden: Math.max(stored.maxTanishqGolden, cloud.maxTanishqGolden),
    maxTanishqDrones: Math.max(stored.maxTanishqDrones, cloud.maxTanishqDrones),
    maxTanishqSupernovas: Math.max(stored.maxTanishqSupernovas, cloud.maxTanishqSupernovas),
    totalTanishqRuns: Math.max(stored.totalTanishqRuns, cloud.totalTanishqRuns),
    maxSpandanCommits: Math.max(stored.maxSpandanCommits, cloud.maxSpandanCommits),
    maxSpandanBugs: Math.max(stored.maxSpandanBugs, cloud.maxSpandanBugs),
    maxSpandanFeatures: Math.max(stored.maxSpandanFeatures, cloud.maxSpandanFeatures),
    maxSpandanFlows: Math.max(stored.maxSpandanFlows, cloud.maxSpandanFlows),
    totalSpandanRuns: Math.max(stored.totalSpandanRuns, cloud.totalSpandanRuns),
  };
}

// --- Threshold Badge Helper ---
interface ThresholdSpec {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  icon: AchievementIconId;
  tier: AchievementTier;
  target: number;
  unit: string;
  accentHex?: string;
}

function makeThresholdBadges(
  category: AchievementCategory,
  defaultAccentHex: string,
  getter: (ctx: EvaluationContext) => number,
  specs: ThresholdSpec[],
  options?: {
    recordSuffix?: string;
    altCondition?: (ctx: EvaluationContext, target: number) => boolean;
  },
): AchievementDefinition[] {
  const relatedGame = category === 'general' ? undefined : category;
  return specs.map((spec) => ({
    id: spec.id,
    title: spec.title,
    shortLabel: spec.shortLabel,
    description: spec.description,
    icon: spec.icon,
    accentHex: spec.accentHex ?? defaultAccentHex,
    category,
    tier: spec.tier,
    relatedGame,
    evaluate: (ctx) => {
      const value = getter(ctx);
      const conditionMet =
        value >= spec.target || (options?.altCondition ? options.altCondition(ctx, spec.target) : false);
      const progressPct = conditionMet
        ? 100
        : Math.min(99, Math.round((value / Math.max(1, spec.target)) * 100));
      const unitStr = spec.unit ? ` ${spec.unit}` : '';
      const progressLabel = conditionMet
        ? value > 0
          ? `${value.toLocaleString()}${unitStr}${options?.recordSuffix ? ` ${options.recordSuffix}` : ''}`
          : 'Unlocked'
        : `${value.toLocaleString()} / ${spec.target.toLocaleString()}${unitStr}`;
      return { conditionMet, progressLabel, progressPct };
    },
  }));
}

// ============================================================================
// 1. GENERAL / BASECAMP ACHIEVEMENTS (20 Badges)
// ============================================================================
const GENERAL_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'general',
    '#F5B73B',
    (ctx) => Math.max(ctx.player?.gamesPlayed ?? 0, (ctx.player?.totalKuhhPoints ?? 0) > 0 ? 1 : 0),
    [
      { id: 'first-win', title: 'First Win', shortLabel: '1st Run', description: 'Complete your first KPSI Adventure expedition run.', icon: 'flag', tier: 'bronze', target: 1, unit: 'run' },
      { id: 'runs-5', title: 'Basecamp Regular', shortLabel: '5 Runs', description: 'Complete 5 total expedition runs across any games.', icon: 'compass', tier: 'bronze', target: 5, unit: 'runs' },
      { id: 'runs-15', title: 'Seasoned Scout', shortLabel: '15 Runs', description: 'Complete 15 total expedition runs across Basecamp.', icon: 'compass', tier: 'silver', target: 15, unit: 'runs' },
      { id: 'runs-30', title: 'Expedition Veteran', shortLabel: '30 Runs', description: 'Complete 30 total expedition runs.', icon: 'medal', tier: 'gold', target: 30, unit: 'runs' },
      { id: 'runs-60', title: 'Relentless Voyager', shortLabel: '60 Runs', description: 'Complete 60 total expedition runs.', icon: 'flame', tier: 'platinum', target: 60, unit: 'runs' },
      { id: 'runs-100', title: 'Centurion Explorer', shortLabel: '100 Runs', description: 'Complete 100 total expedition runs in KPSI Adventure.', icon: 'crown', tier: 'mythic', target: 100, unit: 'runs' },
    ],
  ),
  {
    id: 'all-rounder',
    title: 'All-Rounder',
    shortLabel: '3 Games',
    description: 'Record a score in at least three playable expeditions.',
    icon: 'compass',
    accentHex: '#38BDF8',
    category: 'general',
    tier: 'silver',
    evaluate: (ctx) => {
      const n = ctx.distinctGamesPlayed;
      return {
        conditionMet: n >= 3,
        progressLabel: `${n} / 3 expeditions`,
        progressPct: Math.min(100, Math.round((n / 3) * 100)),
      };
    },
  },
  {
    id: 'all-nine-explorer',
    title: 'Arcade Completionist',
    shortLabel: 'All 9 Games',
    description: 'Record a score in all 9 KPSI Adventure arcade games.',
    icon: 'rocket',
    accentHex: '#A855F7',
    category: 'general',
    tier: 'platinum',
    evaluate: (ctx) => {
      const n = ctx.distinctGamesPlayed;
      return {
        conditionMet: n >= 9,
        progressLabel: `${n} / 9 arcades`,
        progressPct: Math.min(100, Math.round((n / 9) * 100)),
      };
    },
  },
  {
    id: 'triple-500',
    title: 'Triple Threat',
    shortLabel: '3x 500',
    description: 'Score 500+ personal best Kuhh Points in all three games.',
    icon: 'star',
    accentHex: '#38BDF8',
    category: 'general',
    tier: 'gold',
    evaluate: (ctx) => {
      const count =
        ((ctx.player?.bestKelu ?? 0) >= 500 ? 1 : 0) +
        ((ctx.player?.bestSachin ?? 0) >= 500 ? 1 : 0) +
        ((ctx.player?.bestHanish ?? 0) >= 500 ? 1 : 0);
      return {
        conditionMet: count >= 3,
        progressLabel: `${count} / 3 games at 500+`,
        progressPct: Math.round((count / 3) * 100),
      };
    },
  },
  {
    id: 'triple-1500',
    title: 'Grand Polymath',
    shortLabel: '3x 1.5K',
    description: 'Score 1,500+ personal best Kuhh Points in all three games.',
    icon: 'gem',
    accentHex: '#C084FC',
    category: 'general',
    tier: 'mythic',
    evaluate: (ctx) => {
      const count =
        ((ctx.player?.bestKelu ?? 0) >= 1500 ? 1 : 0) +
        ((ctx.player?.bestSachin ?? 0) >= 1500 ? 1 : 0) +
        ((ctx.player?.bestHanish ?? 0) >= 1500 ? 1 : 0);
      return {
        conditionMet: count >= 3,
        progressLabel: `${count} / 3 games at 1.5K+`,
        progressPct: Math.round((count / 3) * 100),
      };
    },
  },
  ...makeThresholdBadges(
    'general',
    '#F5B73B',
    (ctx) => ctx.player?.totalKuhhPoints ?? 0,
    [
      { id: 'kuhh-1k', title: '1K Kuhh Club', shortLabel: '1K Kuhh', description: 'Accumulate 1,000+ total Kuhh Points across all runs.', icon: 'award', tier: 'bronze', target: 1000, unit: 'Kuhh' },
      { id: 'kuhh-5k', title: '5K Kuhh Legend', shortLabel: '5K Kuhh', description: 'Accumulate 5,000+ total Kuhh Points across all runs.', icon: 'award', tier: 'silver', target: 5000, unit: 'Kuhh' },
      { id: 'kuhh-10k', title: '10K Vault Keeper', shortLabel: '10K Kuhh', description: 'Accumulate 10,000+ total Kuhh Points across all runs.', icon: 'trophy', tier: 'gold', target: 10000, unit: 'Kuhh' },
      { id: 'kuhh-25k', title: '25K Expedition Tycoon', shortLabel: '25K Kuhh', description: 'Accumulate 25,000+ total Kuhh Points across all runs.', icon: 'trophy', tier: 'platinum', target: 25000, unit: 'Kuhh' },
      { id: 'kuhh-50k', title: '50K Golden Sovereign', shortLabel: '50K Kuhh', description: 'Accumulate 50,000+ total Kuhh Points across all runs.', icon: 'crown', tier: 'platinum', target: 50000, unit: 'Kuhh' },
      { id: 'kuhh-100k', title: '100K Mythic Mogul', shortLabel: '100K Kuhh', description: 'Accumulate 100,000+ total Kuhh Points across all runs.', icon: 'gem', tier: 'mythic', target: 100000, unit: 'Kuhh', accentHex: '#C084FC' },
    ],
  ),
  {
    id: 'top-10-global',
    title: 'Top 10 Contender',
    shortLabel: 'Top 10',
    description: 'Break into the Top 10 on the live Global Leaderboard.',
    icon: 'target',
    accentHex: '#38BDF8',
    category: 'general',
    tier: 'silver',
    evaluate: (ctx) => {
      const met = ctx.globalRank !== null && ctx.globalRank <= 10 && (ctx.player?.totalKuhhPoints ?? 0) > 0;
      return {
        conditionMet: met,
        progressLabel: met ? `Rank #${ctx.globalRank}` : ctx.globalRank ? `Currently #${ctx.globalRank}` : 'Reach Top 10',
        progressPct: met ? 100 : 0,
      };
    },
  },
  {
    id: 'top-3-global',
    title: 'Global Podium',
    shortLabel: 'Top 3',
    description: 'Climb into the Top 3 on the live Global Leaderboard.',
    icon: 'medal',
    accentHex: '#F5B73B',
    category: 'general',
    tier: 'gold',
    evaluate: (ctx) => {
      const met = ctx.globalRank !== null && ctx.globalRank <= 3 && (ctx.player?.totalKuhhPoints ?? 0) > 0;
      return {
        conditionMet: met,
        progressLabel: met ? `Rank #${ctx.globalRank} Podium` : ctx.globalRank ? `Currently #${ctx.globalRank}` : 'Reach Top 3',
        progressPct: met ? 100 : 0,
      };
    },
  },
  {
    id: 'global-champion',
    title: 'Global #1',
    shortLabel: 'Rank #1',
    description: 'Hold the #1 spot on the live KPSI Global Leaderboard.',
    icon: 'crown',
    accentHex: '#FDE047',
    category: 'general',
    tier: 'mythic',
    evaluate: (ctx) => {
      const met = ctx.globalRank === 1 && (ctx.player?.totalKuhhPoints ?? 0) > 0;
      return {
        conditionMet: met,
        progressLabel: met ? 'Rank #1 Crown' : ctx.globalRank ? `Currently #${ctx.globalRank}` : 'Claim Rank #1',
        progressPct: met ? 100 : 0,
      };
    },
  },
  {
    id: 'badge-hunter-25',
    title: 'Badge Hunter',
    shortLabel: '25 Badges',
    description: 'Unlock 25 expedition badges across Basecamp and all games.',
    icon: 'shield',
    accentHex: '#38BDF8',
    category: 'general',
    tier: 'gold',
    evaluate: (ctx) => {
      const n = ctx.unlockedNonMetaCount;
      return {
        conditionMet: n >= 25,
        progressLabel: `${n} / 25 badges`,
        progressPct: Math.min(100, Math.round((n / 25) * 100)),
      };
    },
  },
  {
    id: 'badge-master-75',
    title: 'Vault Master',
    shortLabel: '75 Badges',
    description: 'Unlock 75 expedition badges across Basecamp and all games.',
    icon: 'gem',
    accentHex: '#C084FC',
    category: 'general',
    tier: 'mythic',
    evaluate: (ctx) => {
      const n = ctx.unlockedNonMetaCount;
      return {
        conditionMet: n >= 75,
        progressLabel: `${n} / 75 badges`,
        progressPct: Math.min(100, Math.round((n / 75) * 100)),
      };
    },
  },
];

// ============================================================================
// 2. KELU ADVENTURE ACHIEVEMENTS (50 Badges)
// ============================================================================
const KELU_ACHIEVEMENTS: AchievementDefinition[] = [
  // Single-run Kelu bananas (10)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#F5C84B',
    (ctx) => ctx.stats.maxKeluBananas,
    [
      { id: 'kelu-bananas-1', title: 'First Kelu Bite', shortLabel: '1 Kelu', description: 'Grab your very first Kelu banana in Kelu Adventure.', icon: 'sparkles', tier: 'bronze', target: 1, unit: 'Kelu' },
      { id: 'kelu-bananas-5', title: 'Canopy Snack', shortLabel: '5 Kelus', description: 'Collect 5 Kelu bananas in a single run.', icon: 'sparkles', tier: 'bronze', target: 5, unit: 'Kelus' },
      { id: 'kelu-bananas-10', title: 'Banana Bunch', shortLabel: '10 Kelus', description: 'Collect 10 Kelu bananas in a single run.', icon: 'sparkles', tier: 'bronze', target: 10, unit: 'Kelus' },
      { id: 'kelu-bananas-20', title: 'Jungle Forager', shortLabel: '20 Kelus', description: 'Collect 20 Kelu bananas in a single run.', icon: 'sparkles', tier: 'silver', target: 20, unit: 'Kelus' },
      { id: 'kelu-collector', title: 'Kelu Collector', shortLabel: '25 Kelus', description: 'Grab 25+ Kelu bananas in a single run of Kelu Adventure.', icon: 'sparkles', tier: 'silver', target: 25, unit: 'Kelus', accentHex: '#FDE047' },
      { id: 'kelu-bananas-40', title: 'Treetop Harvester', shortLabel: '40 Kelus', description: 'Collect 40 Kelu bananas in a single run.', icon: 'star', tier: 'gold', target: 40, unit: 'Kelus' },
      { id: 'kelu-bananas-60', title: 'Golden Grove Raider', shortLabel: '60 Kelus', description: 'Collect 60 Kelu bananas in a single run.', icon: 'star', tier: 'gold', target: 60, unit: 'Kelus' },
      { id: 'kelu-bananas-85', title: 'Canopy Kingpin', shortLabel: '85 Kelus', description: 'Collect 85 Kelu bananas in a single run.', icon: 'trophy', tier: 'platinum', target: 85, unit: 'Kelus' },
      { id: 'kelu-bananas-120', title: 'Kelu Overlord', shortLabel: '120 Kelus', description: 'Collect 120 Kelu bananas in a single run.', icon: 'crown', tier: 'platinum', target: 120, unit: 'Kelus' },
      { id: 'kelu-bananas-175', title: 'Mythic Banana Emperor', shortLabel: '175 Kelus', description: 'Collect 175 Kelu bananas in one legendary run.', icon: 'gem', tier: 'mythic', target: 175, unit: 'Kelus', accentHex: '#FDE047' },
    ],
    {
      recordSuffix: 'best',
      altCondition: (ctx, target) => target === 25 && (ctx.player?.bestKelu ?? 0) >= 350,
    },
  ),

  // Cumulative lifetime Kelu bananas (8)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#F5C84B',
    (ctx) => ctx.stats.totalKeluBananas,
    [
      { id: 'kelu-total-50', title: 'Basket Stuffer', shortLabel: '50 Total', description: 'Collect 50 lifetime Kelu bananas across all runs.', icon: 'leaf', tier: 'bronze', target: 50, unit: 'Kelus' },
      { id: 'kelu-total-150', title: 'Orchard Stash', shortLabel: '150 Total', description: 'Collect 150 lifetime Kelu bananas.', icon: 'leaf', tier: 'bronze', target: 150, unit: 'Kelus' },
      { id: 'kelu-total-350', title: 'Canopy Hoarder', shortLabel: '350 Total', description: 'Collect 350 lifetime Kelu bananas.', icon: 'award', tier: 'silver', target: 350, unit: 'Kelus' },
      { id: 'kelu-total-750', title: 'Jungle Crate Master', shortLabel: '750 Total', description: 'Collect 750 lifetime Kelu bananas.', icon: 'award', tier: 'silver', target: 750, unit: 'Kelus' },
      { id: 'kelu-total-1500', title: 'Thousand-Kelu Club', shortLabel: '1.5K Total', description: 'Collect 1,500 lifetime Kelu bananas.', icon: 'trophy', tier: 'gold', target: 1500, unit: 'Kelus' },
      { id: 'kelu-total-3000', title: 'Golden Plantation', shortLabel: '3K Total', description: 'Collect 3,000 lifetime Kelu bananas.', icon: 'trophy', tier: 'platinum', target: 3000, unit: 'Kelus' },
      { id: 'kelu-total-6000', title: 'Kelu Baron', shortLabel: '6K Total', description: 'Collect 6,000 lifetime Kelu bananas.', icon: 'crown', tier: 'platinum', target: 6000, unit: 'Kelus' },
      { id: 'kelu-total-10000', title: 'Ten-Thousand Kelus', shortLabel: '10K Total', description: 'Collect 10,000 lifetime Kelu bananas.', icon: 'gem', tier: 'mythic', target: 10000, unit: 'Kelus' },
    ],
  ),

  // Single-run canopy distance in meters (8)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#FDE047',
    (ctx) => ctx.stats.maxKeluDistance,
    [
      { id: 'kelu-dist-100', title: 'Vine Stepper', shortLabel: '100m Run', description: 'Sprint 100 meters across the jungle canopy in one run.', icon: 'wind', tier: 'bronze', target: 100, unit: 'm' },
      { id: 'kelu-dist-250', title: 'Bridge Vaulter', shortLabel: '250m Run', description: 'Sprint 250 meters across the canopy in one run.', icon: 'wind', tier: 'bronze', target: 250, unit: 'm' },
      { id: 'kelu-dist-500', title: 'Ruins Runner', shortLabel: '500m Run', description: 'Cover 500 meters in a single Kelu Adventure run.', icon: 'mountain', tier: 'silver', target: 500, unit: 'm' },
      { id: 'kelu-dist-800', title: 'Skyline Sprinter', shortLabel: '800m Run', description: 'Cover 800 meters in a single run.', icon: 'mountain', tier: 'silver', target: 800, unit: 'm' },
      { id: 'kelu-dist-1200', title: 'Kilometer Canopy', shortLabel: '1.2km Run', description: 'Cover 1,200 meters in a single run.', icon: 'compass', tier: 'gold', target: 1200, unit: 'm' },
      { id: 'kelu-dist-1800', title: 'Cloudline Chaser', shortLabel: '1.8km Run', description: 'Cover 1,800 meters in a single run.', icon: 'rocket', tier: 'gold', target: 1800, unit: 'm' },
      { id: 'kelu-dist-2500', title: 'Emerald Marathoner', shortLabel: '2.5km Run', description: 'Cover 2,500 meters in a single run.', icon: 'rocket', tier: 'platinum', target: 2500, unit: 'm' },
      { id: 'kelu-dist-4000', title: 'Endless Canopy God', shortLabel: '4km Run', description: 'Survive 4,000 meters in a single Kelu Adventure run.', icon: 'crown', tier: 'mythic', target: 4000, unit: 'm' },
    ],
    { recordSuffix: 'best' },
  ),

  // Cumulative canopy distance (6)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#F5C84B',
    (ctx) => ctx.stats.totalKeluDistance,
    [
      { id: 'kelu-tdist-1k', title: 'Jungle Trekker', shortLabel: '1km Total', description: 'Travel 1,000 lifetime meters in Kelu Adventure.', icon: 'mappin', tier: 'bronze', target: 1000, unit: 'm' },
      { id: 'kelu-tdist-3k', title: 'Moss Trailblazer', shortLabel: '3km Total', description: 'Travel 3,000 lifetime meters across the canopy.', icon: 'mappin', tier: 'silver', target: 3000, unit: 'm' },
      { id: 'kelu-tdist-7500', title: 'Treetop Explorer', shortLabel: '7.5km Total', description: 'Travel 7,500 lifetime meters across the canopy.', icon: 'compass', tier: 'gold', target: 7500, unit: 'm' },
      { id: 'kelu-tdist-15k', title: 'Rainforest Ranger', shortLabel: '15km Total', description: 'Travel 15,000 lifetime meters across the canopy.', icon: 'mountain', tier: 'gold', target: 15000, unit: 'm' },
      { id: 'kelu-tdist-30k', title: 'Canopy Nomad', shortLabel: '30km Total', description: 'Travel 30,000 lifetime meters in Kelu Adventure.', icon: 'rocket', tier: 'platinum', target: 30000, unit: 'm' },
      { id: 'kelu-tdist-50k', title: 'Ultra Jungle Legend', shortLabel: '50km Total', description: 'Travel 50,000 lifetime meters in Kelu Adventure.', icon: 'gem', tier: 'mythic', target: 50000, unit: 'm' },
    ],
  ),

  // Single-run Max Combo (6)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#FDE047',
    (ctx) => ctx.stats.maxKeluCombo,
    [
      { id: 'kelu-combo-3', title: 'Triple Peel', shortLabel: '3x Combo', description: 'Chain a 3x Kelu banana combo without missing.', icon: 'flame', tier: 'bronze', target: 3, unit: 'x' },
      { id: 'kelu-combo-6', title: 'Canopy Flow', shortLabel: '6x Combo', description: 'Chain a 6x Kelu banana combo in one run.', icon: 'flame', tier: 'bronze', target: 6, unit: 'x' },
      { id: 'kelu-combo-10', title: 'Deca Streak', shortLabel: '10x Combo', description: 'Reach a 10x Kelu banana combo streak.', icon: 'flame', tier: 'silver', target: 10, unit: 'x' },
      { id: 'kelu-combo-15', title: 'Untouchable Rhythm', shortLabel: '15x Combo', description: 'Reach a 15x Kelu banana combo streak.', icon: 'zap', tier: 'gold', target: 15, unit: 'x' },
      { id: 'kelu-combo-22', title: 'Solar Fever', shortLabel: '22x Combo', description: 'Reach a blazing 22x Kelu banana combo.', icon: 'zap', tier: 'platinum', target: 22, unit: 'x' },
      { id: 'kelu-combo-30', title: 'Infinite Peel Harmony', shortLabel: '30x Combo', description: 'Achieve an astonishing 30x Kelu banana combo.', icon: 'crown', tier: 'mythic', target: 30, unit: 'x' },
    ],
    { recordSuffix: 'best' },
  ),

  // Golden Peel Dashes (6)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#F5C84B',
    (ctx) => ctx.stats.maxKeluDashes,
    [
      { id: 'kelu-dash-1', title: 'Peel Ignition', shortLabel: '1 Dash', description: 'Trigger your first Golden Peel Dash in a run.', icon: 'zap', tier: 'bronze', target: 1, unit: 'dash' },
      { id: 'kelu-dash-3', title: 'Turbo Monkey', shortLabel: '3 Dashes', description: 'Trigger 3 Golden Peel Dashes in a single run.', icon: 'zap', tier: 'silver', target: 3, unit: 'dashes' },
      { id: 'kelu-dash-6', title: 'Golden Comet', shortLabel: '6 Dashes', description: 'Trigger 6 Golden Peel Dashes in a single run.', icon: 'rocket', tier: 'gold', target: 6, unit: 'dashes' },
      { id: 'kelu-dash-10', title: 'Lightspeed Peel', shortLabel: '10 Dashes', description: 'Trigger 10 Golden Peel Dashes in a single run.', icon: 'rocket', tier: 'platinum', target: 10, unit: 'dashes' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'kelu-adventure',
    '#F5C84B',
    (ctx) => ctx.stats.totalKeluDashes,
    [
      { id: 'kelu-tdash-25', title: 'Dash Dynamo', shortLabel: '25 Dashes', description: 'Unleash 25 lifetime Golden Peel Dashes.', icon: 'zap', tier: 'gold', target: 25, unit: 'dashes' },
      { id: 'kelu-tdash-75', title: 'Supersonic Canopy', shortLabel: '75 Dashes', description: 'Unleash 75 lifetime Golden Peel Dashes.', icon: 'gem', tier: 'mythic', target: 75, unit: 'dashes' },
    ],
  ),

  // Kelu Runs & Single-Run Kuhh Score (6)
  ...makeThresholdBadges(
    'kelu-adventure',
    '#F5C84B',
    (ctx) => Math.max(ctx.stats.totalKeluRuns, (ctx.player?.bestKelu ?? 0) > 0 ? 1 : 0),
    [
      { id: 'kelu-runs-1', title: 'Canopy Debut', shortLabel: '1st Kelu', description: 'Complete your first run of Kelu Adventure.', icon: 'flag', tier: 'bronze', target: 1, unit: 'run' },
      { id: 'kelu-runs-5', title: 'Jungle Regular', shortLabel: '5 Runs', description: 'Complete 5 runs of Kelu Adventure.', icon: 'medal', tier: 'silver', target: 5, unit: 'runs' },
      { id: 'kelu-runs-15', title: 'Canopy Devotee', shortLabel: '15 Runs', description: 'Complete 15 runs of Kelu Adventure.', icon: 'award', tier: 'gold', target: 15, unit: 'runs' },
    ],
  ),
  ...makeThresholdBadges(
    'kelu-adventure',
    '#FDE047',
    (ctx) => ctx.player?.bestKelu ?? 0,
    [
      { id: 'kelu-kuhh-500', title: 'Kelu High Roller', shortLabel: '500 Kuhh', description: 'Earn 500+ Kuhh Points in a single Kelu Adventure run.', icon: 'award', tier: 'silver', target: 500, unit: 'Kuhh' },
      { id: 'kelu-kuhh-1500', title: 'Kelu Grandmaster', shortLabel: '1.5K Kuhh', description: 'Earn 1,500+ Kuhh Points in a single Kelu Adventure run.', icon: 'trophy', tier: 'platinum', target: 1500, unit: 'Kuhh' },
      { id: 'kelu-kuhh-3500', title: 'Kelu Living Legend', shortLabel: '3.5K Kuhh', description: 'Earn 3,500+ Kuhh Points in a single Kelu Adventure run.', icon: 'crown', tier: 'mythic', target: 3500, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 3. SACHIN'S DRIVE ACHIEVEMENTS (50 Badges)
// ============================================================================
const SACHIN_ACHIEVEMENTS: AchievementDefinition[] = [
  // Single-run distance & highway cities (12)
  ...makeThresholdBadges(
    'sachins-drive',
    '#FF9F43',
    (ctx) => ctx.stats.maxSachinKm,
    [
      { id: 'sachin-km-25', title: 'Raipur Outskirts', shortLabel: '25 km', description: 'Drive 25 km out of Raipur in a single run.', icon: 'car', tier: 'bronze', target: 25, unit: 'km' },
      { id: 'sachin-km-50', title: 'Highway Rookie', shortLabel: '50 km', description: 'Drive 50 km down the National Highway in one run.', icon: 'car', tier: 'bronze', target: 50, unit: 'km' },
      { id: 'driven-100km', title: '100km Driven', shortLabel: '100 km', description: "Drive at least 100 km from Raipur in Sachin's Drive.", icon: 'car', tier: 'bronze', target: 100, unit: 'km' },
      { id: 'sachin-city-bilaspur', title: 'Bilaspur Bound', shortLabel: 'Bilaspur', description: 'Reach the Bilaspur checkpoint at 180 km.', icon: 'mappin', tier: 'bronze', target: 180, unit: 'km' },
      { id: 'sachin-km-300', title: 'NH Cruiser', shortLabel: '300 km', description: 'Cover 300 km in a single highway expedition.', icon: 'gauge', tier: 'silver', target: 300, unit: 'km' },
      { id: 'sachin-city-katni', title: 'Katni Junction', shortLabel: 'Katni', description: 'Pass the Katni Junction checkpoint at 420 km.', icon: 'mappin', tier: 'silver', target: 420, unit: 'km' },
      { id: 'sachin-city-jhansi', title: 'Jhansi Fort Pass', shortLabel: 'Jhansi', description: 'Pass the Jhansi checkpoint at 680 km.', icon: 'mappin', tier: 'silver', target: 680, unit: 'km' },
      { id: 'sachin-city-agra', title: 'Agra Expressway', shortLabel: 'Agra', description: 'Reach the Agra highway checkpoint at 920 km.', icon: 'mappin', tier: 'gold', target: 920, unit: 'km' },
      { id: 'sachin-city-delhi', title: 'Delhi NCR Ring', shortLabel: 'Delhi NCR', description: 'Power through Delhi NCR at 1,140 km.', icon: 'mappin', tier: 'gold', target: 1140, unit: 'km' },
      { id: 'sachin-city-karnal', title: 'Karnal Dhaba Stop', shortLabel: 'Karnal', description: 'Cruise past Karnal at 1,280 km.', icon: 'mappin', tier: 'platinum', target: 1280, unit: 'km' },
      { id: 'sachin-city-ambala', title: 'Ambala Gateway', shortLabel: 'Ambala', description: 'Clear Ambala at 1,360 km — Chandigarh is in sight.', icon: 'mappin', tier: 'platinum', target: 1360, unit: 'km' },
      { id: 'chandigarh-arrival', title: 'Chandigarh Arrival', shortLabel: 'Sector 17', description: "Complete the full 1,420 km trip to Chandigarh in Sachin's Drive.", icon: 'mappin', tier: 'mythic', target: 1420, unit: 'km', accentHex: '#34D399' },
    ],
    {
      recordSuffix: 'best',
      altCondition: (ctx, target) =>
        (target === 100 && (ctx.player?.bestSachin ?? 0) >= 150) ||
        (target === 1420 && ctx.stats.totalChandigarhArrivals > 0),
    },
  ),

  // Cumulative lifetime distance km (8)
  ...makeThresholdBadges(
    'sachins-drive',
    '#FF9F43',
    (ctx) => ctx.stats.totalSachinKm,
    [
      { id: 'sachin-tkm-250', title: 'Weekend Driver', shortLabel: '250km All', description: 'Log 250 lifetime kilometers on the road.', icon: 'compass', tier: 'bronze', target: 250, unit: 'km' },
      { id: 'sachin-tkm-750', title: 'Interstate Traveler', shortLabel: '750km All', description: 'Log 750 lifetime kilometers on the highway.', icon: 'compass', tier: 'bronze', target: 750, unit: 'km' },
      { id: 'sachin-tkm-1500', title: 'Cross-Country Miles', shortLabel: '1.5K km', description: 'Log 1,500 lifetime kilometers.', icon: 'car', tier: 'silver', target: 1500, unit: 'km' },
      { id: 'sachin-tkm-3000', title: 'Highway Hauler', shortLabel: '3K km', description: 'Log 3,000 lifetime kilometers.', icon: 'car', tier: 'silver', target: 3000, unit: 'km' },
      { id: 'sachin-tkm-6000', title: 'Golden Quadrilateral', shortLabel: '6K km', description: 'Log 6,000 lifetime kilometers.', icon: 'trophy', tier: 'gold', target: 6000, unit: 'km' },
      { id: 'sachin-tkm-12000', title: 'Asphalt Veteran', shortLabel: '12K km', description: 'Log 12,000 lifetime kilometers.', icon: 'trophy', tier: 'platinum', target: 12000, unit: 'km' },
      { id: 'sachin-tkm-25000', title: 'Road Trip Titan', shortLabel: '25K km', description: 'Log 25,000 lifetime kilometers.', icon: 'crown', tier: 'platinum', target: 25000, unit: 'km' },
      { id: 'sachin-tkm-50000', title: 'Earth Circumnavigator', shortLabel: '50K km', description: 'Log 50,000 lifetime kilometers — past Earth circumference.', icon: 'gem', tier: 'mythic', target: 50000, unit: 'km' },
    ],
  ),

  // Single-run near-miss overtakes (7)
  ...makeThresholdBadges(
    'sachins-drive',
    '#FFB668',
    (ctx) => ctx.stats.maxSachinNearMisses,
    [
      { id: 'sachin-nm-3', title: 'Mirror Brush', shortLabel: '3 Passes', description: 'Pull off 3 near-miss overtakes in a single drive.', icon: 'wind', tier: 'bronze', target: 3, unit: 'passes' },
      { id: 'sachin-nm-8', title: 'Slipstream Slick', shortLabel: '8 Passes', description: 'Pull off 8 near-miss overtakes in a single drive.', icon: 'wind', tier: 'bronze', target: 8, unit: 'passes' },
      { id: 'sachin-nm-15', title: 'Lane Weaver', shortLabel: '15 Passes', description: 'Pull off 15 near-miss overtakes in a single drive.', icon: 'zap', tier: 'silver', target: 15, unit: 'passes' },
      { id: 'sachin-nm-25', title: 'Truck Dodger', shortLabel: '25 Passes', description: 'Pull off 25 near-miss overtakes in a single drive.', icon: 'zap', tier: 'gold', target: 25, unit: 'passes' },
      { id: 'sachin-nm-40', title: 'Apex Daredevil', shortLabel: '40 Passes', description: 'Pull off 40 near-miss overtakes in a single drive.', icon: 'flame', tier: 'gold', target: 40, unit: 'passes' },
      { id: 'sachin-nm-60', title: 'Phantom Overtaker', shortLabel: '60 Passes', description: 'Pull off 60 near-miss overtakes in a single drive.', icon: 'rocket', tier: 'platinum', target: 60, unit: 'passes' },
      { id: 'sachin-nm-85', title: 'Zero-Gap Legend', shortLabel: '85 Passes', description: 'Pull off 85 near-miss overtakes in a single run.', icon: 'crown', tier: 'mythic', target: 85, unit: 'passes' },
    ],
    { recordSuffix: 'best' },
  ),

  // Cumulative near-miss overtakes (6)
  ...makeThresholdBadges(
    'sachins-drive',
    '#FF9F43',
    (ctx) => ctx.stats.totalSachinNearMisses,
    [
      { id: 'sachin-tnm-20', title: 'Smooth Operator', shortLabel: '20 Total', description: 'Accumulate 20 lifetime near-miss overtakes.', icon: 'gauge', tier: 'bronze', target: 20, unit: 'passes' },
      { id: 'sachin-tnm-60', title: 'Traffic Whisperer', shortLabel: '60 Total', description: 'Accumulate 60 lifetime near-miss overtakes.', icon: 'gauge', tier: 'silver', target: 60, unit: 'passes' },
      { id: 'sachin-tnm-150', title: 'Highway Ace', shortLabel: '150 Total', description: 'Accumulate 150 lifetime near-miss overtakes.', icon: 'star', tier: 'gold', target: 150, unit: 'passes' },
      { id: 'sachin-tnm-300', title: 'Expressway Ghost', shortLabel: '300 Total', description: 'Accumulate 300 lifetime near-miss overtakes.', icon: 'flame', tier: 'gold', target: 300, unit: 'passes' },
      { id: 'sachin-tnm-600', title: 'Untouchable Convoy', shortLabel: '600 Total', description: 'Accumulate 600 lifetime near-miss overtakes.', icon: 'trophy', tier: 'platinum', target: 600, unit: 'passes' },
      { id: 'sachin-tnm-1000', title: 'Thousand Overtakes', shortLabel: '1K Passes', description: 'Accumulate 1,000 lifetime near-miss overtakes.', icon: 'gem', tier: 'mythic', target: 1000, unit: 'passes' },
    ],
  ),

  // Dhaba Chai boosts (7)
  ...makeThresholdBadges(
    'sachins-drive',
    '#F5B73B',
    (ctx) => ctx.stats.maxSachinChai,
    [
      { id: 'sachin-chai-1', title: 'First Cutting Chai', shortLabel: '1 Chai', description: 'Grab your first roadside Dhaba Chai boost.', icon: 'coffee', tier: 'bronze', target: 1, unit: 'chai' },
      { id: 'sachin-chai-3', title: 'Masala Fuel', shortLabel: '3 Chai', description: 'Collect 3 Dhaba Chai boosts in one drive.', icon: 'coffee', tier: 'silver', target: 3, unit: 'chai' },
      { id: 'sachin-chai-6', title: 'Kulhad Turbo', shortLabel: '6 Chai', description: 'Collect 6 Dhaba Chai boosts in one drive.', icon: 'coffee', tier: 'gold', target: 6, unit: 'chai' },
      { id: 'sachin-chai-10', title: 'Dhaba VIP', shortLabel: '10 Chai', description: 'Collect 10 Dhaba Chai boosts in a single drive.', icon: 'flame', tier: 'platinum', target: 10, unit: 'chai' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'sachins-drive',
    '#F5B73B',
    (ctx) => ctx.stats.totalSachinChai,
    [
      { id: 'sachin-tchai-15', title: 'Chai Enthusiast', shortLabel: '15 Chai', description: 'Sip 15 lifetime Dhaba Chai boosts.', icon: 'coffee', tier: 'silver', target: 15, unit: 'chai' },
      { id: 'sachin-tchai-40', title: 'Highway Connoisseur', shortLabel: '40 Chai', description: 'Sip 40 lifetime Dhaba Chai boosts.', icon: 'coffee', tier: 'gold', target: 40, unit: 'chai' },
      { id: 'sachin-tchai-100', title: 'Immortal Chai Master', shortLabel: '100 Chai', description: 'Sip 100 lifetime Dhaba Chai boosts.', icon: 'gem', tier: 'mythic', target: 100, unit: 'chai' },
    ],
  ),

  // Sachin Runs & Repeat Chandigarh Arrivals (5)
  ...makeThresholdBadges(
    'sachins-drive',
    '#FF9F43',
    (ctx) => Math.max(ctx.stats.totalSachinRuns, (ctx.player?.bestSachin ?? 0) > 0 ? 1 : 0),
    [
      { id: 'sachin-runs-1', title: 'Ignition On', shortLabel: '1st Drive', description: "Complete your first run of Sachin's Drive.", icon: 'flag', tier: 'bronze', target: 1, unit: 'run' },
      { id: 'sachin-runs-5', title: 'Daily Commuter', shortLabel: '5 Drives', description: "Complete 5 runs of Sachin's Drive.", icon: 'medal', tier: 'silver', target: 5, unit: 'runs' },
      { id: 'sachin-runs-15', title: 'Long-Haul Captain', shortLabel: '15 Drives', description: "Complete 15 runs of Sachin's Drive.", icon: 'award', tier: 'gold', target: 15, unit: 'runs' },
    ],
  ),
  ...makeThresholdBadges(
    'sachins-drive',
    '#34D399',
    (ctx) => ctx.stats.totalChandigarhArrivals,
    [
      { id: 'sachin-chandigarh-3', title: 'Sector 17 Regular', shortLabel: '3x Arrival', description: 'Complete the full Raipur → Chandigarh drive 3 times.', icon: 'trophy', tier: 'platinum', target: 3, unit: 'arrivals' },
      { id: 'sachin-chandigarh-10', title: 'Chandigarh Sovereign', shortLabel: '10x Arrival', description: 'Complete the full Raipur → Chandigarh drive 10 times.', icon: 'crown', tier: 'mythic', target: 10, unit: 'arrivals' },
    ],
  ),

  // Sachin Best Kuhh Score (5)
  ...makeThresholdBadges(
    'sachins-drive',
    '#FF9F43',
    (ctx) => ctx.player?.bestSachin ?? 0,
    [
      { id: 'sachin-kuhh-250', title: 'Toll Collector', shortLabel: '250 Kuhh', description: "Earn 250+ Kuhh Points in a single Sachin's Drive run.", icon: 'award', tier: 'bronze', target: 250, unit: 'Kuhh' },
      { id: 'sachin-kuhh-600', title: 'Expressway Earner', shortLabel: '600 Kuhh', description: "Earn 600+ Kuhh Points in a single Sachin's Drive run.", icon: 'award', tier: 'silver', target: 600, unit: 'Kuhh' },
      { id: 'sachin-kuhh-1200', title: 'Highway High Roller', shortLabel: '1.2K Kuhh', description: "Earn 1,200+ Kuhh Points in a single Sachin's Drive run.", icon: 'trophy', tier: 'gold', target: 1200, unit: 'Kuhh' },
      { id: 'sachin-kuhh-2000', title: 'Turbo Tycoon', shortLabel: '2K Kuhh', description: "Earn 2,000+ Kuhh Points in a single Sachin's Drive run.", icon: 'trophy', tier: 'platinum', target: 2000, unit: 'Kuhh' },
      { id: 'sachin-kuhh-3500', title: 'King of the NH', shortLabel: '3.5K Kuhh', description: "Earn 3,500+ Kuhh Points in a single Sachin's Drive run.", icon: 'crown', tier: 'mythic', target: 3500, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 4. HANISH TREES ACHIEVEMENTS (50 Badges)
// ============================================================================
const HANISH_ACHIEVEMENTS: AchievementDefinition[] = [
  // Single-run Hanish Blooms (10)
  ...makeThresholdBadges(
    'hanish-trees',
    '#34D399',
    (ctx) => ctx.stats.maxHanishBlooms,
    [
      { id: 'hanish-blooms-1', title: 'First Sprout', shortLabel: '1 Bloom', description: 'Harvest your first Hanish Bloom in Hanish Trees.', icon: 'leaf', tier: 'bronze', target: 1, unit: 'Bloom' },
      { id: 'hanish-blooms-5', title: 'Seedling Tender', shortLabel: '5 Blooms', description: 'Harvest 5 Hanish Blooms in a single run.', icon: 'leaf', tier: 'bronze', target: 5, unit: 'Blooms' },
      { id: 'hanish-blooms-10', title: 'Orchard Keeper', shortLabel: '10 Blooms', description: 'Harvest 10 Hanish Blooms in a single run.', icon: 'trees', tier: 'bronze', target: 10, unit: 'Blooms' },
      { id: 'hanish-blooms-15', title: 'Sapling Whisperer', shortLabel: '15 Blooms', description: 'Harvest 15 Hanish Blooms in a single run.', icon: 'trees', tier: 'silver', target: 15, unit: 'Blooms' },
      { id: 'grove-guardian', title: 'Grove Guardian', shortLabel: '20 Blooms', description: 'Harvest 20+ Hanish Blooms in a single run of Hanish Trees.', icon: 'trees', tier: 'silver', target: 20, unit: 'Blooms' },
      { id: 'hanish-blooms-30', title: 'Blossom Warden', shortLabel: '30 Blooms', description: 'Harvest 30 Hanish Blooms in a single run.', icon: 'sun', tier: 'gold', target: 30, unit: 'Blooms' },
      { id: 'hanish-blooms-45', title: 'Verdant Champion', shortLabel: '45 Blooms', description: 'Harvest 45 Hanish Blooms in a single run.', icon: 'sun', tier: 'gold', target: 45, unit: 'Blooms' },
      { id: 'hanish-blooms-65', title: 'Sacred Botanist', shortLabel: '65 Blooms', description: 'Harvest 65 Hanish Blooms in a single run.', icon: 'trophy', tier: 'platinum', target: 65, unit: 'Blooms' },
      { id: 'hanish-blooms-90', title: 'Forest Archon', shortLabel: '90 Blooms', description: 'Harvest 90 Hanish Blooms in a single run.', icon: 'crown', tier: 'platinum', target: 90, unit: 'Blooms' },
      { id: 'hanish-blooms-125', title: 'Eternal Hanish Avatar', shortLabel: '125 Blooms', description: 'Harvest 125 Hanish Blooms in one legendary run.', icon: 'gem', tier: 'mythic', target: 125, unit: 'Blooms' },
    ],
    {
      recordSuffix: 'best',
      altCondition: (ctx, target) => target === 20 && (ctx.player?.bestHanish ?? 0) >= 500,
    },
  ),

  // Cumulative lifetime Hanish Blooms (8)
  ...makeThresholdBadges(
    'hanish-trees',
    '#34D399',
    (ctx) => ctx.stats.totalHanishBlooms,
    [
      { id: 'hanish-tblooms-30', title: 'Green Thumb', shortLabel: '30 Total', description: 'Harvest 30 lifetime Hanish Blooms.', icon: 'leaf', tier: 'bronze', target: 30, unit: 'Blooms' },
      { id: 'hanish-tblooms-100', title: 'Centennial Grove', shortLabel: '100 Total', description: 'Harvest 100 lifetime Hanish Blooms.', icon: 'trees', tier: 'bronze', target: 100, unit: 'Blooms' },
      { id: 'hanish-tblooms-250', title: 'Canopy Cultivator', shortLabel: '250 Total', description: 'Harvest 250 lifetime Hanish Blooms.', icon: 'trees', tier: 'silver', target: 250, unit: 'Blooms' },
      { id: 'hanish-tblooms-500', title: 'Timber Patriarch', shortLabel: '500 Total', description: 'Harvest 500 lifetime Hanish Blooms.', icon: 'award', tier: 'silver', target: 500, unit: 'Blooms' },
      { id: 'hanish-tblooms-1000', title: 'Thousand Blooms', shortLabel: '1K Total', description: 'Harvest 1,000 lifetime Hanish Blooms.', icon: 'trophy', tier: 'gold', target: 1000, unit: 'Blooms' },
      { id: 'hanish-tblooms-2500', title: 'Emerald Dynasty', shortLabel: '2.5K Total', description: 'Harvest 2,500 lifetime Hanish Blooms.', icon: 'trophy', tier: 'platinum', target: 2500, unit: 'Blooms' },
      { id: 'hanish-tblooms-5000', title: 'World-Tree Steward', shortLabel: '5K Total', description: 'Harvest 5,000 lifetime Hanish Blooms.', icon: 'crown', tier: 'platinum', target: 5000, unit: 'Blooms' },
      { id: 'hanish-tblooms-10000', title: 'Ten-Thousand Hanishes', shortLabel: '10K Total', description: 'Harvest 10,000 lifetime Hanish Blooms.', icon: 'gem', tier: 'mythic', target: 10000, unit: 'Blooms' },
    ],
  ),

  // Single-run Scream Combo Streaks (7)
  ...makeThresholdBadges(
    'hanish-trees',
    '#5EEAD4',
    (ctx) => ctx.stats.maxHanishCombo,
    [
      { id: 'hanish-combo-2', title: 'Echoing Hanish', shortLabel: '2x Scream', description: 'Chain a 2x HANISH scream combo.', icon: 'sparkles', tier: 'bronze', target: 2, unit: 'x' },
      { id: 'hanish-combo-4', title: 'Grove Chorus', shortLabel: '4x Scream', description: 'Chain a 4x HANISH scream combo.', icon: 'sparkles', tier: 'bronze', target: 4, unit: 'x' },
      { id: 'hanish-combo-6', title: 'Resonant Roar', shortLabel: '6x Scream', description: 'Chain a 6x HANISH scream combo.', icon: 'flame', tier: 'silver', target: 6, unit: 'x' },
      { id: 'hanish-combo-9', title: 'Sonic Canopy', shortLabel: '9x Scream', description: 'Chain a 9x HANISH scream combo.', icon: 'flame', tier: 'gold', target: 9, unit: 'x' },
      { id: 'hanish-combo-12', title: 'Thunderous Hanish', shortLabel: '12x Scream', description: 'Chain a 12x HANISH scream combo.', icon: 'zap', tier: 'gold', target: 12, unit: 'x' },
      { id: 'hanish-combo-16', title: 'Seismic Symphony', shortLabel: '16x Scream', description: 'Chain a 16x HANISH scream combo.', icon: 'zap', tier: 'platinum', target: 16, unit: 'x' },
      { id: 'hanish-combo-22', title: 'Mythic Megaphone', shortLabel: '22x Scream', description: 'Chain a legendary 22x HANISH scream combo.', icon: 'crown', tier: 'mythic', target: 22, unit: 'x' },
    ],
    { recordSuffix: 'best' },
  ),

  // Single-run Beetles Swatted (7)
  ...makeThresholdBadges(
    'hanish-trees',
    '#34D399',
    (ctx) => ctx.stats.maxHanishBeetles,
    [
      { id: 'hanish-beetles-3', title: 'Pest Patrol', shortLabel: '3 Beetles', description: 'Swat 3 wood-beetles in a single run.', icon: 'bug', tier: 'bronze', target: 3, unit: 'beetles' },
      { id: 'hanish-beetles-8', title: 'Bark Defender', shortLabel: '8 Beetles', description: 'Swat 8 wood-beetles in a single run.', icon: 'bug', tier: 'bronze', target: 8, unit: 'beetles' },
      { id: 'hanish-beetles-15', title: 'Swarm Breaker', shortLabel: '15 Beetles', description: 'Swat 15 wood-beetles in a single run.', icon: 'shield', tier: 'silver', target: 15, unit: 'beetles' },
      { id: 'hanish-beetles-25', title: 'Beetle Bane', shortLabel: '25 Beetles', description: 'Swat 25 wood-beetles in a single run.', icon: 'shield', tier: 'gold', target: 25, unit: 'beetles' },
      { id: 'hanish-beetles-40', title: 'Grove Sentinel', shortLabel: '40 Beetles', description: 'Swat 40 wood-beetles in a single run.', icon: 'target', tier: 'gold', target: 40, unit: 'beetles' },
      { id: 'hanish-beetles-60', title: 'Exterminator Elite', shortLabel: '60 Beetles', description: 'Swat 60 wood-beetles in a single run.', icon: 'trophy', tier: 'platinum', target: 60, unit: 'beetles' },
      { id: 'hanish-beetles-90', title: 'Scourge of Beetles', shortLabel: '90 Beetles', description: 'Swat 90 wood-beetles in one heroic run.', icon: 'crown', tier: 'mythic', target: 90, unit: 'beetles' },
    ],
    { recordSuffix: 'best' },
  ),

  // Cumulative Beetles Swatted (6)
  ...makeThresholdBadges(
    'hanish-trees',
    '#34D399',
    (ctx) => ctx.stats.totalHanishBeetles,
    [
      { id: 'hanish-tbeetles-25', title: 'Bug Swatter', shortLabel: '25 Total', description: 'Swat 25 lifetime wood-beetles.', icon: 'bug', tier: 'bronze', target: 25, unit: 'beetles' },
      { id: 'hanish-tbeetles-75', title: 'Orchard Shield', shortLabel: '75 Total', description: 'Swat 75 lifetime wood-beetles.', icon: 'shield', tier: 'silver', target: 75, unit: 'beetles' },
      { id: 'hanish-tbeetles-200', title: 'Pest Nemesis', shortLabel: '200 Total', description: 'Swat 200 lifetime wood-beetles.', icon: 'shield', tier: 'gold', target: 200, unit: 'beetles' },
      { id: 'hanish-tbeetles-500', title: 'Iron Canopy', shortLabel: '500 Total', description: 'Swat 500 lifetime wood-beetles.', icon: 'medal', tier: 'gold', target: 500, unit: 'beetles' },
      { id: 'hanish-tbeetles-1000', title: 'Thousand Swats', shortLabel: '1K Beetles', description: 'Swat 1,000 lifetime wood-beetles.', icon: 'trophy', tier: 'platinum', target: 1000, unit: 'beetles' },
      { id: 'hanish-tbeetles-2500', title: 'Supreme Pest Vanquisher', shortLabel: '2.5K Bugs', description: 'Swat 2,500 lifetime wood-beetles.', icon: 'gem', tier: 'mythic', target: 2500, unit: 'beetles' },
    ],
  ),

  // Waves Survived (6)
  ...makeThresholdBadges(
    'hanish-trees',
    '#5EEAD4',
    (ctx) => ctx.stats.maxHanishWaves,
    [
      { id: 'hanish-wave-1', title: 'First Dawn', shortLabel: 'Wave 1', description: 'Survive your first full grove wave in Hanish Trees.', icon: 'sun', tier: 'bronze', target: 1, unit: 'wave' },
      { id: 'hanish-wave-3', title: 'Three Seasons', shortLabel: 'Wave 3', description: 'Clear 3 waves in a single Hanish Trees run.', icon: 'sun', tier: 'silver', target: 3, unit: 'waves' },
      { id: 'hanish-wave-5', title: 'Storm Braver', shortLabel: 'Wave 5', description: 'Clear 5 waves in a single Hanish Trees run.', icon: 'wind', tier: 'gold', target: 5, unit: 'waves' },
      { id: 'hanish-wave-8', title: 'Monsoon Master', shortLabel: 'Wave 8', description: 'Clear 8 waves in a single Hanish Trees run.', icon: 'shield', tier: 'platinum', target: 8, unit: 'waves' },
      { id: 'hanish-wave-12', title: 'Timeless Grove', shortLabel: 'Wave 12', description: 'Clear 12 waves in a single Hanish Trees run.', icon: 'crown', tier: 'mythic', target: 12, unit: 'waves' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'hanish-trees',
    '#34D399',
    (ctx) => ctx.stats.totalHanishWaves,
    [
      { id: 'hanish-twaves-25', title: 'Seasoned Warden', shortLabel: '25 Waves', description: 'Survive 25 lifetime grove waves across all runs.', icon: 'sun', tier: 'gold', target: 25, unit: 'waves' },
    ],
  ),

  // Hanish Runs & Best Kuhh Score (6)
  ...makeThresholdBadges(
    'hanish-trees',
    '#34D399',
    (ctx) => Math.max(ctx.stats.totalHanishRuns, (ctx.player?.bestHanish ?? 0) > 0 ? 1 : 0),
    [
      { id: 'hanish-runs-1', title: 'Grove Arrival', shortLabel: '1st Grove', description: 'Complete your first run of Hanish Trees.', icon: 'flag', tier: 'bronze', target: 1, unit: 'run' },
      { id: 'hanish-runs-5', title: 'Devoted Gardener', shortLabel: '5 Groves', description: 'Complete 5 runs of Hanish Trees.', icon: 'medal', tier: 'silver', target: 5, unit: 'runs' },
      { id: 'hanish-runs-15', title: 'Elder of Hanish', shortLabel: '15 Groves', description: 'Complete 15 runs of Hanish Trees.', icon: 'award', tier: 'gold', target: 15, unit: 'runs' },
    ],
  ),
  ...makeThresholdBadges(
    'hanish-trees',
    '#5EEAD4',
    (ctx) => ctx.player?.bestHanish ?? 0,
    [
      { id: 'hanish-kuhh-600', title: 'Blooming Bounty', shortLabel: '600 Kuhh', description: 'Earn 600+ Kuhh Points in a single Hanish Trees run.', icon: 'award', tier: 'silver', target: 600, unit: 'Kuhh' },
      { id: 'hanish-kuhh-1500', title: 'Grove Magnate', shortLabel: '1.5K Kuhh', description: 'Earn 1,500+ Kuhh Points in a single Hanish Trees run.', icon: 'trophy', tier: 'platinum', target: 1500, unit: 'Kuhh' },
      { id: 'hanish-kuhh-3500', title: 'Hanish Immortal', shortLabel: '3.5K Kuhh', description: 'Earn 3,500+ Kuhh Points in a single Hanish Trees run.', icon: 'crown', tier: 'mythic', target: 3500, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 5. ATHARVA MENDHAK ACHIEVEMENTS (10 Badges)
// ============================================================================
const ATHARVA_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'atharva-mendhak',
    '#84CC16',
    (ctx) => ctx.stats.maxAtharvaBugs,
    [
      { id: 'atharva-bugs-5', title: 'Pond Nibbler', shortLabel: '5 Bugs', description: 'Snatch 5 bugs with Atharva in a single run.', icon: 'bug', tier: 'bronze', target: 5, unit: 'bugs' },
      { id: 'atharva-bugs-18', title: 'Elastic Tongue', shortLabel: '18 Bugs', description: 'Snatch 18 bugs with Atharva in one run.', icon: 'bug', tier: 'silver', target: 18, unit: 'bugs' },
      { id: 'atharva-bugs-40', title: 'Monsoon Feast', shortLabel: '40 Bugs', description: 'Snatch 40 bugs in a single Atharva Mendhak run.', icon: 'crown', tier: 'gold', target: 40, unit: 'bugs' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'atharva-mendhak',
    '#FACC15',
    (ctx) => ctx.stats.maxAtharvaDragonflies,
    [
      { id: 'atharva-dfly-2', title: 'Golden Glider', shortLabel: '2 D-flies', description: 'Catch 2 Golden Dragonflies in one pond run.', icon: 'sparkles', tier: 'silver', target: 2, unit: 'dragonflies' },
      { id: 'atharva-dfly-6', title: 'Dragonfly Hunter', shortLabel: '6 D-flies', description: 'Catch 6 Golden Dragonflies in a single run.', icon: 'gem', tier: 'platinum', target: 6, unit: 'dragonflies' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'atharva-mendhak',
    '#84CC16',
    (ctx) => ctx.stats.maxAtharvaPads,
    [
      { id: 'atharva-pads-12', title: 'Lily Hopper', shortLabel: '12 Pads', description: 'Leap across 12 lily pads in one run.', icon: 'leaf', tier: 'bronze', target: 12, unit: 'pads' },
      { id: 'atharva-pads-35', title: 'Pond Acrobat', shortLabel: '35 Pads', description: 'Leap across 35 lily pads in a single run.', icon: 'wind', tier: 'gold', target: 35, unit: 'pads' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'atharva-mendhak',
    '#BEF264',
    (ctx) => ctx.player?.bestAtharva ?? 0,
    [
      { id: 'atharva-kuhh-200', title: 'Ribbit Rising', shortLabel: '200 Kuhh', description: 'Earn 200+ Kuhh Points in one Atharva Mendhak run.', icon: 'award', tier: 'bronze', target: 200, unit: 'Kuhh' },
      { id: 'atharva-kuhh-600', title: 'Lotus Champion', shortLabel: '600 Kuhh', description: 'Earn 600+ Kuhh Points in one Atharva Mendhak run.', icon: 'trophy', tier: 'gold', target: 600, unit: 'Kuhh' },
      { id: 'atharva-kuhh-1400', title: 'Frog King Atharva', shortLabel: '1.4K Kuhh', description: 'Earn 1,400+ Kuhh Points in one Atharva Mendhak run.', icon: 'crown', tier: 'mythic', target: 1400, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 6. RUDRA MAID ACHIEVEMENTS (10 Badges)
// ============================================================================
const RUDRA_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'rudra-maid',
    '#F472B6',
    (ctx) => ctx.stats.maxRudraTips,
    [
      { id: 'rudra-tips-500', title: 'Cafe Apprentice', shortLabel: '500 Tips', description: 'Earn 500 Cafe Tips in a single Rudra Maid shift.', icon: 'sparkles', tier: 'bronze', target: 500, unit: 'tips' },
      { id: 'rudra-tips-2500', title: 'Cat-Ear Star', shortLabel: '2.5K Tips', description: 'Earn 2,500 Cafe Tips in a single shift.', icon: 'star', tier: 'silver', target: 2500, unit: 'tips' },
      { id: 'rudra-tips-10000', title: 'Moe Cafe Tycoon', shortLabel: '10K Tips', description: 'Earn 10,000 Cafe Tips in one legendary shift.', icon: 'crown', tier: 'platinum', target: 10000, unit: 'tips' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'rudra-maid',
    '#FACC15',
    (ctx) => ctx.stats.maxRudraVips,
    [
      { id: 'rudra-vip-2', title: 'Golden Bell Service', shortLabel: '2 VIPs', description: 'Catch 2 Golden Cat-Bell VIP orders in one shift.', icon: 'award', tier: 'bronze', target: 2, unit: 'VIPs' },
      { id: 'rudra-vip-5', title: 'VIP Whisperer', shortLabel: '5 VIPs', description: 'Catch 5 Golden Cat-Bell VIP orders in a single shift.', icon: 'trophy', tier: 'gold', target: 5, unit: 'VIPs' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'rudra-maid',
    '#F472B6',
    (ctx) => ctx.stats.maxRudraUpgrades,
    [
      { id: 'rudra-up-6', title: 'Cafe Investor', shortLabel: '6 Upgrades', description: 'Purchase 6 upgrades during one Rudra Maid shift.', icon: 'zap', tier: 'silver', target: 6, unit: 'upgrades' },
      { id: 'rudra-up-14', title: 'Maid Empire', shortLabel: '14 Upgrades', description: 'Purchase 14 upgrades in a single shift.', icon: 'gem', tier: 'gold', target: 14, unit: 'upgrades' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'rudra-maid',
    '#F9A8D4',
    (ctx) => ctx.player?.bestRudra ?? 0,
    [
      { id: 'rudra-kuhh-200', title: 'Nyaa Rookie', shortLabel: '200 Kuhh', description: 'Earn 200+ Kuhh Points in one Rudra Maid shift.', icon: 'award', tier: 'bronze', target: 200, unit: 'Kuhh' },
      { id: 'rudra-kuhh-650', title: 'Head Maid Rudra', shortLabel: '650 Kuhh', description: 'Earn 650+ Kuhh Points in one Rudra Maid shift.', icon: 'trophy', tier: 'gold', target: 650, unit: 'Kuhh' },
      { id: 'rudra-kuhh-1500', title: 'Mythic Cat-Ear Idol', shortLabel: '1.5K Kuhh', description: 'Earn 1,500+ Kuhh Points in one Rudra Maid shift.', icon: 'crown', tier: 'mythic', target: 1500, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 7. MODI CHAIWALA ACHIEVEMENTS (10 Badges)
// ============================================================================
const MODI_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'modi-chaiwala',
    '#F59E0B',
    (ctx) => ctx.stats.maxModiCups,
    [
      { id: 'modi-cups-6', title: 'Morning Tapri', shortLabel: '6 Chais', description: 'Serve 6 piping-hot kulhad chais in one shift.', icon: 'coffee', tier: 'bronze', target: 6, unit: 'chais' },
      { id: 'modi-cups-18', title: 'Kadak Rush Master', shortLabel: '18 Chais', description: 'Serve 18 kulhad chais in a single Modi Chaiwala shift.', icon: 'coffee', tier: 'silver', target: 18, unit: 'chais' },
      { id: 'modi-cups-35', title: 'National Chai Legend', shortLabel: '35 Chais', description: 'Serve 35 kulhad chais in a single street shift.', icon: 'crown', tier: 'platinum', target: 35, unit: 'chais' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'modi-chaiwala',
    '#84CC16',
    (ctx) => ctx.stats.maxModiClogs,
    [
      { id: 'modi-clog-1', title: 'Sewage Plumber', shortLabel: '1 Clog', description: 'Clear your first sewage bio-gas pipe clog.', icon: 'flame', tier: 'bronze', target: 1, unit: 'clog' },
      { id: 'modi-clog-4', title: 'Bio-Gas Engineer', shortLabel: '4 Clogs', description: 'Clear 4 sewage pipe clogs in a single shift.', icon: 'zap', tier: 'gold', target: 4, unit: 'clogs' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'modi-chaiwala',
    '#FACC15',
    (ctx) => ctx.stats.maxModiMasala,
    [
      { id: 'modi-masala-5', title: 'Adrak Specialist', shortLabel: '5 Masala', description: 'Serve 5 Adrak Masala & VIP chai orders in one shift.', icon: 'sparkles', tier: 'silver', target: 5, unit: 'specials' },
      { id: 'modi-masala-14', title: 'VIP Tapri Chef', shortLabel: '14 Masala', description: 'Serve 14 Adrak Masala & VIP orders in one shift.', icon: 'star', tier: 'gold', target: 14, unit: 'specials' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'modi-chaiwala',
    '#F59E0B',
    (ctx) => ctx.player?.bestModi ?? 0,
    [
      { id: 'modi-kuhh-200', title: 'Street Entrepreneur', shortLabel: '200 Kuhh', description: 'Earn 200+ Kuhh Points in one Modi Chaiwala shift.', icon: 'award', tier: 'bronze', target: 200, unit: 'Kuhh' },
      { id: 'modi-kuhh-700', title: 'Sewage Gas Mogul', shortLabel: '700 Kuhh', description: 'Earn 700+ Kuhh Points in one Modi Chaiwala shift.', icon: 'trophy', tier: 'gold', target: 700, unit: 'Kuhh' },
      { id: 'modi-kuhh-1600', title: 'Supreme Chaiwala', shortLabel: '1.6K Kuhh', description: 'Earn 1,600+ Kuhh Points in one Modi Chaiwala shift.', icon: 'crown', tier: 'mythic', target: 1600, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 8. VIVEK EXERCISE ACHIEVEMENTS (10 Badges)
// ============================================================================
const VIVEK_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'vivek-exercise',
    '#22D3EE',
    (ctx) => ctx.stats.maxVivekReps,
    [
      { id: 'vivek-reps-10', title: 'Warm-Up Pump', shortLabel: '10 Reps', description: 'Complete 10 full barbell reps with Vivek in one session.', icon: 'dumbbell', tier: 'bronze', target: 10, unit: 'reps' },
      { id: 'vivek-reps-20', title: 'Akhada Regular', shortLabel: '20 Reps', description: 'Complete 20 full barbell reps in one Vivek Exercise run.', icon: 'dumbbell', tier: 'silver', target: 20, unit: 'reps' },
      { id: 'vivek-reps-35', title: 'Neon Iron Legend', shortLabel: '35 Reps', description: 'Pump 35 full barbell reps in a single gym session.', icon: 'crown', tier: 'platinum', target: 35, unit: 'reps' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'vivek-exercise',
    '#FACC15',
    (ctx) => ctx.stats.maxVivekSets,
    [
      { id: 'vivek-pr-5', title: 'Scooty Lifter', shortLabel: '3 Sets', description: 'Reach Set 3 (Activa Scooters!) in one Vivek Exercise run.', icon: 'zap', tier: 'silver', target: 3, unit: 'sets' },
      { id: 'vivek-pr-15', title: 'Planetary Deadlift', shortLabel: '5 Sets', description: 'Reach Set 5 (Mini Planets!) in a single gym session.', icon: 'flame', tier: 'gold', target: 5, unit: 'sets' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'vivek-exercise',
    '#34D399',
    (ctx) => ctx.stats.maxVivekJunk,
    [
      { id: 'vivek-junk-5', title: 'Protein Sipper', shortLabel: '3 Whey', description: 'Tap 3 floating Golden Whey Shakes in one session.', icon: 'sparkles', tier: 'bronze', target: 3, unit: 'whey' },
      { id: 'vivek-junk-15', title: 'Whey Collector', shortLabel: '7 Whey', description: 'Tap 7 floating Golden Whey Shakes in a single run.', icon: 'star', tier: 'gold', target: 7, unit: 'whey' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'vivek-exercise',
    '#22D3EE',
    (ctx) => ctx.player?.bestVivek ?? 0,
    [
      { id: 'vivek-kuhh-250', title: 'Rookie Lifter', shortLabel: '250 Kuhh', description: 'Earn 250+ Kuhh Points in one Vivek Exercise run.', icon: 'award', tier: 'bronze', target: 250, unit: 'Kuhh' },
      { id: 'vivek-kuhh-750', title: 'Beast Mode Champ', shortLabel: '750 Kuhh', description: 'Earn 750+ Kuhh Points in one Vivek Exercise run.', icon: 'trophy', tier: 'gold', target: 750, unit: 'Kuhh' },
      { id: 'vivek-kuhh-1600', title: 'Supreme Gym Bro', shortLabel: '1.6K Kuhh', description: 'Earn 1,600+ Kuhh Points in one Vivek Exercise run.', icon: 'gem', tier: 'mythic', target: 1600, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 9. TANISHQ ANDHBHAKT ACHIEVEMENTS (10 Badges)
// ============================================================================
const TANISHQ_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'tanishq-andhbhakt',
    '#FF6B00',
    (ctx) => ctx.stats.maxTanishqLotuses,
    [
      { id: 'tanishq-lotus-12', title: 'Chowk Lanterns', shortLabel: '15 Lit', description: 'Light up 15 festival sky targets with the Orange Lotus.', icon: 'flower', tier: 'bronze', target: 15, unit: 'lit' },
      { id: 'tanishq-lotus-35', title: 'Parade Marshal', shortLabel: '40 Lit', description: 'Light up 40 festival sky targets in a single rally.', icon: 'flower', tier: 'silver', target: 40, unit: 'lit' },
      { id: 'tanishq-lotus-70', title: 'Saffron Tsunami', shortLabel: '80 Lit', description: 'Light up 80 festival sky targets in one epic rally.', icon: 'crown', tier: 'platinum', target: 80, unit: 'lit' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'tanishq-andhbhakt',
    '#FACC15',
    (ctx) => ctx.stats.maxTanishqGolden,
    [
      { id: 'tanishq-gold-2', title: 'Multi-Lotus Power', shortLabel: '2 Drops', description: 'Catch 2 rally powerups on Tanishq’s Saffron Palki.', icon: 'sparkles', tier: 'silver', target: 2, unit: 'drops' },
      { id: 'tanishq-gold-6', title: 'Mega Lotus Master', shortLabel: '6 Drops', description: 'Catch 6 rally powerups in a single rally.', icon: 'gem', tier: 'gold', target: 6, unit: 'drops' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'tanishq-andhbhakt',
    '#FF6B00',
    (ctx) => ctx.stats.maxTanishqDrones,
    [
      { id: 'tanishq-drone-4', title: 'Festival Wave 1', shortLabel: '1 Wave', description: 'Clear a full festival sky wave with the Orange Lotus.', icon: 'zap', tier: 'bronze', target: 1, unit: 'wave' },
      { id: 'tanishq-drone-12', title: 'Unstoppable Rally', shortLabel: '3 Waves', description: 'Clear 3 full festival sky waves in a single run.', icon: 'flame', tier: 'gold', target: 3, unit: 'waves' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'tanishq-andhbhakt',
    '#FF6B00',
    (ctx) => ctx.player?.bestTanishq ?? 0,
    [
      { id: 'tanishq-kuhh-250', title: 'Lotus Carrier', shortLabel: '250 Kuhh', description: 'Earn 250+ Kuhh Points in one Tanishq Andhbhakt run.', icon: 'award', tier: 'bronze', target: 250, unit: 'Kuhh' },
      { id: 'tanishq-kuhh-750', title: 'Saffron Star', shortLabel: '750 Kuhh', description: 'Earn 750+ Kuhh Points in one Tanishq Andhbhakt run.', icon: 'trophy', tier: 'gold', target: 750, unit: 'Kuhh' },
      { id: 'tanishq-kuhh-1600', title: 'Cosmic Lotus Avatar', shortLabel: '1.6K Kuhh', description: 'Earn 1,600+ Kuhh Points in one Tanishq Andhbhakt run.', icon: 'crown', tier: 'mythic', target: 1600, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// 10. SPANDAN CODER ACHIEVEMENTS (10 Badges)
// ============================================================================
const SPANDAN_ACHIEVEMENTS: AchievementDefinition[] = [
  ...makeThresholdBadges(
    'spandan-coder',
    '#A855F7',
    (ctx) => ctx.stats.maxSpandanCommits,
    [
      { id: 'spandan-commits-10', title: 'First PR Merged', shortLabel: '8 Solved', description: 'Solve 8 coding puzzles with Spandan in one sprint.', icon: 'code', tier: 'bronze', target: 8, unit: 'solved' },
      { id: 'spandan-commits-30', title: '10x Velocity', shortLabel: '20 Solved', description: 'Solve 20 coding puzzles in one late-night sprint.', icon: 'code', tier: 'silver', target: 20, unit: 'solved' },
      { id: 'spandan-commits-60', title: 'Full-Stack Demon', shortLabel: '35 Solved', description: 'Solve 35 coding puzzles in a single run.', icon: 'crown', tier: 'platinum', target: 35, unit: 'solved' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'spandan-coder',
    '#34D399',
    (ctx) => ctx.stats.maxSpandanBugs,
    [
      { id: 'spandan-bugs-5', title: 'Hotfix Hero', shortLabel: '4 Bugs', description: 'Squash 4 red glitching bug lines in Spandan’s editor.', icon: 'bug', tier: 'bronze', target: 4, unit: 'bugs' },
      { id: 'spandan-bugs-15', title: 'Zero-Day Exterminator', shortLabel: '10 Bugs', description: 'Squash 10 red glitching bug lines in one sprint.', icon: 'shield', tier: 'gold', target: 10, unit: 'bugs' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'spandan-coder',
    '#38BDF8',
    (ctx) => ctx.stats.maxSpandanFeatures,
    [
      { id: 'spandan-ship-2', title: 'Shipped to Prod', shortLabel: 'v2.0 Prod', description: 'Launch 2 Production Deploys in one Spandan Coder sprint.', icon: 'rocket', tier: 'silver', target: 2, unit: 'deploys' },
      { id: 'spandan-ship-5', title: 'Release Train Master', shortLabel: 'v5.0 Prod', description: 'Launch 5 Production Deploys in one coding sprint.', icon: 'rocket', tier: 'gold', target: 5, unit: 'deploys' },
    ],
    { recordSuffix: 'best' },
  ),
  ...makeThresholdBadges(
    'spandan-coder',
    '#A855F7',
    (ctx) => ctx.player?.bestSpandan ?? 0,
    [
      { id: 'spandan-kuhh-250', title: 'Midnight Hacker', shortLabel: '250 Kuhh', description: 'Earn 250+ Kuhh Points in one Spandan Coder run.', icon: 'award', tier: 'bronze', target: 250, unit: 'Kuhh' },
      { id: 'spandan-kuhh-750', title: 'Vibe-Code Architect', shortLabel: '750 Kuhh', description: 'Earn 750+ Kuhh Points in one Spandan Coder run.', icon: 'trophy', tier: 'gold', target: 750, unit: 'Kuhh' },
      { id: 'spandan-kuhh-1600', title: '100x Principal Dev', shortLabel: '1.6K Kuhh', description: 'Earn 1,600+ Kuhh Points in one Spandan Coder run.', icon: 'gem', tier: 'mythic', target: 1600, unit: 'Kuhh' },
    ],
    { recordSuffix: 'best' },
  ),
];

// ============================================================================
// COMBINED REGISTRY: 230 Badges across Basecamp + 9 Arcade Worlds
// ============================================================================
export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  ...GENERAL_ACHIEVEMENTS,
  ...KELU_ACHIEVEMENTS,
  ...SACHIN_ACHIEVEMENTS,
  ...HANISH_ACHIEVEMENTS,
  ...ATHARVA_ACHIEVEMENTS,
  ...RUDRA_ACHIEVEMENTS,
  ...MODI_ACHIEVEMENTS,
  ...VIVEK_ACHIEVEMENTS,
  ...TANISHQ_ACHIEVEMENTS,
  ...SPANDAN_ACHIEVEMENTS,
];

const META_BADGE_IDS = new Set(['badge-hunter-25', 'badge-master-75']);

export function getAchievementsForTab(
  achievements: EvaluatedAchievement[],
  tab: AchievementTab,
): EvaluatedAchievement[] {
  if (tab === 'all') return achievements;
  return achievements.filter((a) => a.category === tab);
}

function evaluateWithContext(
  storedSet: Set<AchievementId>,
  baseCtx: Omit<EvaluationContext, 'unlockedNonMetaCount'>,
): { evaluated: EvaluatedAchievement[]; newlyDiscoveredIds: AchievementId[] } {
  // Pass 1: Evaluate all non-meta badges
  const preliminary = new Map<
    AchievementId,
    { unlocked: boolean; progressLabel: string; progressPct: number }
  >();
  let unlockedNonMetaCount = 0;

  for (const def of ACHIEVEMENT_DEFINITIONS) {
    if (META_BADGE_IDS.has(def.id)) continue;
    const res = def.evaluate({ ...baseCtx, unlockedNonMetaCount: 0 });
    const unlocked = res.conditionMet || storedSet.has(def.id);
    if (unlocked) unlockedNonMetaCount += 1;
    preliminary.set(def.id, {
      unlocked,
      progressLabel: unlocked && !res.progressLabel ? 'Unlocked' : res.progressLabel,
      progressPct: unlocked ? 100 : res.progressPct,
    });
  }

  // Pass 2: Evaluate meta badges with accurate unlockedNonMetaCount
  const fullCtx: EvaluationContext = { ...baseCtx, unlockedNonMetaCount };
  const newlyDiscoveredIds: AchievementId[] = [];

  const evaluated: EvaluatedAchievement[] = ACHIEVEMENT_DEFINITIONS.map((def) => {
    let entry = preliminary.get(def.id);
    if (!entry) {
      const res = def.evaluate(fullCtx);
      const unlocked = res.conditionMet || storedSet.has(def.id);
      entry = {
        unlocked,
        progressLabel: unlocked && !res.progressLabel ? 'Unlocked' : res.progressLabel,
        progressPct: unlocked ? 100 : res.progressPct,
      };
    }

    if (entry.unlocked && !storedSet.has(def.id)) {
      newlyDiscoveredIds.push(def.id);
    }

    return {
      id: def.id,
      title: def.title,
      shortLabel: def.shortLabel,
      description: def.description,
      icon: def.icon,
      accentHex: def.accentHex,
      category: def.category,
      tier: def.tier,
      relatedGame: def.relatedGame,
      unlocked: entry.unlocked,
      progressLabel: entry.progressLabel,
      progressPct: entry.progressPct,
    };
  });

  return { evaluated, newlyDiscoveredIds };
}

function recordsDiffer(a: StoredAchievementRecord, b: StoredAchievementRecord): boolean {
  return (
    a.unlockedIds.length !== b.unlockedIds.length ||
    a.maxKeluBananas !== b.maxKeluBananas ||
    a.totalKeluBananas !== b.totalKeluBananas ||
    a.maxKeluDistance !== b.maxKeluDistance ||
    a.totalKeluDistance !== b.totalKeluDistance ||
    a.maxKeluCombo !== b.maxKeluCombo ||
    a.maxKeluDashes !== b.maxKeluDashes ||
    a.totalKeluDashes !== b.totalKeluDashes ||
    a.totalKeluRuns !== b.totalKeluRuns ||
    a.maxSachinKm !== b.maxSachinKm ||
    a.totalSachinKm !== b.totalSachinKm ||
    a.maxSachinNearMisses !== b.maxSachinNearMisses ||
    a.totalSachinNearMisses !== b.totalSachinNearMisses ||
    a.maxSachinChai !== b.maxSachinChai ||
    a.totalSachinChai !== b.totalSachinChai ||
    a.totalChandigarhArrivals !== b.totalChandigarhArrivals ||
    a.totalSachinRuns !== b.totalSachinRuns ||
    a.maxHanishBlooms !== b.maxHanishBlooms ||
    a.totalHanishBlooms !== b.totalHanishBlooms ||
    a.maxHanishCombo !== b.maxHanishCombo ||
    a.maxHanishBeetles !== b.maxHanishBeetles ||
    a.totalHanishBeetles !== b.totalHanishBeetles ||
    a.maxHanishWaves !== b.maxHanishWaves ||
    a.totalHanishWaves !== b.totalHanishWaves ||
    a.totalHanishRuns !== b.totalHanishRuns ||
    a.maxAtharvaBugs !== b.maxAtharvaBugs ||
    a.maxAtharvaDragonflies !== b.maxAtharvaDragonflies ||
    a.maxAtharvaPads !== b.maxAtharvaPads ||
    a.maxAtharvaCombo !== b.maxAtharvaCombo ||
    a.totalAtharvaRuns !== b.totalAtharvaRuns ||
    a.maxRudraTips !== b.maxRudraTips ||
    a.maxRudraVips !== b.maxRudraVips ||
    a.maxRudraUpgrades !== b.maxRudraUpgrades ||
    a.maxRudraFevers !== b.maxRudraFevers ||
    a.totalRudraRuns !== b.totalRudraRuns ||
    a.maxModiCups !== b.maxModiCups ||
    a.maxModiMasala !== b.maxModiMasala ||
    a.maxModiClogs !== b.maxModiClogs ||
    a.maxModiWaves !== b.maxModiWaves ||
    a.totalModiRuns !== b.totalModiRuns ||
    a.maxVivekReps !== b.maxVivekReps ||
    a.maxVivekPerfects !== b.maxVivekPerfects ||
    a.maxVivekJunk !== b.maxVivekJunk ||
    a.maxVivekSets !== b.maxVivekSets ||
    a.totalVivekRuns !== b.totalVivekRuns ||
    a.maxTanishqLotuses !== b.maxTanishqLotuses ||
    a.maxTanishqGolden !== b.maxTanishqGolden ||
    a.maxTanishqDrones !== b.maxTanishqDrones ||
    a.maxTanishqSupernovas !== b.maxTanishqSupernovas ||
    a.totalTanishqRuns !== b.totalTanishqRuns ||
    a.maxSpandanCommits !== b.maxSpandanCommits ||
    a.maxSpandanBugs !== b.maxSpandanBugs ||
    a.maxSpandanFeatures !== b.maxSpandanFeatures ||
    a.maxSpandanFlows !== b.maxSpandanFlows ||
    a.totalSpandanRuns !== b.totalSpandanRuns
  );
}

/**
 * Evaluates all expedition achievements for the current player from cloud profile,
 * cloud run history, live global rank, and local persistent records.
 */
export function evaluatePlayerAchievements(
  player: PlayerProfile | null,
  players: PlayerProfile[],
  scores: ScoreEntry[],
): EvaluatedAchievement[] {
  const stored = readStoredRecord(player?.playerId ?? null);
  const cloud = extractCloudStats(player?.playerId ?? null, scores);
  const merged = mergeRecords(stored, cloud);
  const storedSet = new Set<AchievementId>(merged.unlockedIds);

  const rankIndex = player
    ? players.findIndex((p) => p.playerId === player.playerId)
    : -1;
  const globalRank = rankIndex >= 0 ? rankIndex + 1 : null;

  const distinctGamesPlayed =
    (player && player.bestKelu > 0 ? 1 : 0) +
    (player && player.bestSachin > 0 ? 1 : 0) +
    (player && player.bestHanish > 0 ? 1 : 0) +
    (player && player.bestAtharva > 0 ? 1 : 0) +
    (player && player.bestRudra > 0 ? 1 : 0) +
    (player && player.bestModi > 0 ? 1 : 0) +
    (player && player.bestVivek > 0 ? 1 : 0) +
    (player && player.bestTanishq > 0 ? 1 : 0) +
    (player && player.bestSpandan > 0 ? 1 : 0);

  const { evaluated, newlyDiscoveredIds } = evaluateWithContext(storedSet, {
    player,
    globalRank,
    stats: merged,
    distinctGamesPlayed,
  });

  if (player) {
    const nextRecord: StoredAchievementRecord = {
      ...merged,
      unlockedIds:
        newlyDiscoveredIds.length > 0
          ? Array.from(new Set([...merged.unlockedIds, ...newlyDiscoveredIds]))
          : merged.unlockedIds,
    };
    if (recordsDiffer(stored, nextRecord)) {
      writeStoredRecord(player.playerId, nextRecord);
    }
  }

  return evaluated;
}

/**
 * Records metrics from a freshly completed run and returns any achievements
 * newly unlocked by this run so GameShell can celebrate them immediately.
 */
export function recordRunAchievements(
  player: PlayerProfile,
  run: RunResult,
): EvaluatedAchievement[] {
  const before = readStoredRecord(player.playerId);
  const beforeSet = new Set<AchievementId>(before.unlockedIds);
  const next: StoredAchievementRecord = { ...before, unlockedIds: [...before.unlockedIds] };

  if (run.gameId === 'kelu-adventure') {
    const fallback = parseKeluFromSummary(run.summaryMetric);
    const bananas = run.metrics?.bananas ?? fallback.bananas;
    const distanceMeters = run.metrics?.distanceMeters ?? fallback.distanceMeters;
    const maxCombo = run.metrics?.maxCombo ?? fallback.maxCombo;
    const dashes = run.metrics?.dashes ?? fallback.dashes;

    next.totalKeluRuns += 1;
    next.maxKeluBananas = Math.max(next.maxKeluBananas, bananas);
    next.totalKeluBananas += bananas;
    next.maxKeluDistance = Math.max(next.maxKeluDistance, distanceMeters);
    next.totalKeluDistance += distanceMeters;
    next.maxKeluCombo = Math.max(next.maxKeluCombo, maxCombo);
    next.maxKeluDashes = Math.max(next.maxKeluDashes, dashes);
    next.totalKeluDashes += dashes;
  } else if (run.gameId === 'sachins-drive') {
    const fallback = parseSachinFromSummary(run.summaryMetric);
    const distanceKm = run.metrics?.distanceKm ?? fallback.distanceKm;
    const nearMisses = run.metrics?.nearMisses ?? fallback.nearMisses;
    const chaiBoosts = run.metrics?.chaiBoosts ?? fallback.chaiBoosts;
    const reachedChandigarh =
      (run.metrics?.reachedChandigarh ?? fallback.reachedChandigarh) > 0 || distanceKm >= 1420
        ? 1
        : 0;

    next.totalSachinRuns += 1;
    next.maxSachinKm = Math.max(next.maxSachinKm, distanceKm);
    next.totalSachinKm += distanceKm;
    next.maxSachinNearMisses = Math.max(next.maxSachinNearMisses, nearMisses);
    next.totalSachinNearMisses += nearMisses;
    next.maxSachinChai = Math.max(next.maxSachinChai, chaiBoosts);
    next.totalSachinChai += chaiBoosts;
    next.totalChandigarhArrivals += reachedChandigarh;
  } else if (run.gameId === 'hanish-trees') {
    const fallback = parseHanishFromSummary(run.summaryMetric);
    const blooms = run.metrics?.blooms ?? fallback.blooms;
    const maxCombo = run.metrics?.maxCombo ?? fallback.maxCombo;
    const beetlesSwatted = run.metrics?.beetlesSwatted ?? fallback.beetlesSwatted;
    const wavesCleared = run.metrics?.wavesCleared ?? fallback.wavesCleared;

    next.totalHanishRuns += 1;
    next.maxHanishBlooms = Math.max(next.maxHanishBlooms, blooms);
    next.totalHanishBlooms += blooms;
    next.maxHanishCombo = Math.max(next.maxHanishCombo, maxCombo);
    next.maxHanishBeetles = Math.max(next.maxHanishBeetles, beetlesSwatted);
    next.totalHanishBeetles += beetlesSwatted;
    next.maxHanishWaves = Math.max(next.maxHanishWaves, wavesCleared);
    next.totalHanishWaves += wavesCleared;
  } else if (run.gameId === 'atharva-mendhak') {
    next.totalAtharvaRuns += 1;
    next.maxAtharvaBugs = Math.max(next.maxAtharvaBugs, run.metrics?.bugs ?? 0);
    next.maxAtharvaDragonflies = Math.max(next.maxAtharvaDragonflies, run.metrics?.dragonflies ?? 0);
    next.maxAtharvaPads = Math.max(next.maxAtharvaPads, run.metrics?.padsCleared ?? 0);
    next.maxAtharvaCombo = Math.max(next.maxAtharvaCombo, run.metrics?.maxCombo ?? 0);
  } else if (run.gameId === 'rudra-maid') {
    next.totalRudraRuns += 1;
    next.maxRudraTips = Math.max(next.maxRudraTips, run.metrics?.tips ?? 0);
    next.maxRudraVips = Math.max(next.maxRudraVips, run.metrics?.vipServed ?? 0);
    next.maxRudraUpgrades = Math.max(next.maxRudraUpgrades, run.metrics?.upgradesBought ?? 0);
    next.maxRudraFevers = Math.max(next.maxRudraFevers, run.metrics?.fevers ?? 0);
  } else if (run.gameId === 'modi-chaiwala') {
    next.totalModiRuns += 1;
    next.maxModiCups = Math.max(next.maxModiCups, run.metrics?.cupsServed ?? 0);
    next.maxModiMasala = Math.max(next.maxModiMasala, run.metrics?.masalaSpecials ?? 0);
    next.maxModiClogs = Math.max(next.maxModiClogs, run.metrics?.clogsCleared ?? 0);
    next.maxModiWaves = Math.max(next.maxModiWaves, run.metrics?.rushWaves ?? 0);
  } else if (run.gameId === 'vivek-exercise') {
    next.totalVivekRuns += 1;
    next.maxVivekReps = Math.max(next.maxVivekReps, run.metrics?.reps ?? 0);
    next.maxVivekSets = Math.max(next.maxVivekSets, run.metrics?.setsCompleted ?? 0);
    next.maxVivekJunk = Math.max(next.maxVivekJunk, run.metrics?.wheyCaught ?? 0);
  } else if (run.gameId === 'tanishq-andhbhakt') {
    next.totalTanishqRuns += 1;
    next.maxTanishqLotuses = Math.max(next.maxTanishqLotuses, run.metrics?.targetsLit ?? 0);
    next.maxTanishqGolden = Math.max(next.maxTanishqGolden, run.metrics?.powerups ?? 0);
    next.maxTanishqDrones = Math.max(next.maxTanishqDrones, run.metrics?.wavesCleared ?? 0);
  } else if (run.gameId === 'spandan-coder') {
    next.totalSpandanRuns += 1;
    next.maxSpandanCommits = Math.max(next.maxSpandanCommits, run.metrics?.tasksSolved ?? 0);
    next.maxSpandanBugs = Math.max(next.maxSpandanBugs, run.metrics?.bugsFixed ?? 0);
    next.maxSpandanFeatures = Math.max(next.maxSpandanFeatures, run.metrics?.deploys ?? 0);
  }

  const distinctGamesPlayed =
    (player.bestKelu > 0 ? 1 : 0) +
    (player.bestSachin > 0 ? 1 : 0) +
    (player.bestHanish > 0 ? 1 : 0) +
    (player.bestAtharva > 0 ? 1 : 0) +
    (player.bestRudra > 0 ? 1 : 0) +
    (player.bestModi > 0 ? 1 : 0) +
    (player.bestVivek > 0 ? 1 : 0) +
    (player.bestTanishq > 0 ? 1 : 0) +
    (player.bestSpandan > 0 ? 1 : 0);

  const { evaluated, newlyDiscoveredIds } = evaluateWithContext(beforeSet, {
    player,
    globalRank: null,
    stats: next,
    distinctGamesPlayed,
  });

  next.unlockedIds = Array.from(new Set([...before.unlockedIds, ...newlyDiscoveredIds]));
  writeStoredRecord(player.playerId, next);

  const newlySet = new Set(newlyDiscoveredIds);
  return evaluated.filter((a) => newlySet.has(a.id));
}
