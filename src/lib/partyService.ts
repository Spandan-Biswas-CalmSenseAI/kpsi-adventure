import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, ensureAnonymousAuth } from './firebase';
import type { GameId } from '../games/markingSchemes';
import type { EmblemId, PlayerProfile } from './leaderboardService';

export type PartyRole = 'host' | 'guest';
export type PartyStatus = 'waiting' | 'ready' | 'playing' | 'ended';

export interface PartyMember {
  playerId: string;
  authUid: string;
  displayName: string;
  emblem: EmblemId;
  connected: boolean;
  lastSeenMs: number;
}

export interface PartyPlayerState {
  score: number;
  kuhh: number;
  x: number;
  y: number;
  lane: number;
  alive: boolean;
  action: string;
  actionX: number;
  actionY: number;
  actionSeq: number;
  extraLabel: string;
  updatedAtMs: number;
}

export interface PartyRoom {
  code: string;
  gameId: GameId;
  status: PartyStatus;
  runKey: number;
  maxPlayers: 2;
  playerCount: 1 | 2;
  createdAtMs: number;
  expiresAtMs: number;
  host: PartyMember;
  guest: PartyMember | null;
  p1: PartyPlayerState;
  p2: PartyPlayerState;
  disconnectNotice?: string | null;
  transport?: 'firestore' | 'local-tab';
}

export interface MultiplayerBridge {
  active: boolean;
  roomCode: string;
  role: PartyRole;
  localColor: string;
  remoteColor: string;
  localName: string;
  remoteName: string;
  remoteConnected: boolean;
  remoteState: PartyPlayerState;
  sendState: (patch: Partial<PartyPlayerState>) => void;
}

export const P1_COLOR = '#38BDF8'; // Electric Cyan
export const P2_COLOR = '#F472B6'; // Neon Pink / Rose

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // 24 unambiguous uppercase letters
const LOCAL_CHANNEL_NAME = 'kpsi_party_sync_v1';
const LOCAL_STORAGE_PREFIX = 'kpsi_party_room_v1_';
const ACTIVE_PARTY_KEY = 'kpsi_active_party_session_v1';

export function emptyPartyPlayerState(): PartyPlayerState {
  return {
    score: 0,
    kuhh: 0,
    x: 0.5,
    y: 0.5,
    lane: 1,
    alive: true,
    action: '',
    actionX: 0.5,
    actionY: 0.5,
    actionSeq: 0,
    extraLabel: '',
    updatedAtMs: Date.now(),
  };
}

export function normalizePartyCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}

export function isValidPartyCode(code: string): boolean {
  return /^[A-Z]{4}$/.test(code);
}

function generateFourLetterCode(): string {
  let out = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint8Array(4);
    crypto.getRandomValues(buf);
    for (let i = 0; i < 4; i++) {
      out += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 4; i++) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  }
  return out;
}

function buildMember(player: PlayerProfile | null, authUid: string): PartyMember {
  return {
    playerId: player?.playerId || `guest_${authUid.slice(0, 12)}`,
    authUid,
    displayName: player?.displayName || 'Arcade Player',
    emblem: player?.emblem || 'compass',
    connected: true,
    lastSeenMs: Date.now(),
  };
}

function isPermissionOrAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /permission|insufficient|unauthenticated|auth/i.test(msg);
}

// ---------------------------------------------------------------------------
// Local-tab BroadcastChannel + localStorage fallback (when rules aren't deployed)
// ---------------------------------------------------------------------------
function readLocalRoom(code: string): PartyRoom | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${code}`);
    if (!raw) return null;
    return JSON.parse(raw) as PartyRoom;
  } catch {
    return null;
  }
}

function writeLocalRoom(room: PartyRoom): void {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${room.code}`, JSON.stringify(room));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(LOCAL_CHANNEL_NAME);
      ch.postMessage({ type: 'room_update', room });
      ch.close();
    }
  } catch {
    // ignore
  }
}

function removeLocalRoom(code: string): void {
  try {
    localStorage.removeItem(`${LOCAL_STORAGE_PREFIX}${code}`);
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(LOCAL_CHANNEL_NAME);
      ch.postMessage({ type: 'room_deleted', code });
      ch.close();
    }
  } catch {
    // ignore
  }
}

