import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Crown,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  VolumeX,
} from 'lucide-react';
import type { PlayerProfile } from '../lib/leaderboardService';
import {
  sendGlobalChatMessage,
  subscribeToGlobalChat,
  type ChatMessage,
} from '../lib/chatService';
import {
  CHAT_MESSAGE_MAX_LENGTH,
  sanitizeAndModerateChatMessage,
} from '../lib/nameFilter';
import { EmblemIcon } from './EmblemIcon';
import { StyledPlayerName } from './StyledPlayerName';
import {
  getFrameTokenById,
  resolvePublicCosmetics,
  type PlayerShopState,
} from '../lib/shopCatalog';

interface BasecampChatPanelProps {
  player: PlayerProfile | null;
  players: PlayerProfile[];
  shopState?: PlayerShopState | null;
  onOpenCallsign: () => void;
}

const QUICK_SHOUTS = [
  'GG everyone!',
  'Who is playing Hanish Trees?',
  'Try beating #1!',
  'Good luck on the highway!',
];

const COOLDOWN_MS = 1800;
const MUTED_STORAGE_KEY = 'kpsi_chat_muted_players_v1';

function loadMutedIds(): string[] {
  try {
    const raw = localStorage.getItem(MUTED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveMutedIds(ids: string[]): void {
  try {
    localStorage.setItem(MUTED_STORAGE_KEY, JSON.stringify(ids.slice(0, 50)));
  } catch {
    // ignore
  }
}

function formatMessageTime(ms: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 45) return 'now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const d = new Date(ms);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function BasecampChatPanel({
  player,
  players,
  shopState = null,
  onOpenCallsign,
}: BasecampChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatError, setChatError] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'error' | 'warn';
    text: string;
  } | null>(null);
  const [lastSentAt, setLastSentAt] = useState(0);
  const [lastSentText, setLastSentText] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mutedIds, setMutedIds] = useState<string[]>(() => loadMutedIds());

  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const topPlayerId = players[0]?.playerId ?? null;

  useEffect(() => {
    const unsubscribe = subscribeToGlobalChat(
      (nextMessages) => {
        setMessages(nextMessages);
        setLoading(false);
        setChatError(null);
      },
      (errMsg) => {
        setChatError(errMsg);
        setLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  // Keep relative timestamps fresh
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const playersById = useMemo(
    () => new Map(players.map((p) => [p.playerId, p])),
    [players],
  );

  const visibleMessages = useMemo(
    () => messages.filter((m) => !mutedIds.includes(m.playerId)),
    [messages, mutedIds],
  );

  // Auto-scroll to newest messages when the user is near the bottom
  useEffect(() => {
    if (!isNearBottom) return;
    const box = scrollBoxRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [visibleMessages.length, isNearBottom]);

  const handleScroll = () => {
    const box = scrollBoxRef.current;
    if (!box) return;
    const distFromBottom = box.scrollHeight - box.scrollTop - box.clientHeight;
    setIsNearBottom(distFromBottom < 48);
  };

  const scrollToLatest = () => {
    const box = scrollBoxRef.current;
    if (box) {
      box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
      setIsNearBottom(true);
    }
  };

  const toggleMutePlayer = (targetPlayerId: string) => {
    setMutedIds((prev) => {
      const next = prev.includes(targetPlayerId)
        ? prev.filter((id) => id !== targetPlayerId)
        : [...prev, targetPlayerId];
      saveMutedIds(next);
      return next;
    });
  };

  const draftPreview = useMemo(
    () => (draft.trim().length > 0 ? sanitizeAndModerateChatMessage(draft) : null),
    [draft],
  );

  const submitText = async (rawText: string) => {
    if (!player) {
      onOpenCallsign();
      return;
    }

    const now = Date.now();
    if (now - lastSentAt < COOLDOWN_MS) {
      setSendFeedback({
        type: 'warn',
        text: 'Slow down a little — wait a moment before sending another message.',
      });
      return;
    }

    const check = sanitizeAndModerateChatMessage(rawText);
    if (!check.valid) {
      setSendFeedback({
        type: 'error',
        text: check.blockedReason || 'Blocked by Chat Security.',
      });
      return;
    }

    if (
      check.sanitized.toLowerCase() === lastSentText.toLowerCase() &&
      now - lastSentAt < 10000
    ) {
      setSendFeedback({
        type: 'warn',
        text: 'Avoid sending the exact same message repeatedly.',
      });
      return;
    }

    setSending(true);
    setSendFeedback(null);

    try {
      const result = await sendGlobalChatMessage({
        player,
        rawText,
      });
      setDraft('');
      setLastSentAt(Date.now());
      setLastSentText(result.sanitizedText);
      setIsNearBottom(true);
      if (result.wasCensored) {
        setSendFeedback({
          type: 'warn',
          text: 'Part of your message was auto-censored by Chat Security.',
        });
      }
    } catch (err) {
      setSendFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send message right now.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    void submitText(draft);
  };

  return (
    <section
      id="chat"
      aria-label="Global Basecamp Chat"
      className="scroll-mt-24 h-full bg-[#101A2F]/96 border border-[#38BDF8]/20 rounded-3xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="p-5 border-b border-[#F8FAFC]/10 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#0B1426]/45">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-[#38BDF8]/24 to-[#6366F1]/24 border border-[#38BDF8]/40 flex items-center justify-center text-[#7DD3FC] shrink-0">
            <MessageSquare className="w-4 h-4" />
            <span className="kpsi-live-dot absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#34D399]" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-[#FFFFFF] tracking-tight truncate">
              Basecamp Global Chat
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Live lounge (keeps latest 10 msgs) · Protected by Roblox-grade Chat Security
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mutedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMutedIds([]);
                saveMutedIds([]);
              }}
              className="text-[11px] font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              Unmute ({mutedIds.length})
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#34D399]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Moderated</span>
          </span>
        </div>
      </div>

      {/* Live Message Feed */}
      <div className="relative flex-1">
        <div
          ref={scrollBoxRef}
          onScroll={handleScroll}
          className="h-[340px] sm:h-[380px] overflow-y-auto px-4 sm:px-5 py-4 space-y-2.5"
        >
          {chatError && (
            <div className="flex items-start gap-2 text-xs text-[#FCA5A5] bg-[#EF4444]/12 border border-[#EF4444]/30 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]" />
              <span>{chatError}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 rounded-xl bg-[#1A2845]/55 animate-pulse" />
              ))}
            </div>
          ) : visibleMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2">
              <MessageSquare className="w-8 h-8 text-[#38BDF8]/60" />
              <div className="text-sm font-bold text-[#F8FAFC]">
                Start the Basecamp conversation
              </div>
              <p className="text-xs text-[#94A3B8] max-w-xs">
                Say hello, share your Hanish Trees wave record, or challenge players on the leaderboard!
              </p>
            </div>
          ) : (
            visibleMessages.map((msg) => {
              const isSelf = player?.playerId === msg.playerId;
              const isLeader = topPlayerId !== null && msg.playerId === topPlayerId;
              const senderProfile = playersById.get(msg.playerId);
              const cosmetics = resolvePublicCosmetics(
                senderProfile ?? { emblem: msg.emblem },
                isSelf ? shopState : null,
              );

              return (
                <div
                  key={msg.messageId}
                  className={`group flex items-start gap-2.5 rounded-xl px-3 py-2.5 border transition-colors ${
                    isSelf
                      ? 'bg-[#38BDF8]/12 border-[#38BDF8]/30'
                      : 'bg-[#080E1C]/78 border-[#F8FAFC]/8 hover:border-[#F8FAFC]/15'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg bg-[#101A2F] border flex items-center justify-center shrink-0 mt-0.5 ${
                      isLeader
                        ? 'border-[#FACC15]/55 text-[#FACC15]'
                        : isSelf
                          ? 'border-[#38BDF8]/50 text-[#38BDF8]'
                          : 'border-[#F8FAFC]/12 text-[#94A3B8]'
                    } ${getFrameTokenById(cosmetics.profileFrame)}`}
                  >
                    <EmblemIcon emblem={cosmetics.avatarIcon} className="w-3.5 h-3.5" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isLeader && (
                          <Crown className="w-3 h-3 text-[#FACC15] shrink-0" aria-label="#1 Leader" />
                        )}
                        <StyledPlayerName
                          name={msg.displayName}
                          nameColor={cosmetics.nameColor}
                          nameAnim={cosmetics.nameAnim}
                          className={`text-xs font-bold truncate ${
                            isSelf
                              ? 'text-[#7DD3FC]'
                              : isLeader
                                ? 'text-[#FDE047]'
                                : 'text-[#F8FAFC]'
                          }`}
                        />
                        {isSelf && (
                          <span className="text-[10px] font-semibold text-[#38BDF8]">(You)</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                          {formatMessageTime(msg.createdAtMs, nowMs)}
                        </span>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => toggleMutePlayer(msg.playerId)}
                            title={`Mute ${msg.displayName}`}
                            aria-label={`Mute ${msg.displayName}`}
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#64748B] hover:text-[#F87171] transition-opacity cursor-pointer"
                          >
                            <VolumeX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs sm:text-[13px] text-[#E2E8F0] leading-relaxed break-words">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {!isNearBottom && visibleMessages.length > 0 && (
          <button
            type="button"
            onClick={scrollToLatest}
            className="absolute bottom-3 right-4 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#38BDF8] text-[#08101E] text-xs font-extrabold shadow-lg cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>Latest</span>
          </button>
        )}
      </div>

      {/* Composer Footer */}
      <div className="p-4 border-t border-[#F8FAFC]/10 bg-[#080E1C]/72 space-y-2.5 shrink-0">
        {player ? (
          <>
            {/* Quick Friendly Shouts */}
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_SHOUTS.map((shout) => (
                <button
                  key={shout}
                  type="button"
                  disabled={sending}
                  onClick={() => void submitText(shout)}
                  className="px-2.5 py-1 rounded-lg bg-[#101A2F] border border-[#F8FAFC]/10 hover:border-[#38BDF8]/45 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {shout}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (sendFeedback) setSendFeedback(null);
                  }}
                  maxLength={CHAT_MESSAGE_MAX_LENGTH}
                  placeholder={`Message as ${player.displayName}...`}
                  aria-label="Global chat message"
                  className="w-full pl-3.5 pr-14 py-2.5 rounded-xl bg-[#101A2F] border border-[#F8FAFC]/14 text-sm text-[#F8FAFC] placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#38BDF8] transition-colors"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-[#64748B] tabular-nums pointer-events-none">
                  {draft.length}/{CHAT_MESSAGE_MAX_LENGTH}
                </span>
              </div>

              <button
                type="submit"
                disabled={sending || !draftPreview?.valid}
                className="arcade-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#08101E] text-xs sm:text-sm font-extrabold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>

            {/* Live Roblox-Grade Moderation Preview & Feedback */}
            {draftPreview && !draftPreview.valid && (
              <div className="flex items-start gap-2 text-xs text-[#FCA5A5]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]" />
                <span>
                  {draftPreview.blockedReason}
                  {draftPreview.wasCensored && draftPreview.sanitized && (
                    <span className="ml-1 font-mono text-[#F87171]">({draftPreview.sanitized})</span>
                  )}
                </span>
              </div>
            )}

            {draftPreview && draftPreview.valid && draftPreview.wasCensored && (
              <div className="flex items-start gap-2 text-xs text-[#FDE047]">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#FACC15]" />
                <span>
                  Auto-censored preview:{' '}
                  <strong className="font-mono text-[#FFFFFF]">{draftPreview.sanitized}</strong>
                </span>
              </div>
            )}

            {sendFeedback && (
              <div
                className={`text-xs font-medium ${
                  sendFeedback.type === 'error' ? 'text-[#FCA5A5]' : 'text-[#FDE047]'
                }`}
              >
                {sendFeedback.text}
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#101A2F] border border-[#38BDF8]/30 rounded-xl p-3.5">
            <p className="text-xs text-[#CBD5E1]">
              Set your player name to join the live Basecamp chat room.
            </p>
            <button
              type="button"
              onClick={onOpenCallsign}
              className="arcade-btn-primary px-4 py-2 rounded-xl bg-[#38BDF8] text-[#08101E] text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
            >
              Set Player Name
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
