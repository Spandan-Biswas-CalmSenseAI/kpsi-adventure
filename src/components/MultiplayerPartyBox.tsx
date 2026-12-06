import React, { useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  LogOut,
  Play,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { GAME_REGISTRY } from '../games/registry';
import type { GameId } from '../games/markingSchemes';
import {
  isValidPartyCode,
  normalizePartyCode,
  P1_COLOR,
  P2_COLOR,
  type PartyRole,
  type PartyRoom,
} from '../lib/partyService';

interface MultiplayerPartyBoxProps {
  room: PartyRoom | null;
  role: PartyRole | null;
  notice: string | null;
  onDismissNotice: () => void;
  onCreateParty: (gameId: GameId) => Promise<void>;
  onJoinParty: (code: string) => Promise<void>;
  onLeaveParty: () => Promise<void>;
  onChangeGame: (gameId: GameId) => Promise<void>;
  onStartMatch: () => Promise<void>;
}

export function MultiplayerPartyBox({
  room,
  role,
  notice,
  onDismissNotice,
  onCreateParty,
  onJoinParty,
  onLeaveParty,
  onChangeGame,
  onStartMatch,
}: MultiplayerPartyBoxProps) {
  const [mode, setMode] = useState<'idle' | 'join'>('idle');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedGame = room ? GAME_REGISTRY.find((g) => g.id === room.gameId) : null;

  const handleCreateClick = async () => {
    setError(null);
    onDismissNotice();
    setBusy(true);
    try {
      await onCreateParty('kelu-adventure');
      setMode('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create party room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizePartyCode(joinCode);
    if (!isValidPartyCode(code)) {
      setError('Enter a valid 4-letter uppercase room code (e.g., ABCD).');
      return;
    }
    setError(null);
    onDismissNotice();
    setBusy(true);
    try {
      await onJoinParty(code);
      setJoinCode('');
      setMode('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join party room.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleStart = async () => {
    setError(null);
    setBusy(true);
    try {
      await onStartMatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start multiplayer match.');
    } finally {
      setBusy(false);
    }
  };

  const isHost = role === 'host';
  const hasGuest = Boolean(room?.guest);

  return (
    <section
      id="multiplayer-party"
      aria-label="2-Player Real-Time Multiplayer Party"
      className="relative overflow-hidden rounded-3xl border border-[#F472B6]/30 bg-gradient-to-br from-[#111C36]/96 via-[#141736]/96 to-[#1A1334]/96 p-5 sm:p-6 shadow-[0_20px_50px_-28px_rgba(244,114,182,0.45)]"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left Title & Status */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F472B6]/15 border border-[#F472B6]/40 text-[11px] font-extrabold text-[#F9A8D4]">
              <Users className="w-3 h-3" />
              <span>2-PLAYER CO-OP &amp; VS PARTY</span>
            </span>
            {room && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#080E1C]/80 border border-[#38BDF8]/35 text-[11px] font-mono font-bold text-[#7DD3FC]">
                <span>{room.playerCount}/2 PLAYERS</span>
                {room.transport === 'local-tab' && (
                  <span className="text-[#FACC15]">· Local Tab Sync</span>
                )}
              </span>
            )}
          </div>

          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#FFFFFF] tracking-tight">
            Multiplayer Party Box
          </h2>
          <p className="text-xs sm:text-sm text-[#CBD5E1]">
            Play any of the 9 arcade games together in real time—see Player 2&apos;s car, frog, runner, or colored click bursts live!
          </p>
        </div>

        {/* Right Primary Controls when NOT in a room */}
        {!room && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={handleCreateClick}
              className="arcade-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#60A5FA] text-xs sm:text-sm font-extrabold text-[#08101E] cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Create Party</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setMode((m) => (m === 'join' ? 'idle' : 'join'));
              }}
              className={`arcade-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap ${
                mode === 'join'
                  ? 'bg-[#F472B6] border-[#F472B6] text-[#08101E]'
                  : 'bg-[#192442] border-[#F472B6]/45 text-[#F9A8D4] hover:text-[#FFFFFF]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Join Party</span>
            </button>
          </div>
        )}
      </div>

      {/* Notice / Disconnect / Error Banner */}
      {(error || notice) && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#F87171]/12 border border-[#F87171]/40 px-4 py-2.5 text-xs text-[#FCA5A5]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
            <span>{error || notice}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              onDismissNotice();
            }}
            className="text-[11px] font-bold text-[#F8FAFC] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Join Party 4-Character Input Form */}
      {!room && mode === 'join' && (
        <form
          onSubmit={handleJoinSubmit}
          className="mt-4 pt-4 border-t border-[#F8FAFC]/12 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <label htmlFor="party-code-input" className="text-xs font-bold text-[#CBD5E1] whitespace-nowrap">
              Room Code:
            </label>
            <input
              id="party-code-input"
              type="text"
              value={joinCode}
              onChange={(e) => {
                setJoinCode(normalizePartyCode(e.target.value));
                setError(null);
              }}
              maxLength={4}
              placeholder="ABCD"
              autoComplete="off"
              className="w-36 px-3.5 py-2 rounded-xl bg-[#080E1C] border border-[#F472B6]/45 text-center font-mono text-base font-extrabold tracking-[0.28em] uppercase text-[#FFFFFF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
            />
            <button
              type="submit"
              disabled={busy || joinCode.length !== 4}
              className="arcade-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F472B6] hover:bg-[#F9A8D4] text-[#08101E] text-xs sm:text-sm font-extrabold disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
              <span>Join</span>
            </button>
          </div>
          <span className="text-[11px] text-[#94A3B8]">
            Strict 2-player limit · Enter the host&apos;s 4-letter uppercase code
          </span>
        </form>
      )}

      {/* Active Party Lobby Panel */}
      {room && (
        <div className="mt-4 pt-4 border-t border-[#F8FAFC]/12 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Room Code + Copy Button */}
          <div className="lg:col-span-4 flex items-center justify-between gap-3 rounded-2xl bg-[#080E1C]/85 border border-[#38BDF8]/30 px-4 py-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Party Code
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-black tracking-[0.24em] text-[#FFFFFF]">
                {room.code}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="arcade-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#162444] border border-[#38BDF8]/40 text-xs font-bold text-[#7DD3FC] hover:text-[#FFFFFF] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Code'}</span>
            </button>
          </div>

          {/* Player Slots + Waiting / Connected Indicator */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#080E1C]/80 border border-[#38BDF8]/35 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: P1_COLOR }}>
                <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                <span>Player 1 (Host)</span>
              </div>
              <div className="mt-0.5 text-xs sm:text-sm font-extrabold text-[#FFFFFF] truncate">
                {room.host.displayName}
              </div>
            </div>

            <div
              className={`rounded-2xl bg-[#080E1C]/80 border px-3.5 py-2.5 ${
                hasGuest ? 'border-[#F472B6]/45' : 'border-[#F8FAFC]/12'
              }`}
            >
              <div
                className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider"
                style={{ color: hasGuest ? P2_COLOR : '#94A3B8' }}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    hasGuest ? 'bg-[#34D399]' : 'bg-[#FACC15] animate-pulse'
                  }`}
                />
                <span>Player 2</span>
              </div>
              <div className="mt-0.5 text-xs sm:text-sm font-extrabold truncate text-[#E2E8F0]">
                {room.guest ? room.guest.displayName : 'Waiting for Player 2...'}
              </div>
            </div>
          </div>

          {/* Game Picker & Start / Leave Controls */}
          <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
            {isHost ? (
              <div className="flex items-center gap-2 flex-1 min-w-[170px]">
                <Gamepad2 className="w-4 h-4 text-[#FACC15] shrink-0" />
                <select
                  aria-label="Select party game"
                  value={room.gameId}
                  onChange={(e) => void onChangeGame(e.target.value as GameId)}
                  className="w-full px-3 py-2 rounded-xl bg-[#080E1C] border border-[#F8FAFC]/20 text-xs font-bold text-[#FFFFFF] focus:outline-none focus:border-[#38BDF8] cursor-pointer"
                >
                  {GAME_REGISTRY.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-[#080E1C]/80 border border-[#F8FAFC]/14 text-xs font-bold text-[#E2E8F0]">
                Game: <span className="text-[#FACC15]">{selectedGame?.title || room.gameId}</span>
              </div>
            )}

            {isHost && (
              <button
                type="button"
                disabled={!hasGuest || busy}
                onClick={handleStart}
                className="arcade-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#34D399] hover:bg-[#6EE7B7] text-[#08101E] text-xs font-extrabold disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{hasGuest ? 'Start Game' : 'Need P2'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void onLeaveParty()}
              className="arcade-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B253E] border border-[#F8FAFC]/16 text-xs font-bold text-[#CBD5E1] hover:text-[#F87171] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