export function saveActivePartySession(code: string, role: PartyRole, transport: 'firestore' | 'local-tab') {
  try {
    sessionStorage.setItem(ACTIVE_PARTY_KEY, JSON.stringify({ code, role, transport }));
  } catch {
    // ignore
  }
}

export function clearActivePartySession() {
  try {
    sessionStorage.removeItem(ACTIVE_PARTY_KEY);
  } catch {
    // ignore
  }
}

export function getSavedActivePartySession(): {
  code: string;
  role: PartyRole;
  transport: 'firestore' | 'local-tab';
} | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_PARTY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: string; role?: PartyRole; transport?: 'firestore' | 'local-tab' };
    if (parsed.code && isValidPartyCode(parsed.code) && (parsed.role === 'host' || parsed.role === 'guest')) {
      return {
        code: parsed.code,
        role: parsed.role,
        transport: parsed.transport || 'firestore',
      };
    }
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Create Party (Host)
// ---------------------------------------------------------------------------
export async function createPartyRoom(
  player: PlayerProfile | null,
  initialGameId: GameId = 'kelu-adventure',
): Promise<PartyRoom> {
  const uid = (await ensureAnonymousAuth()) || auth.currentUser?.uid || `local_${Date.now()}`;
  const now = Date.now();
  const hostMember = buildMember(player, uid);

  // Try up to 5 times to get an unused 4-letter uppercase code
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateFourLetterCode();
    const room: PartyRoom = {
      code,
      gameId: initialGameId,
      status: 'waiting',
      runKey: 1,
      maxPlayers: 2,
      playerCount: 1,
      createdAtMs: now,
      expiresAtMs: now + ROOM_TTL_MS,
      host: hostMember,
      guest: null,
      p1: emptyPartyPlayerState(),
      p2: emptyPartyPlayerState(),
      disconnectNotice: null,
      transport: 'firestore',
    };

    try {
      const ref = doc(db, 'parties', code);
      const existing = await getDoc(ref);
      if (existing.exists()) {
        const data = existing.data() as PartyRoom;
        if (data.expiresAtMs > now && data.status !== 'ended') {
          continue; // Collision with active room, pick another code
        }
      }
      await setDoc(ref, room);
      saveActivePartySession(code, 'host', 'firestore');
      return room;
    } catch (err) {
      if (isPermissionOrAuthError(err)) {
        const localRoom: PartyRoom = { ...room, transport: 'local-tab' };
        writeLocalRoom(localRoom);
        saveActivePartySession(code, 'host', 'local-tab');
        return localRoom;
      }
      if (attempt === 4) throw err;
    }
  }

  throw new Error('Could not allocate a unique 4-letter room code. Please try again.');
}

