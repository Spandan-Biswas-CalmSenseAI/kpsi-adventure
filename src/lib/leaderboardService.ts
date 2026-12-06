import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, ensureAnonymousAuth, handleFirestoreError, OperationType } from './firebase';
import { MAX_SINGLE_RUN_KUHH, MAX_SINGLE_RUN_RAW, sanitizePlainText } from './antiCheat';
import type { GameId } from '../games/markingSchemes';
import { sanitizeAndCensorName } from './nameFilter';

export type EmblemId = 'compass' | 'crown' | 'flame' | 'mountain' | 'leaf' | 'wheel';

export const EMBLEM_OPTIONS: { id: EmblemId; label: string }[] = [
  { id: 'compass', label: 'Compass' },
  { id: 'crown', label: 'Crown' },
  { id: 'flame', label: 'Torch' },
  { id: 'mountain', label: 'Summit' },
  { id: 'leaf', label: 'Canopy' },
  { id: 'wheel', label: 'Highway' },
];

export const KPC_CONVERSION_COST = 100_000_000;

// Private closure locks & cooldowns against rapid-click currency races
let kpcTransactionInFlight = false;
let lastKpcAttemptPerfMs = 0;
let shopPurchaseInFlight = false;
let lastShopPurchasePerfMs = 0;

