import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, ensureAnonymousAuth, handleFirestoreError, OperationType } from './firebase';
import {
  restoreCachedProfileToCloud,
  type EmblemId,
  type PlayerProfile,
} from './leaderboardService';
import {
  sanitizeAndCensorName,
  sanitizeAndModerateChatMessage,
} from './nameFilter';

export interface ChatMessage {
  messageId: string;
  playerId: string;
  displayName: string;
  emblem: EmblemId;
  text: string;
  createdAtMs: number;
}

const MAX_CHAT_MESSAGES = 10;
const CHAT_EPOCH_FLOOR = Timestamp.fromMillis(1577836800000); // 2020-01-01T00:00:00Z
const VALID_EMBLEMS = new Set<EmblemId>([
  'compass',
  'crown',
  'flame',
  'mountain',
  'leaf',
  'wheel',
]);

function generateMessageId(): string {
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
  return `msg_${suffix}`;
}

function safeDisplayName(raw: unknown): string {
  const check = sanitizeAndCensorName(String(raw || 'Player'));
  if (check.valid && check.sanitized) return check.sanitized;
  if (check.wasCensored && check.sanitized) return check.sanitized;
  return 'Player';
}

function safeChatText(raw: unknown): string {
  const check = sanitizeAndModerateChatMessage(String(raw || ''));
  if (check.sanitized) return check.sanitized;
  return '*****';
}

function safeEmblem(raw: unknown): EmblemId {
  const value = String(raw || 'compass') as EmblemId;
  return VALID_EMBLEMS.has(value) ? value : 'compass';
}

export function subscribeToGlobalChat(
  onMessages: (messages: ChatMessage[]) => void,
  onError: (message: string) => void,
): () => void {
  const chatQuery = query(
    collection(db, 'chatMessages'),
    where('createdAt', '>', CHAT_EPOCH_FLOOR),
    orderBy('createdAt', 'desc'),
    limit(MAX_CHAT_MESSAGES),
  );

  return onSnapshot(
    chatQuery,
    (snapshot) => {
      const list: ChatMessage[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data({ serverTimestamps: 'estimate' });
          const ts = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
          return {
            messageId: docSnap.id,
            playerId: String(d.playerId || ''),
            displayName: safeDisplayName(d.displayName),
            emblem: safeEmblem(d.emblem),
            text: safeChatText(d.text),
            createdAtMs: ts,
          };
        })
        .reverse();

      onMessages(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'chatMessages');
      } catch (e) {
        onError(e instanceof Error ? e.message : 'Unable to connect to global chat.');
      }
    },
  );
}

async function pruneOldChatMessages(): Promise<void> {
  const snap = await getDocs(
    query(
      collection(db, 'chatMessages'),
      where('createdAt', '>', CHAT_EPOCH_FLOOR),
      orderBy('createdAt', 'desc'),
      limit(100),
    ),
  );
  if (snap.docs.length <= MAX_CHAT_MESSAGES) return;
  const excess = snap.docs.slice(MAX_CHAT_MESSAGES);
  const batch = writeBatch(db);
  for (const oldDoc of excess) {
    batch.delete(oldDoc.ref);
  }
  await batch.commit();
}

export async function sendGlobalChatMessage(params: {
  player: PlayerProfile;
  rawText: string;
}): Promise<{
  messageId: string;
  sanitizedText: string;
  wasCensored: boolean;
}> {
  const moderated = sanitizeAndModerateChatMessage(params.rawText);
  if (!moderated.valid) {
    throw new Error(moderated.blockedReason || 'Message blocked by Chat Security.');
  }

  const nameCheck = sanitizeAndCensorName(params.player.displayName);
  const safeName = nameCheck.valid ? nameCheck.sanitized : 'Player';
  const emblem = safeEmblem(params.player.emblem);

  // Guarantee parent player doc exists so Firestore security rule exists(/players/{playerId}) succeeds
  await ensureAnonymousAuth();
  const playerRef = doc(db, 'players', params.player.playerId);
  try {
    const snap = await getDoc(playerRef);
    if (!snap.exists()) {
      await restoreCachedProfileToCloud({
        ...params.player,
        displayName: safeName,
        emblem,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `players/${params.player.playerId}`);
  }

  const messageId = generateMessageId();
  const path = `chatMessages/${messageId}`;

  try {
    await setDoc(doc(db, 'chatMessages', messageId), {
      playerId: params.player.playerId,
      displayName: safeName,
      emblem,
      text: moderated.sanitized,
      createdAt: serverTimestamp(),
    });

    // Keep only the latest 10 messages in Firestore so storage stays clean
    void pruneOldChatMessages().catch(() => {});

    return {
      messageId,
      sanitizedText: moderated.sanitized,
      wasCensored: moderated.wasCensored,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