// ---------------------------------------------------------------------------
// Join Party (Player 2) - strict 2-player limit enforced via Firestore transaction
// ---------------------------------------------------------------------------
export async function joinPartyRoom(
  rawCode: string,
  player: PlayerProfile | null,
): Promise<PartyRoom> {
  const code = normalizePartyCode(rawCode);
  if (!isValidPartyCode(code)) {
    throw new Error('Invalid code. Enter a 4-letter uppercase room code (e.g., ABCD).');
  }

  const uid = (await ensureAnonymousAuth()) || auth.currentUser?.uid || `local_${Date.now()}`;
  const now = Date.now();
  const guestMember = buildMember(player, uid);

  try {
    const ref = doc(db, 'parties', code);
    const attemptJoin = () =>
      runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          throw new Error(`Room "${code}" not found. Check the code or ask the host to create a new party.`);
        }
        const data = snap.data() as PartyRoom;
        if (data.expiresAtMs < now || data.status === 'ended') {
          throw new Error(`Room "${code}" has expired or ended.`);
        }
        if (data.host.playerId === guestMember.playerId && data.host.authUid === guestMember.authUid) {
          throw new Error('You are already the host of this room!');
        }
        if (data.guest !== null && data.guest.playerId !== guestMember.playerId) {
          throw new Error(`Room "${code}" is already full (2/2 players).`);
        }
        if (data.playerCount >= 2 && data.guest && data.guest.playerId !== guestMember.playerId) {
          throw new Error(`Room "${code}" is already full (2/2 players).`);
        }

        const updated: PartyRoom = {
          ...data,
          status: data.status === 'playing' ? 'playing' : 'ready',
          playerCount: 2,
          guest: guestMember,
          disconnectNotice: null,
          transport: 'firestore',
        };
        tx.update(ref, {
          status: updated.status,
          playerCount: 2,
          guest: guestMember,
          disconnectNotice: null,
        });
        return updated;
      });

    let joined: PartyRoom;
    try {
      joined = await attemptJoin();
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
      if (/failed-precondition|aborted|contention/i.test(msg)) {
        await new Promise((res) => setTimeout(res, 180));
        joined = await attemptJoin();
      } else {
        throw firstErr;
      }
    }

    saveActivePartySession(code, 'guest', 'firestore');
    return joined;
  } catch (err) {
    if (isPermissionOrAuthError(err)) {
      const localRoom = readLocalRoom(code);
      if (!localRoom) {
        throw new Error(`Room "${code}" not found or expired.`);
      }
      if (localRoom.expiresAtMs < now || localRoom.status === 'ended') {
        throw new Error(`Room "${code}" has expired.`);
      }
      if (localRoom.guest !== null && localRoom.guest.playerId !== guestMember.playerId) {
        throw new Error(`Room "${code}" is already full (2/2 players).`);
      }
      const updated: PartyRoom = {
        ...localRoom,
        status: localRoom.status === 'playing' ? 'playing' : 'ready',
        playerCount: 2,
        guest: guestMember,
        disconnectNotice: null,
        transport: 'local-tab',
      };
      writeLocalRoom(updated);
      saveActivePartySession(code, 'guest', 'local-tab');
      return updated;
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Subscribe to Real-Time Party Updates
// ---------------------------------------------------------------------------
export function subscribeToPartyRoom(
  code: string,
  transport: 'firestore' | 'local-tab',
  onRoom: (room: PartyRoom | null) => void,
  onError?: (msg: string) => void,
): () => void {
  if (transport === 'local-tab') {
    const initial = readLocalRoom(code);
    onRoom(initial);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(LOCAL_CHANNEL_NAME);
      channel.onmessage = (ev) => {
        const msg = ev.data as { type?: string; room?: PartyRoom; code?: string };
        if (msg.type === 'room_update' && msg.room?.code === code) {
          onRoom(msg.room);
        } else if (msg.type === 'room_deleted' && msg.code === code) {
          onRoom(null);
        }
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === `${LOCAL_STORAGE_PREFIX}${code}`) {
        onRoom(ev.newValue ? (JSON.parse(ev.newValue) as PartyRoom) : null);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
    };
  }

  const ref = doc(db, 'parties', code);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      const data = snap.data() as PartyRoom;
      onRoom({ ...data, transport: 'firestore' });
    },
    (err) => {
      onError?.(err.message);
    },
  );
}

// ---------------------------------------------------------------------------
// Host Controls: Change Game, Start Game, Reset to Lobby
// ---------------------------------------------------------------------------
export async function updatePartyGame(
  room: PartyRoom,
  gameId: GameId,
): Promise<void> {
  if (room.transport === 'local-tab') {
    writeLocalRoom({ ...room, gameId });
    return;
  }
  await updateDoc(doc(db, 'parties', room.code), { gameId });
}

export async function startPartyMatch(
  room: PartyRoom,
  gameId?: GameId,
): Promise<void> {
  const nextGame = gameId || room.gameId;
  const nextRunKey = (room.runKey || 1) + 1;
  const resetP1 = emptyPartyPlayerState();
  const resetP2 = emptyPartyPlayerState();

  if (room.transport === 'local-tab') {
    writeLocalRoom({
      ...room,
      gameId: nextGame,
      status: 'playing',
      runKey: nextRunKey,
      p1: resetP1,
      p2: resetP2,
      disconnectNotice: null,
    });
    return;
  }

  await updateDoc(doc(db, 'parties', room.code), {
    gameId: nextGame,
    status: 'playing',
    runKey: nextRunKey,
    p1: resetP1,
    p2: resetP2,
    disconnectNotice: null,
  });
}