export interface PlayerProfile {
  playerId: string;
  authUid?: string;
  displayName: string;
  emblem: EmblemId;
  nameColor?: string;
  nameAnim?: string;
  avatarIcon?: string;
  profileFrame?: string;
  totalKuhhPoints: number;
  kpcPoints: number;
  gamesPlayed: number;
  bestKelu: number;
  bestSachin: number;
  bestHanish: number;
  bestAtharva: number;
  bestRudra: number;
  bestModi: number;
  bestVivek: number;
  bestTanishq: number;
  bestSpandan: number;
  lastScoreId: string;
  lastMissionClaimId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ScoreEntry {
  scoreId: string;
  playerId: string;
  displayName: string;
  emblem: EmblemId;
  gameId: GameId;
  rawScore: number;
  kuhhPoints: number;
  summaryMetric: string;
  createdAt?: Timestamp | null;
}

const LOCAL_PLAYER_ID_KEY = 'kpsi_adventure_player_id_v2';
const LOCAL_PLAYER_CACHE_KEY = 'kpsi_adventure_player_cache_v2';

function generateSafeId(prefix: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      suffix += chars[bytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 16; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `${prefix}_${suffix}`;
}

export function getOrCreateLocalPlayerId(): string {
  try {
    const existing = localStorage.getItem(LOCAL_PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeId('kpsi');
    localStorage.setItem(LOCAL_PLAYER_ID_KEY, created);
    return created;
  } catch {
    return generateSafeId('kpsi');
  }
}

export function getCachedLocalProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(LOCAL_PLAYER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (parsed && parsed.playerId && parsed.displayName) {
      return {
        ...parsed,
        displayName: filterDisplayNameSafe(parsed.displayName),
        kpcPoints: Math.max(0, Math.floor(Number(parsed.kpcPoints || 0))),
        bestKelu: Number(parsed.bestKelu || 0),
        bestSachin: Number(parsed.bestSachin || 0),
        bestHanish: Number(parsed.bestHanish || 0),
        bestAtharva: Number(parsed.bestAtharva || 0),
        bestRudra: Number(parsed.bestRudra || 0),
        bestModi: Number(parsed.bestModi || 0),
        bestVivek: Number(parsed.bestVivek || 0),
        bestTanishq: Number(parsed.bestTanishq || 0),
        bestSpandan: Number(parsed.bestSpandan || 0),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function cacheLocalProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LOCAL_PLAYER_ID_KEY, profile.playerId);
    localStorage.setItem(LOCAL_PLAYER_CACHE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

function filterDisplayNameSafe(raw: unknown): string {
  const str = sanitizePlainText(String(raw || 'Player'), 20) || 'Player';
  const check = sanitizeAndCensorName(str);
  if (check.valid && check.sanitized) return check.sanitized;
  if (check.wasCensored && check.sanitized) return check.sanitized;
  return 'Player';
}

export function clearLocalPlayerCache(playerId?: string): void {
  try {
    localStorage.removeItem(LOCAL_PLAYER_ID_KEY);
    localStorage.removeItem(LOCAL_PLAYER_CACHE_KEY);

    if (playerId) {
      localStorage.removeItem(`kpsi_achievements_v1_${playerId}`);
      localStorage.removeItem(`kpsi_achievements_v2_${playerId}`);
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(`kpsi_daily_missions_v1_${playerId}_`)) {
          keysToRemove.push(key);
        }
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

export async function deletePlayerProfile(playerId: string): Promise<void> {
  await ensureAnonymousAuth().catch(() => null);
  try {
    await deleteDoc(doc(db, 'players', playerId));
  } catch {
    // Ignore if already deleted or offline
  }
  clearLocalPlayerCache(playerId);
}

function extractPublicCosmetics(d: Record<string, unknown>) {
  const cleanId = (v: unknown) =>
    typeof v === 'string' && /^[a-z0-9\-]{2,32}$/.test(v) ? v : undefined;
  return {
    nameColor: cleanId(d.nameColor),
    nameAnim: cleanId(d.nameAnim),
    avatarIcon: cleanId(d.avatarIcon),
    profileFrame: cleanId(d.profileFrame),
  };
}

export async function fetchPlayerProfile(playerId: string): Promise<PlayerProfile | null> {
  const path = `players/${playerId}`;
  try {
    const snap = await getDoc(doc(db, 'players', playerId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const profile: PlayerProfile = {
      playerId: snap.id,
      authUid: data.authUid ? String(data.authUid) : undefined,
      displayName: filterDisplayNameSafe(data.displayName),
      emblem: (data.emblem as EmblemId) || 'compass',
      ...extractPublicCosmetics(data),
      totalKuhhPoints: Number(data.totalKuhhPoints || 0),
      kpcPoints: Number(data.kpcPoints || 0),
      gamesPlayed: Number(data.gamesPlayed || 0),
      bestKelu: Number(data.bestKelu || 0),
      bestSachin: Number(data.bestSachin || 0),
      bestHanish: Number(data.bestHanish || 0),
      bestAtharva: Number(data.bestAtharva || 0),
      bestRudra: Number(data.bestRudra || 0),
      bestModi: Number(data.bestModi || 0),
      bestVivek: Number(data.bestVivek || 0),
      bestTanishq: Number(data.bestTanishq || 0),
      bestSpandan: Number(data.bestSpandan || 0),
      lastScoreId: String(data.lastScoreId || ''),
      createdAt: data.createdAt ?? null,
      updatedAt: data.updatedAt ?? null,
    };
    cacheLocalProfile(profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Ensures a cached local player profile is persisted to Firestore if the cloud doc
 * does not exist yet (e.g. saved offline or after reconnect), guaranteeing player info
 * never gets lost on refresh.
 */
export async function restoreCachedProfileToCloud(cached: PlayerProfile): Promise<PlayerProfile> {
  const check = sanitizeAndCensorName(cached.displayName);
  const safeName = check.valid ? check.sanitized : 'Player';
  const authUid = await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', cached.playerId);
  const path = `players/${cached.playerId}`;

  try {
    const snap = await getDoc(playerRef);
    if (snap.exists()) {
      const data = snap.data();
      const synced: PlayerProfile = {
        playerId: snap.id,
        authUid: data.authUid ? String(data.authUid) : undefined,
        displayName: filterDisplayNameSafe(data.displayName),
        emblem: (data.emblem as EmblemId) || cached.emblem || 'compass',
        ...extractPublicCosmetics(data),
        totalKuhhPoints: Number(data.totalKuhhPoints || 0),
        kpcPoints: Number(data.kpcPoints || 0),
        gamesPlayed: Number(data.gamesPlayed || 0),
        bestKelu: Number(data.bestKelu || 0),
        bestSachin: Number(data.bestSachin || 0),
        bestHanish: Number(data.bestHanish || 0),
        bestAtharva: Number(data.bestAtharva || 0),
        bestRudra: Number(data.bestRudra || 0),
        bestModi: Number(data.bestModi || 0),
        bestVivek: Number(data.bestVivek || 0),
        bestTanishq: Number(data.bestTanishq || 0),
        bestSpandan: Number(data.bestSpandan || 0),
        lastScoreId: String(data.lastScoreId || ''),
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
      cacheLocalProfile(synced);
      return synced;
    }

    await setDoc(playerRef, {
      ...(authUid ? { authUid } : {}),
      displayName: safeName,
      emblem: cached.emblem || 'compass',
      totalKuhhPoints: 0,
      kpcPoints: 0,
      gamesPlayed: 0,
      bestKelu: 0,
      bestSachin: 0,
      bestHanish: 0,
      bestAtharva: 0,
      bestRudra: 0,
      bestModi: 0,
      lastScoreId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const recreated: PlayerProfile = {
      playerId: cached.playerId,
      authUid: authUid ?? undefined,
      displayName: safeName,
      emblem: cached.emblem || 'compass',
      totalKuhhPoints: 0,
      kpcPoints: 0,
      gamesPlayed: 0,
      bestKelu: 0,
      bestSachin: 0,
      bestHanish: 0,
      bestAtharva: 0,
      bestRudra: 0,
      bestModi: 0,
      bestVivek: 0,
      bestTanishq: 0,
      bestSpandan: 0,
      lastScoreId: '',
    };
    cacheLocalProfile(recreated);
    return recreated;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePlayerIdentity(
  rawDisplayName: string,
  emblem: EmblemId,
  chosenIcon?: string,
): Promise<{ profile: PlayerProfile; wasCensored: boolean }> {
  const check = sanitizeAndCensorName(rawDisplayName);
  if (!check.valid) {
    throw new Error(check.blockedReason || 'Invalid player name.');
  }

  const cleanIcon =
    chosenIcon && /^[a-z0-9\-]{2,32}$/.test(chosenIcon) ? chosenIcon : emblem;
  const playerId = getOrCreateLocalPlayerId();
  const authUid = await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', playerId);
  const path = `players/${playerId}`;

  try {
    const snap = await getDoc(playerRef);
    if (snap.exists()) {
      const existingData = snap.data();
      await updateDoc(playerRef, {
        displayName: check.sanitized,
        emblem,
        avatarIcon: cleanIcon,
        ...(authUid && !existingData.authUid ? { authUid } : {}),
        updatedAt: serverTimestamp(),
      });
      const updatedProfile: PlayerProfile = {
        playerId,
        authUid: existingData.authUid ? String(existingData.authUid) : authUid ?? undefined,
        displayName: check.sanitized,
        emblem,
        ...extractPublicCosmetics(existingData),
        avatarIcon: cleanIcon,
        totalKuhhPoints: Number(existingData.totalKuhhPoints || 0),
        kpcPoints: Number(existingData.kpcPoints || 0),
        gamesPlayed: Number(existingData.gamesPlayed || 0),
        bestKelu: Number(existingData.bestKelu || 0),
        bestSachin: Number(existingData.bestSachin || 0),
        bestHanish: Number(existingData.bestHanish || 0),
        bestAtharva: Number(existingData.bestAtharva || 0),
        bestRudra: Number(existingData.bestRudra || 0),
        bestModi: Number(existingData.bestModi || 0),
        bestVivek: Number(existingData.bestVivek || 0),
        bestTanishq: Number(existingData.bestTanishq || 0),
        bestSpandan: Number(existingData.bestSpandan || 0),
        lastScoreId: String(existingData.lastScoreId || ''),
      };
      cacheLocalProfile(updatedProfile);
      return { profile: updatedProfile, wasCensored: check.wasCensored };
    }

    await setDoc(playerRef, {
      ...(authUid ? { authUid } : {}),
      displayName: check.sanitized,
      emblem,
      totalKuhhPoints: 0,
      kpcPoints: 0,
      gamesPlayed: 0,
      bestKelu: 0,
      bestSachin: 0,
      bestHanish: 0,
      bestAtharva: 0,
      bestRudra: 0,
      bestModi: 0,
      lastScoreId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const newProfile: PlayerProfile = {
      playerId,
      authUid: authUid ?? undefined,
      displayName: check.sanitized,
      emblem,
      totalKuhhPoints: 0,
      kpcPoints: 0,
      gamesPlayed: 0,
      bestKelu: 0,
      bestSachin: 0,
      bestHanish: 0,
      bestAtharva: 0,
      bestRudra: 0,
      bestModi: 0,
      bestVivek: 0,
      bestTanishq: 0,
      bestSpandan: 0,
      lastScoreId: '',
    };
    cacheLocalProfile(newProfile);
    return { profile: newProfile, wasCensored: check.wasCensored };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePublicCosmetics(params: {
  player: PlayerProfile;
  nameColor: string;
  nameAnim: string;
  avatarIcon: string;
  profileFrame: string;
  emblem: EmblemId;
}): Promise<PlayerProfile> {
  const authUid = await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', params.player.playerId);
  const clean = (v: string, fallback: string) =>
    /^[a-z0-9\-]{2,32}$/.test(v) ? v : fallback;

  const payload = {
    nameColor: clean(params.nameColor, 'color-default'),
    nameAnim: clean(params.nameAnim, 'anim-none'),
    avatarIcon: clean(params.avatarIcon, params.emblem),
    profileFrame: clean(params.profileFrame, 'frame-none'),
    emblem: params.emblem,
  };

  await updateDoc(playerRef, {
    ...payload,
    ...(authUid && !params.player.authUid ? { authUid } : {}),
    updatedAt: serverTimestamp(),
  });

  const updated: PlayerProfile = {
    ...params.player,
    ...payload,
    authUid: params.player.authUid ?? authUid ?? undefined,
  };
  cacheLocalProfile(updated);
  return updated;
}

export async function reconcileSpentKuhhToCloud(params: {
  player: PlayerProfile;
  spentKuhh: number;
  cosmeticPatch?: {
    nameColor: string;
    nameAnim: string;
    avatarIcon: string;
    profileFrame: string;
    emblem: EmblemId;
  };
}): Promise<PlayerProfile> {
  const deduct = Math.max(0, Math.floor(Number(params.spentKuhh || 0)));
  if (deduct <= 0) return params.player;

  const authUid = await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', params.player.playerId);
  const clean = (v: string, fallback: string) =>
    /^[a-z0-9\-]{2,32}$/.test(v) ? v : fallback;

  const updated = await runTransaction(db, async (tx) => {
    const snap = await tx.get(playerRef);
    if (!snap.exists()) {
      throw new Error('Player profile not found in cloud database.');
    }
    const d = snap.data();
    const currentKuhh = Math.max(0, Math.floor(Number(d.totalKuhhPoints || 0)));
    const nextKuhh = Math.max(0, currentKuhh - deduct);
    const patch: Record<string, unknown> = {
      totalKuhhPoints: nextKuhh,
      updatedAt: serverTimestamp(),
    };
    if (authUid && !d.authUid) {
      patch.authUid = authUid;
    }
    if (params.cosmeticPatch) {
      patch.nameColor = clean(params.cosmeticPatch.nameColor, 'color-default');
      patch.nameAnim = clean(params.cosmeticPatch.nameAnim, 'anim-none');
      patch.avatarIcon = clean(params.cosmeticPatch.avatarIcon, params.cosmeticPatch.emblem);
      patch.profileFrame = clean(params.cosmeticPatch.profileFrame, 'frame-none');
      patch.emblem = params.cosmeticPatch.emblem;
    }
    tx.update(playerRef, patch);
    return {
      ...params.player,
      ...(params.cosmeticPatch
        ? {
            nameColor: String(patch.nameColor),
            nameAnim: String(patch.nameAnim),
            avatarIcon: String(patch.avatarIcon),
            profileFrame: String(patch.profileFrame),
            emblem: params.cosmeticPatch.emblem,
          }
        : {}),
      totalKuhhPoints: nextKuhh,
      authUid: d.authUid ? String(d.authUid) : authUid ?? undefined,
    } satisfies PlayerProfile;
  });

  cacheLocalProfile(updated);
  return updated;
}

function sanitizeSummaryMetric(raw: string): string {
  const cleaned = raw
    .replace(/[^A-Za-z0-9 _\-.,·+]/g, '')
    .trim()
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'Completed Run';
}

export async function submitRunScore(params: {
  player: PlayerProfile;
  gameId: GameId;
  rawScore: number;
  kuhhPoints: number;
  summaryMetric: string;
}): Promise<{ updatedProfile: PlayerProfile; isNewPersonalBest: boolean }> {
  const safeRawScore = Number.isFinite(params.rawScore)
    ? Math.max(0, Math.min(MAX_SINGLE_RUN_RAW, Math.round(params.rawScore)))
    : 0;
  const safeKuhh = Number.isFinite(params.kuhhPoints)
    ? Math.max(0, Math.min(MAX_SINGLE_RUN_KUHH, Math.round(params.kuhhPoints)))
    : 0;
  const safeSummary = sanitizeSummaryMetric(params.summaryMetric);
  const authUid = await ensureAnonymousAuth();
  let targetPlayerId = params.player.playerId;
  let playerRef = doc(db, 'players', targetPlayerId);
  const scoreId = generateSafeId('run');
  const scoreRef = doc(db, 'scores', scoreId);
  let path = `players/${targetPlayerId}`;

  try {
    // Read latest server state first so atomic totalKuhhPoints & gamesPlayed math matches Firestore rules strictly
    let snap = await getDoc(playerRef);
    // If cached playerId belongs to a different Firebase Auth UID, allocate a fresh owned playerId so writes never fail
    if (snap.exists() && authUid && snap.data().authUid && snap.data().authUid !== authUid) {
      targetPlayerId = generateSafeId('kpsi');
      try {
        localStorage.setItem(LOCAL_PLAYER_ID_KEY, targetPlayerId);
      } catch {
        // ignore
      }
      playerRef = doc(db, 'players', targetPlayerId);
      path = `players/${targetPlayerId}`;
      snap = await getDoc(playerRef);
    }
    let currentData: PlayerProfile;

    if (!snap.exists()) {
      const safeName = filterDisplayNameSafe(params.player.displayName);
      await setDoc(playerRef, {
        ...(authUid ? { authUid } : {}),
        displayName: safeName,
        emblem: params.player.emblem,
        totalKuhhPoints: 0,
        kpcPoints: 0,
        gamesPlayed: 0,
        bestKelu: 0,
        bestSachin: 0,
        bestHanish: 0,
        bestAtharva: 0,
        bestRudra: 0,
        bestModi: 0,
        lastScoreId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      currentData = {
        ...params.player,
        playerId: targetPlayerId,
        authUid: authUid ?? undefined,
        displayName: safeName,
        totalKuhhPoints: 0,
        kpcPoints: 0,
        gamesPlayed: 0,
        bestKelu: 0,
        bestSachin: 0,
        bestHanish: 0,
        bestAtharva: 0,
        bestRudra: 0,
        bestModi: 0,
        bestVivek: 0,
        bestTanishq: 0,
        bestSpandan: 0,
        lastScoreId: '',
      };
    } else {
      const d = snap.data();
      currentData = {
        playerId: snap.id,
        authUid: d.authUid ? String(d.authUid) : undefined,
        displayName: filterDisplayNameSafe(d.displayName || params.player.displayName),
        emblem: (d.emblem as EmblemId) || params.player.emblem,
        totalKuhhPoints: Number(d.totalKuhhPoints || 0),
        kpcPoints: Number(d.kpcPoints || 0),
        gamesPlayed: Number(d.gamesPlayed || 0),
        bestKelu: Number(d.bestKelu || 0),
        bestSachin: Number(d.bestSachin || 0),
        bestHanish: Number(d.bestHanish || 0),
        bestAtharva: Number(d.bestAtharva || 0),
        bestRudra: Number(d.bestRudra || 0),
        bestModi: Number(d.bestModi || 0),
        bestVivek: Number(d.bestVivek || 0),
        bestTanishq: Number(d.bestTanishq || 0),
        bestSpandan: Number(d.bestSpandan || 0),
        lastScoreId: String(d.lastScoreId || ''),
      };
    }

    const nextBestKelu =
      params.gameId === 'kelu-adventure'
        ? Math.max(currentData.bestKelu, safeKuhh)
        : currentData.bestKelu;
    const nextBestSachin =
      params.gameId === 'sachins-drive'
        ? Math.max(currentData.bestSachin, safeKuhh)
        : currentData.bestSachin;
    const nextBestHanish =
      params.gameId === 'hanish-trees'
        ? Math.max(currentData.bestHanish, safeKuhh)
        : currentData.bestHanish;
    const nextBestAtharva =
      params.gameId === 'atharva-mendhak'
        ? Math.max(currentData.bestAtharva, safeKuhh)
        : currentData.bestAtharva;
    const nextBestRudra =
      params.gameId === 'rudra-maid'
        ? Math.max(currentData.bestRudra, safeKuhh)
        : currentData.bestRudra;
    const nextBestModi =
      params.gameId === 'modi-chaiwala'
        ? Math.max(currentData.bestModi, safeKuhh)
        : currentData.bestModi;
    const nextBestVivek =
      params.gameId === 'vivek-exercise'
        ? Math.max(currentData.bestVivek, safeKuhh)
        : currentData.bestVivek;
    const nextBestTanishq =
      params.gameId === 'tanishq-andhbhakt'
        ? Math.max(currentData.bestTanishq, safeKuhh)
        : currentData.bestTanishq;
    const nextBestSpandan =
      params.gameId === 'spandan-coder'
        ? Math.max(currentData.bestSpandan, safeKuhh)
        : currentData.bestSpandan;

    const prevGameBestMap: Record<GameId, number> = {
      'kelu-adventure': currentData.bestKelu,
      'sachins-drive': currentData.bestSachin,
      'hanish-trees': currentData.bestHanish,
      'atharva-mendhak': currentData.bestAtharva,
      'rudra-maid': currentData.bestRudra,
      'modi-chaiwala': currentData.bestModi,
      'vivek-exercise': currentData.bestVivek,
      'tanishq-andhbhakt': currentData.bestTanishq,
      'spandan-coder': currentData.bestSpandan,
    };
    const isNewPersonalBest = safeKuhh > prevGameBestMap[params.gameId];

    const nextTotalKuhh = currentData.totalKuhhPoints + safeKuhh;
    const nextGamesPlayed = currentData.gamesPlayed + 1;

    const batch = writeBatch(db);
    batch.set(scoreRef, {
      playerId: currentData.playerId,
      displayName: currentData.displayName,
      emblem: currentData.emblem,
      gameId: params.gameId,
      rawScore: safeRawScore,
      kuhhPoints: safeKuhh,
      summaryMetric: safeSummary,
      createdAt: serverTimestamp(),
    });

    const playerUpdatePayload: Record<string, unknown> = {
      totalKuhhPoints: nextTotalKuhh,
      gamesPlayed: nextGamesPlayed,
      bestKelu: nextBestKelu,
      bestSachin: nextBestSachin,
      bestHanish: nextBestHanish,
      bestAtharva: nextBestAtharva,
      bestRudra: nextBestRudra,
      bestModi: nextBestModi,
      lastScoreId: scoreId,
      ...(authUid && !currentData.authUid ? { authUid } : {}),
      updatedAt: serverTimestamp(),
    };
    if (params.gameId === 'vivek-exercise' || nextBestVivek > 0) {
      playerUpdatePayload.bestVivek = nextBestVivek;
    }
    if (params.gameId === 'tanishq-andhbhakt' || nextBestTanishq > 0) {
      playerUpdatePayload.bestTanishq = nextBestTanishq;
    }
    if (params.gameId === 'spandan-coder' || nextBestSpandan > 0) {
      playerUpdatePayload.bestSpandan = nextBestSpandan;
    }

    batch.update(playerRef, playerUpdatePayload);

    await batch.commit();

    const updatedProfile: PlayerProfile = {
      ...currentData,
      totalKuhhPoints: nextTotalKuhh,
      gamesPlayed: nextGamesPlayed,
      bestKelu: nextBestKelu,
      bestSachin: nextBestSachin,
      bestHanish: nextBestHanish,
      bestAtharva: nextBestAtharva,
      bestRudra: nextBestRudra,
      bestModi: nextBestModi,
      bestVivek: nextBestVivek,
      bestTanishq: nextBestTanishq,
      bestSpandan: nextBestSpandan,
      lastScoreId: scoreId,
    };
    cacheLocalProfile(updatedProfile);
    return { updatedProfile, isNewPersonalBest };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function purchaseShopItemWithKuhhTransaction(params: {
  playerId: string;
  priceKuhh: number;
  cosmeticPatch?: {
    nameColor?: string;
    nameAnim?: string;
    avatarIcon?: string;
    profileFrame?: string;
    emblem?: EmblemId;
  };
}): Promise<PlayerProfile> {
  const safePrice = Math.floor(Number(params.priceKuhh || 0));
  if (safePrice < 1 || safePrice > 50_000) {
    throw new Error('Invalid shop item price.');
  }

  const nowPerf = performance.now();
  if (shopPurchaseInFlight || nowPerf - lastShopPurchasePerfMs < 350) {
    throw new Error('Purchase already in progress. Please wait a moment.');
  }
  shopPurchaseInFlight = true;
  lastShopPurchasePerfMs = nowPerf;

  const authUid = await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', params.playerId);
  const path = `players/${params.playerId}`;
  const clean = (v?: string) => (v && /^[a-z0-9\-]{2,32}$/.test(v) ? v : undefined);

  try {
    const updated = await runTransaction(db, async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists()) {
        throw new Error('Player profile not found in cloud database.');
      }
      const d = snap.data();
      const currentKuhh = Math.max(0, Math.floor(Number(d.totalKuhhPoints || 0)));
      if (currentKuhh < safePrice) {
        throw new Error(`Insufficient Kuhh balance (need ${safePrice.toLocaleString()} Kuhh).`);
      }

      const nextKuhh = currentKuhh - safePrice;
      const patch: Record<string, unknown> = {
        totalKuhhPoints: nextKuhh,
        updatedAt: serverTimestamp(),
      };
      if (authUid && !d.authUid) {
        patch.authUid = authUid;
      }
      if (params.cosmeticPatch?.nameColor && clean(params.cosmeticPatch.nameColor)) {
        patch.nameColor = clean(params.cosmeticPatch.nameColor);
      }
      if (params.cosmeticPatch?.nameAnim && clean(params.cosmeticPatch.nameAnim)) {
        patch.nameAnim = clean(params.cosmeticPatch.nameAnim);
      }
      if (params.cosmeticPatch?.avatarIcon && clean(params.cosmeticPatch.avatarIcon)) {
        patch.avatarIcon = clean(params.cosmeticPatch.avatarIcon);
      }
      if (params.cosmeticPatch?.profileFrame && clean(params.cosmeticPatch.profileFrame)) {
        patch.profileFrame = clean(params.cosmeticPatch.profileFrame);
      }
      if (params.cosmeticPatch?.emblem) {
        patch.emblem = params.cosmeticPatch.emblem;
      }

      tx.update(playerRef, patch);

      const nextProfile: PlayerProfile = {
        playerId: snap.id,
        authUid: d.authUid ? String(d.authUid) : authUid ?? undefined,
        displayName: filterDisplayNameSafe(d.displayName),
        emblem: params.cosmeticPatch?.emblem || (d.emblem as EmblemId) || 'compass',
        ...extractPublicCosmetics(d),
        ...(patch.nameColor ? { nameColor: String(patch.nameColor) } : {}),
        ...(patch.nameAnim ? { nameAnim: String(patch.nameAnim) } : {}),
        ...(patch.avatarIcon ? { avatarIcon: String(patch.avatarIcon) } : {}),
        ...(patch.profileFrame ? { profileFrame: String(patch.profileFrame) } : {}),
        totalKuhhPoints: nextKuhh,
        kpcPoints: Number(d.kpcPoints || 0),
        gamesPlayed: Number(d.gamesPlayed || 0),
        bestKelu: Number(d.bestKelu || 0),
        bestSachin: Number(d.bestSachin || 0),
        bestHanish: Number(d.bestHanish || 0),
        bestAtharva: Number(d.bestAtharva || 0),
        bestRudra: Number(d.bestRudra || 0),
        bestModi: Number(d.bestModi || 0),
        bestVivek: Number(d.bestVivek || 0),
        bestTanishq: Number(d.bestTanishq || 0),
        bestSpandan: Number(d.bestSpandan || 0),
        lastScoreId: String(d.lastScoreId || ''),
        lastMissionClaimId: d.lastMissionClaimId ? String(d.lastMissionClaimId) : undefined,
      };
      return nextProfile;
    });

    cacheLocalProfile(updated);
    return updated;
  } catch (error) {
    if (error instanceof Error && /Insufficient|progress|Invalid|not found/i.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  } finally {
    shopPurchaseInFlight = false;
  }
}

export async function convertKuhhToKpcTransaction(params: {
  playerId: string;
  localSpentKuhh: number;
}): Promise<PlayerProfile> {
  const nowPerf = performance.now();
  if (kpcTransactionInFlight || nowPerf - lastKpcAttemptPerfMs < 750) {
    throw new Error('Conversion already in progress. Please wait a moment.');
  }
  kpcTransactionInFlight = true;
  lastKpcAttemptPerfMs = nowPerf;

  const authUid = await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', params.playerId);
  const path = `players/${params.playerId}`;

  try {
    const updated = await runTransaction(db, async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists()) {
        throw new Error('Player profile not found in cloud database.');
      }
      const d = snap.data();
      const currentKuhh = Math.max(0, Math.floor(Number(d.totalKuhhPoints || 0)));
      const currentKpc = Math.max(0, Math.floor(Number(d.kpcPoints || 0)));
      const spendableAfterCosmetics = currentKuhh - Math.max(0, Math.floor(params.localSpentKuhh));

      if (currentKuhh < KPC_CONVERSION_COST || spendableAfterCosmetics < KPC_CONVERSION_COST) {
        throw new Error('Insufficient verified Kuhh balance (need 100,000,000 Kuhh Points).');
      }

      const nextKuhh = currentKuhh - KPC_CONVERSION_COST;
      const nextKpc = currentKpc + 1;

      tx.update(playerRef, {
        totalKuhhPoints: nextKuhh,
        kpcPoints: nextKpc,
        ...(authUid && !d.authUid ? { authUid } : {}),
        updatedAt: serverTimestamp(),
      });

      const nextProfile: PlayerProfile = {
        playerId: snap.id,
        authUid: d.authUid ? String(d.authUid) : authUid ?? undefined,
        displayName: filterDisplayNameSafe(d.displayName),
        emblem: (d.emblem as EmblemId) || 'compass',
        ...extractPublicCosmetics(d),
        totalKuhhPoints: nextKuhh,
        kpcPoints: nextKpc,
        gamesPlayed: Number(d.gamesPlayed || 0),
        bestKelu: Number(d.bestKelu || 0),
        bestSachin: Number(d.bestSachin || 0),
        bestHanish: Number(d.bestHanish || 0),
        bestAtharva: Number(d.bestAtharva || 0),
        bestRudra: Number(d.bestRudra || 0),
        bestModi: Number(d.bestModi || 0),
        bestVivek: Number(d.bestVivek || 0),
        bestTanishq: Number(d.bestTanishq || 0),
        bestSpandan: Number(d.bestSpandan || 0),
        lastScoreId: String(d.lastScoreId || ''),
        lastMissionClaimId: d.lastMissionClaimId ? String(d.lastMissionClaimId) : undefined,
      };
      return nextProfile;
    });

    cacheLocalProfile(updated);
    return updated;
  } catch (error) {
    if (error instanceof Error && /Insufficient|progress|not found/i.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  } finally {
    kpcTransactionInFlight = false;
  }
}

export function buildMissionClaimId(playerId: string, dateKey: string, missionId: string): string {
  return `${playerId}__${dateKey}__${missionId}`;
}

export async function fetchClaimedMissionIds(
  playerId: string,
  dateKey: string,
  missionIds: string[],
): Promise<string[]> {
  if (!playerId || missionIds.length === 0) return [];
  const results = await Promise.all(
    missionIds.map(async (missionId) => {
      const claimId = buildMissionClaimId(playerId, dateKey, missionId);
      const path = `missionClaims/${claimId}`;
      try {
        const snap = await getDoc(doc(db, 'missionClaims', claimId));
        return snap.exists() ? missionId : null;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }),
  );
  return results.filter((id): id is string => id !== null);
}

export async function claimDailyMissionReward(params: {
  player: PlayerProfile;
  missionId: string;
  dateKey: string;
  bonusKuhh: number;
}): Promise<{ updatedProfile: PlayerProfile; alreadyClaimed: boolean }> {
  const safeBonus = Math.max(1, Math.min(500, Math.round(params.bonusKuhh)));
  const authUid = await ensureAnonymousAuth();
  const claimId = buildMissionClaimId(params.player.playerId, params.dateKey, params.missionId);
  const claimRef = doc(db, 'missionClaims', claimId);
  const playerRef = doc(db, 'players', params.player.playerId);
  const path = `missionClaims/${claimId}`;

  try {
    const [existingClaim, playerSnap] = await Promise.all([
      getDoc(claimRef),
      getDoc(playerRef),
    ]);

    if (existingClaim.exists()) {
      const latest = playerSnap.exists()
        ? ({
            playerId: playerSnap.id,
            authUid: playerSnap.data().authUid ? String(playerSnap.data().authUid) : undefined,
            displayName: filterDisplayNameSafe(playerSnap.data().displayName),
            emblem: (playerSnap.data().emblem as EmblemId) || params.player.emblem,
            totalKuhhPoints: Number(playerSnap.data().totalKuhhPoints || 0),
            kpcPoints: Number(playerSnap.data().kpcPoints || 0),
            gamesPlayed: Number(playerSnap.data().gamesPlayed || 0),
            bestKelu: Number(playerSnap.data().bestKelu || 0),
            bestSachin: Number(playerSnap.data().bestSachin || 0),
            bestHanish: Number(playerSnap.data().bestHanish || 0),
            bestAtharva: Number(playerSnap.data().bestAtharva || 0),
            bestRudra: Number(playerSnap.data().bestRudra || 0),
            bestModi: Number(playerSnap.data().bestModi || 0),
            bestVivek: Number(playerSnap.data().bestVivek || 0),
            bestTanishq: Number(playerSnap.data().bestTanishq || 0),
            bestSpandan: Number(playerSnap.data().bestSpandan || 0),
            lastScoreId: String(playerSnap.data().lastScoreId || ''),
            lastMissionClaimId: playerSnap.data().lastMissionClaimId
              ? String(playerSnap.data().lastMissionClaimId)
              : undefined,
          } satisfies PlayerProfile)
        : params.player;
      cacheLocalProfile(latest);
      return { updatedProfile: latest, alreadyClaimed: true };
    }

    let currentData: PlayerProfile;
    if (!playerSnap.exists()) {
      const safeName = filterDisplayNameSafe(params.player.displayName);
      await setDoc(playerRef, {
        ...(authUid ? { authUid } : {}),
        displayName: safeName,
        emblem: params.player.emblem,
        totalKuhhPoints: 0,
        kpcPoints: 0,
        gamesPlayed: 0,
        bestKelu: 0,
        bestSachin: 0,
        bestHanish: 0,
        bestAtharva: 0,
        bestRudra: 0,
        bestModi: 0,
        lastScoreId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      currentData = {
        ...params.player,
        authUid: authUid ?? undefined,
        displayName: safeName,
        totalKuhhPoints: 0,
        kpcPoints: 0,
        gamesPlayed: 0,
        bestKelu: 0,
        bestSachin: 0,
        bestHanish: 0,
        bestAtharva: 0,
        bestRudra: 0,
        bestModi: 0,
        bestVivek: 0,
        bestTanishq: 0,
        bestSpandan: 0,
        lastScoreId: '',
      };
    } else {
      const d = playerSnap.data();
      currentData = {
        playerId: playerSnap.id,
        authUid: d.authUid ? String(d.authUid) : undefined,
        displayName: filterDisplayNameSafe(d.displayName || params.player.displayName),
        emblem: (d.emblem as EmblemId) || params.player.emblem,
        totalKuhhPoints: Number(d.totalKuhhPoints || 0),
        kpcPoints: Number(d.kpcPoints || 0),
        gamesPlayed: Number(d.gamesPlayed || 0),
        bestKelu: Number(d.bestKelu || 0),
        bestSachin: Number(d.bestSachin || 0),
        bestHanish: Number(d.bestHanish || 0),
        bestAtharva: Number(d.bestAtharva || 0),
        bestRudra: Number(d.bestRudra || 0),
        bestModi: Number(d.bestModi || 0),
        bestVivek: Number(d.bestVivek || 0),
        bestTanishq: Number(d.bestTanishq || 0),
        bestSpandan: Number(d.bestSpandan || 0),
        lastScoreId: String(d.lastScoreId || ''),
        lastMissionClaimId: d.lastMissionClaimId ? String(d.lastMissionClaimId) : undefined,
      };
    }

    const nextTotalKuhh = currentData.totalKuhhPoints + safeBonus;

    const batch = writeBatch(db);
    batch.set(claimRef, {
      playerId: currentData.playerId,
      missionId: params.missionId,
      dateKey: params.dateKey,
      bonusKuhh: safeBonus,
      createdAt: serverTimestamp(),
    });
    batch.update(playerRef, {
      totalKuhhPoints: nextTotalKuhh,
      lastMissionClaimId: claimId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const updatedProfile: PlayerProfile = {
      ...currentData,
      totalKuhhPoints: nextTotalKuhh,
      lastMissionClaimId: claimId,
    };
    cacheLocalProfile(updatedProfile);
    return { updatedProfile, alreadyClaimed: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToGlobalLeaderboard(
  onPlayers: (players: PlayerProfile[]) => void,
  onScores: (scores: ScoreEntry[]) => void,
  onError: (message: string) => void,
): () => void {
  const playersQuery = query(
    collection(db, 'players'),
    where('totalKuhhPoints', '>=', 0),
    orderBy('totalKuhhPoints', 'desc'),
    limit(100),
  );

  const scoresQuery = query(
    collection(db, 'scores'),
    where('kuhhPoints', '>=', 0),
    orderBy('kuhhPoints', 'desc'),
    limit(100),
  );

  const unsubPlayers = onSnapshot(
    playersQuery,
    (snapshot) => {
      const list: PlayerProfile[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          playerId: docSnap.id,
          authUid: d.authUid ? String(d.authUid) : undefined,
          displayName: filterDisplayNameSafe(d.displayName),
          emblem: (d.emblem as EmblemId) || 'compass',
          ...extractPublicCosmetics(d),
          totalKuhhPoints: Number(d.totalKuhhPoints || 0),
          kpcPoints: Number(d.kpcPoints || 0),
          gamesPlayed: Number(d.gamesPlayed || 0),
          bestKelu: Number(d.bestKelu || 0),
          bestSachin: Number(d.bestSachin || 0),
          bestHanish: Number(d.bestHanish || 0),
          bestAtharva: Number(d.bestAtharva || 0),
          bestRudra: Number(d.bestRudra || 0),
          bestModi: Number(d.bestModi || 0),
          bestVivek: Number(d.bestVivek || 0),
          bestTanishq: Number(d.bestTanishq || 0),
          bestSpandan: Number(d.bestSpandan || 0),
          lastScoreId: String(d.lastScoreId || ''),
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onPlayers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'players');
      } catch (e) {
        onError(e instanceof Error ? e.message : 'Unable to sync global players.');
      }
    },
  );

  const unsubScores = onSnapshot(
    scoresQuery,
    (snapshot) => {
      const list: ScoreEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          scoreId: docSnap.id,
          playerId: String(d.playerId || ''),
          displayName: filterDisplayNameSafe(d.displayName),
          emblem: (d.emblem as EmblemId) || 'compass',
          gameId: (d.gameId as GameId) || 'kelu-adventure',
          rawScore: Number(d.rawScore || 0),
          kuhhPoints: Number(d.kuhhPoints || 0),
          summaryMetric: String(d.summaryMetric || ''),
          createdAt: d.createdAt ?? null,
        };
      });
      onScores(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'scores');
      } catch (e) {
        onError(e instanceof Error ? e.message : 'Unable to sync top runs.');
      }
    },
  );

  return () => {
    unsubPlayers();
    unsubScores();
  };
}
