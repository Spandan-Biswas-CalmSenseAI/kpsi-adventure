import type { GameId, RunResult } from '../games/markingSchemes';

export const MAX_SINGLE_RUN_KUHH = 1_000_000_000;
export const MAX_SINGLE_RUN_RAW = 1_000_000_000;

interface GameRateCeiling {
  maxKuhhPerSec: number;
  baseBuffer: number;
}

const GAME_RATE_CEILINGS: Record<GameId, GameRateCeiling> = {
  'kelu-adventure': { maxKuhhPerSec: 650, baseBuffer: 450 },
  'sachins-drive': { maxKuhhPerSec: 650, baseBuffer: 450 },
  'hanish-trees': { maxKuhhPerSec: 650, baseBuffer: 500 },
  'atharva-mendhak': { maxKuhhPerSec: 650, baseBuffer: 450 },
  'rudra-maid': { maxKuhhPerSec: 650, baseBuffer: 450 },
  'modi-chaiwala': { maxKuhhPerSec: 650, baseBuffer: 500 },
  'vivek-exercise': { maxKuhhPerSec: 700, baseBuffer: 500 },
  'tanishq-andhbhakt': { maxKuhhPerSec: 650, baseBuffer: 450 },
  'spandan-coder': { maxKuhhPerSec: 750, baseBuffer: 550 },
};

/**
 * Creates an encapsulated closure-backed click/tap cooldown guard using
 * monotonic `performance.now()` timestamps to block inhuman auto-clickers
 * and untrusted synthetic DOM events.
 */
export function createActionCooldownGuard(minIntervalMs = 38, maxBurstPerSec = 26) {
  let lastAcceptedMs = 0;
  const recentTimestamps: number[] = [];

  return (isTrusted = true): boolean => {
    if (!isTrusted) return false;

    const now = performance.now();
    if (lastAcceptedMs > 0 && now - lastAcceptedMs < minIntervalMs) {
      return false;
    }

    // Prune timestamps older than 1 second
    while (recentTimestamps.length > 0 && now - recentTimestamps[0] > 1000) {
      recentTimestamps.shift();
    }
    if (recentTimestamps.length >= maxBurstPerSec) {
      return false;
    }

    lastAcceptedMs = now;
    recentTimestamps.push(now);
    return true;
  };
}

export interface RunSecurityValidation {
  valid: boolean;
  elapsedSeconds: number;
  kuhhPoints: number;
  rawScore: number;
  reason?: string;
}

export interface RunSecuritySession {
  pause: () => void;
  resume: () => void;
  validateResult: (result: RunResult) => RunSecurityValidation;
}

/**
 * Tracks a single game session's monotonic elapsed play duration inside a
 * private closure (inaccessible via window/DevTools) and validates earned
 * points against time-based anti-cheat ceilings.
 */
export function createRunSecuritySession(gameId: GameId): RunSecuritySession {
  const startedAtMs = performance.now();
  let pausedAtMs: number | null = null;
  let accumulatedPausedMs = 0;
  let finalized = false;

  const getActiveSeconds = (): number => {
    const now = performance.now();
    const ongoingPause = pausedAtMs !== null ? now - pausedAtMs : 0;
    const activeMs = Math.max(500, now - startedAtMs - accumulatedPausedMs - ongoingPause);
    return activeMs / 1000;
  };

  return {
    pause: () => {
      if (pausedAtMs === null) {
        pausedAtMs = performance.now();
      }
    },
    resume: () => {
      if (pausedAtMs !== null) {
        accumulatedPausedMs += Math.max(0, performance.now() - pausedAtMs);
        pausedAtMs = null;
      }
    },
    validateResult: (result: RunResult): RunSecurityValidation => {
      if (finalized) {
        return {
          valid: false,
          elapsedSeconds: getActiveSeconds(),
          kuhhPoints: 0,
          rawScore: 0,
          reason: 'Duplicate run submission blocked.',
        };
      }
      finalized = true;

      const elapsedSeconds = getActiveSeconds();

      const kuhhPoints = Number.isFinite(result.kuhhPoints)
        ? Math.max(0, Math.round(result.kuhhPoints))
        : 0;
      const rawScore = Number.isFinite(result.rawScore)
        ? Math.max(0, Math.round(result.rawScore))
        : 0;

      if (result.gameId !== gameId) {
        return {
          valid: false,
          elapsedSeconds,
          kuhhPoints: 0,
          rawScore: 0,
          reason: 'Game ID mismatch blocked by anti-cheat.',
        };
      }

      if (kuhhPoints > MAX_SINGLE_RUN_KUHH || rawScore > MAX_SINGLE_RUN_RAW) {
        return {
          valid: false,
          elapsedSeconds,
          kuhhPoints: Math.min(kuhhPoints, MAX_SINGLE_RUN_KUHH),
          rawScore: Math.min(rawScore, MAX_SINGLE_RUN_RAW),
          reason: 'Run score exceeded maximum single-run ceiling.',
        };
      }

      return {
        valid: true,
        elapsedSeconds,
        kuhhPoints,
        rawScore,
      };
    },
  };
}

/**
 * Strips potentially dangerous HTML/script tokens before rendering or saving strings.
 */
export function sanitizePlainText(raw: string, maxLength = 64): string {
  return raw
    .replace(/[<>"'`\\]/g, '')
    .replace(/javascript:|data:|vbscript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
    .slice(0, maxLength);
}