export async function returnPartyToLobby(room: PartyRoom): Promise<void> {
  const nextStatus: PartyStatus = room.guest ? 'ready' : 'waiting';
  if (room.transport === 'local-tab') {
    writeLocalRoom({ ...room, status: nextStatus });
    return;
  }
  await updateDoc(doc(db, 'parties', room.code), { status: nextStatus });
}

// ---------------------------------------------------------------------------
// Real-Time Player State & Heartbeat Sync
// ---------------------------------------------------------------------------
export async function syncPartyPlayerState(
  room: PartyRoom,
  role: PartyRole,
  state: PartyPlayerState,
): Promise<void> {
  const field = role === 'host' ? 'p1' : 'p2';
  const memberField = role === 'host' ? 'host' : 'guest';
  const memberObj = role === 'host' ? room.host : room.guest;

  if (room.transport === 'local-tab') {
    const latest = readLocalRoom(room.code) || room;
    writeLocalRoom({
      ...latest,
      [field]: state,
      [memberField]: memberObj
        ? { ...memberObj, connected: true, lastSeenMs: Date.now() }
        : null,
    });
    return;
  }

  const patch: Record<string, unknown> = {
    [field]: state,
  };
  if (memberObj) {
    patch[`${memberField}.connected`] = true;
    patch[`${memberField}.lastSeenMs`] = Date.now();
  }
  await updateDoc(doc(db, 'parties', room.code), patch);
}

export async function sendPartyHeartbeat(
  room: PartyRoom,
  role: PartyRole,
): Promise<void> {
  const now = Date.now();
  if (room.transport === 'local-tab') {
    const latest = readLocalRoom(room.code);
    if (!latest) return;
    if (role === 'host') {
      writeLocalRoom({ ...latest, host: { ...latest.host, connected: true, lastSeenMs: now } });
    } else if (latest.guest) {
      writeLocalRoom({ ...latest, guest: { ...latest.guest, connected: true, lastSeenMs: now } });
    }
    return;
  }

  const prefix = role === 'host' ? 'host' : 'guest';
  await updateDoc(doc(db, 'parties', room.code), {
    [`${prefix}.connected`]: true,
    [`${prefix}.lastSeenMs`]: now,
  });
}

// ---------------------------------------------------------------------------
// Graceful Leave / Disconnect Handling
// ---------------------------------------------------------------------------
export async function leavePartyRoom(
  room: PartyRoom,
  role: PartyRole,
  playerName: string,
): Promise<void> {
  clearActivePartySession();

  if (room.transport === 'local-tab') {
    if (role === 'host') {
      writeLocalRoom({
        ...room,
        status: 'ended',
        host: { ...room.host, connected: false },
        disconnectNotice: `${playerName} (Host) closed the party.`,
      });
      setTimeout(() => removeLocalRoom(room.code), 3000);
    } else {
      writeLocalRoom({
        ...room,
        status: 'waiting',
        playerCount: 1,
        guest: null,
        p2: emptyPartyPlayerState(),
        disconnectNotice: `${playerName} left the party.`,
      });
    }
    return;
  }

  const ref = doc(db, 'parties', room.code);
  try {
    if (role === 'host') {
      await updateDoc(ref, {
        status: 'ended',
        'host.connected': false,
        disconnectNotice: `${playerName} (Host) ended the party.`,
      });
      // Clean up after brief delay so guest sees disconnectNotice
      setTimeout(() => {
        void deleteDoc(ref).catch(() => {});
      }, 4000);
    } else {
      await updateDoc(ref, {
        status: 'waiting',
        playerCount: 1,
        guest: null,
        p2: emptyPartyPlayerState(),
        disconnectNotice: `${playerName} left the party.`,
      });
    }
  } catch {
    // Ignore if already deleted
  }
}
