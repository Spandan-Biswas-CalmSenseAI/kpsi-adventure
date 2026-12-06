import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';
import type { GameCatalogEntry } from '../games/registry';
import type { RunResult } from '../games/markingSchemes';
import { QUALITY_TIERS, type QualityTier } from '../lib/quality';
import { soundEngine } from '../lib/audio';
import {
  savePlayerIdentity,
  submitRunScore,
  type PlayerProfile,
} from '../lib/leaderboardService';
import { sanitizeAndCensorName, DISPLAY_NAME_MAX_LENGTH } from '../lib/nameFilter';
import {
  createActionCooldownGuard,
  createRunSecuritySession,
  type RunSecuritySession,
} from '../lib/antiCheat';
import {
  recordRunAchievements,
  type EvaluatedAchievement,
} from '../lib/achievements';
import {
  recordDailyMissionRun,
  type DailyMissionDefinition,
} from '../lib/dailyMissions';
import { BasecampAtmosphere } from './BasecampAtmosphere';
import { AchievementIcon } from './AchievementIcon';
import type { MultiplayerBridge } from '../lib/partyService';

export type ShellPhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface GameCanvasProps {
  phase: ShellPhase;
  quality: QualityTier;
  runKey: number;
  multiplayer?: MultiplayerBridge;
  onGameOver: (result: RunResult) => void;
  onRequestPause: () => void;
  finishRunRef?: React.MutableRefObject<(() => void) | null>;
}

interface GameShellProps {
  game: GameCatalogEntry;
  player: PlayerProfile | null;
  quality: QualityTier;
  multiplayer?: MultiplayerBridge;
  onQualityChange: (tier: QualityTier) => void;
  onExit: () => void;
  onLeaveParty?: () => void;
  onOpenLeaderboard: () => void;
  onPlayerUpdated: (profile: PlayerProfile) => void;
  renderGame: (props: GameCanvasProps) => React.ReactNode;
}

export function GameShell({
  game,
  player,
  quality,
  multiplayer,
  onQualityChange,
  onExit,
  onLeaveParty,
  onOpenLeaderboard,
  onPlayerUpdated,
  renderGame,
}: GameShellProps) {
  const [phase, setPhase] = useState<ShellPhase>(() => (multiplayer?.active ? 'PLAYING' : 'TITLE'));
  const [runKey, setRunKey] = useState(1);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [volume, setVolume] = useState(() => soundEngine.getVolume());
  const [countdown, setCountdown] = useState<number | null>(() => (multiplayer?.active ? 3 : null));
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'needs_name' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [newlyUnlocked, setNewlyUnlocked] = useState<EvaluatedAchievement[]>([]);
  const [completedMissions, setCompletedMissions] = useState<DailyMissionDefinition[]>([]);

  const [inlineName, setInlineName] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const finishRunRef = useRef<(() => void) | null>(null);
  const exitAfterSaveRef = useRef(false);
  const runSessionRef = useRef<RunSecuritySession | null>(null);
  const clickCooldownGuardRef = useRef(createActionCooldownGuard(36, 28));
  const prevPhaseRef = useRef<ShellPhase>('TITLE');

  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (prev === 'PLAYING' && phase === 'PAUSED') {
      runSessionRef.current?.pause();
    } else if (prev === 'PAUSED' && phase === 'PLAYING') {
      runSessionRef.current?.resume();
    }
  }, [phase]);

  useEffect(() => {
    if (countdown === null) return;
    soundEngine.playCountdownTick(countdown === 0);
    const delay = countdown === 0 ? 450 : 650;
    const t = window.setTimeout(() => {
      setCountdown((c) => (c === null ? null : c > 0 ? c - 1 : null));
    }, delay);
    return () => window.clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (multiplayer?.active && phase === 'PLAYING' && !runSessionRef.current) {
      runSessionRef.current = createRunSecuritySession(game.id);
    }
  }, [multiplayer?.active, phase, game.id]);

  const startNewRun = useCallback(() => {
    setLastResult(null);
    setSyncStatus('idle');
    setSyncError(null);
    setIsNewBest(false);
    setNewlyUnlocked([]);
    setCompletedMissions([]);
    setShowQualityMenu(false);
    exitAfterSaveRef.current = false;
    finishRunRef.current = null;
    runSessionRef.current = createRunSecuritySession(game.id);
    setRunKey((k) => k + 1);
    setCountdown(3);
    setPhase('PLAYING');
  }, [game.id]);

  const performScoreSync = useCallback(
    async (activePlayer: PlayerProfile, result: RunResult) => {
      setSyncStatus('saving');
      setSyncError(null);
      try {
        const { updatedProfile, isNewPersonalBest } = await submitRunScore({
          player: activePlayer,
          gameId: result.gameId,
          rawScore: result.rawScore,
          kuhhPoints: result.kuhhPoints,
          summaryMetric: result.summaryMetric,
        });
        setIsNewBest(isNewPersonalBest);
        setSyncStatus('saved');
        const unlockedNow = recordRunAchievements(updatedProfile, result);
        if (unlockedNow.length > 0) {
          setNewlyUnlocked(unlockedNow);
        }
        const missionsNow = recordDailyMissionRun(updatedProfile.playerId, result);
        if (missionsNow.length > 0) {
          setCompletedMissions(missionsNow);
        }
        onPlayerUpdated(updatedProfile);
        if (exitAfterSaveRef.current) {
          exitAfterSaveRef.current = false;
          onExit();
        }
      } catch (err) {
        const unlockedNow = recordRunAchievements(activePlayer, result);
        if (unlockedNow.length > 0) {
          setNewlyUnlocked(unlockedNow);
        }
        const missionsNow = recordDailyMissionRun(activePlayer.playerId, result);
        if (missionsNow.length > 0) {
          setCompletedMissions(missionsNow);
        }
        exitAfterSaveRef.current = false;
        setSyncStatus('error');
        const rawMsg = err instanceof Error ? err.message : 'Cloud sync failed.';
        if (/Missing or insufficient permissions/i.test(rawMsg)) {
          setSyncError(
            'Cloud save was blocked by Firestore rules: publish the updated firestore.rules to Firebase (gen-lang-client-0088418604) so the new games can write to the leaderboard.',
          );
        } else {
          setSyncError(rawMsg);
        }
      }
    },
    [onPlayerUpdated, onExit],
  );

  const handleGameOver = useCallback(
    (result: RunResult) => {
      soundEngine.playGameOver();
      const validation = runSessionRef.current
        ? runSessionRef.current.validateResult(result)
        : {
            valid: true,
            elapsedSeconds: 1,
            kuhhPoints: result.kuhhPoints,
            rawScore: result.rawScore,
          };
      runSessionRef.current = null;

      if (!validation.valid) {
        const sanitizedResult: RunResult = {
          ...result,
          kuhhPoints: 0,
          rawScore: 0,
        };
        setLastResult(sanitizedResult);
        setPhase('GAME_OVER');
        setSyncStatus('error');
        setSyncError(validation.reason || 'Run blocked by anti-cheat rate validation.');
        return;
      }

      const verifiedResult: RunResult = {
        ...result,
        kuhhPoints: validation.kuhhPoints,
        rawScore: validation.rawScore,
      };
      setLastResult(verifiedResult);
      setPhase('GAME_OVER');
      if (player) {
        void performScoreSync(player, verifiedResult);
      } else {
        exitAfterSaveRef.current = false;
        setSyncStatus('needs_name');
      }
    },
    [player, performScoreSync],
  );

  const handleInlineNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lastResult) return;
    setInlineError(null);
    const check = sanitizeAndCensorName(inlineName);
    if (!check.valid) {
      setInlineError(check.blockedReason || 'Invalid player name.');
      return;
    }
    setSyncStatus('saving');
    try {
      const { profile } = await savePlayerIdentity(inlineName, 'compass');
      onPlayerUpdated(profile);
      await performScoreSync(profile, lastResult);
    } catch (err) {
      setSyncStatus('needs_name');
      setInlineError(err instanceof Error ? err.message : 'Could not save player name.');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (phase === 'TITLE' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startNewRun();
      } else if (phase === 'PLAYING' && e.key === 'Escape') {
        e.preventDefault();
        setPhase('PAUSED');
      } else if (phase === 'PAUSED' && e.key === 'Escape') {
        e.preventDefault();
        setPhase('PLAYING');
      } else if ((e.key === 'm' || e.key === 'M') && phase !== 'GAME_OVER') {
        const next = soundEngine.toggleMute();
        setMuted(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, startNewRun]);

  const toggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleVolumeChange = (nextVol: number) => {
    soundEngine.setVolume(nextVol);
    setVolume(soundEngine.getVolume());
    setMuted(soundEngine.isMuted());
  };

  const inlinePreview = inlineName.trim() ? sanitizeAndCensorName(inlineName) : null;

  const handleCanvasPointerCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'PLAYING') return;
    if (!clickCooldownGuardRef.current(e.nativeEvent.isTrusted)) {
      e.stopPropagation();
    }
  };

  const effectivePhase: ShellPhase =
    phase === 'PLAYING' && countdown !== null && countdown > 0 ? 'PAUSED' : phase;

  return (
    <div className="fixed inset-0 h-[100dvh] z-40 bg-[#080E1C] text-[#F8FAFC] overflow-hidden select-none">
      {/* Live Game Canvas Layer with capture-phase anti-auto-clicker cooldown guard */}
      <div
        className="absolute inset-0"
        onPointerDownCapture={handleCanvasPointerCapture}
      >
        {renderGame({
          phase: effectivePhase,
          quality,
          runKey,
          multiplayer,
          onGameOver: handleGameOver,
          onRequestPause: () => setPhase('PAUSED'),
          finishRunRef,
        })}
      </div>

      {/* 3-2-1-GO! Countdown Overlay */}
      {phase === 'PLAYING' && countdown !== null && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <div className="px-8 py-4 rounded-3xl bg-[#080E1C]/80 border border-[#38BDF8]/40 backdrop-blur-md shadow-2xl text-center">
            <div className="font-display text-5xl sm:text-7xl font-black tracking-tight text-[#FFFFFF]">
              {countdown === 0 ? (
                <span className="text-[#34D399]">GO!</span>
              ) : (
                <span className="text-[#FACC15]">{countdown}</span>
              )}
            </div>
            {multiplayer?.active && (
              <div className="mt-1 text-xs font-bold text-[#F9A8D4]">
                2P Party · Room {multiplayer.roomCode}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live 2-Player Multiplayer VS / Co-op HUD Strip (tucked top-right under controls to avoid overlapping game HUDs) */}
      {phase === 'PLAYING' && multiplayer?.active && (
        <div className="pointer-events-none fixed top-16 right-3 z-20 flex flex-wrap items-center justify-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#0B1220]/92 border border-[#F472B6]/40 backdrop-blur-md shadow-lg text-xs">
            <span className="font-mono font-extrabold text-[#FACC15]">
              {multiplayer.roomCode}
            </span>
            <span className="text-[#64748B]">|</span>
            <span className="font-bold" style={{ color: multiplayer.localColor }}>
              You ({multiplayer.localName})
            </span>
            <span className="text-[#94A3B8]">vs</span>
            <span className="font-bold flex items-center gap-1" style={{ color: multiplayer.remoteColor }}>
              <span
                className={`w-2 h-2 rounded-full ${
                  multiplayer.remoteConnected ? 'bg-[#34D399]' : 'bg-[#F87171]'
                }`}
              />
              {multiplayer.remoteName}:{' '}
              <span className="font-mono text-[#FFFFFF] tabular-nums">
                {multiplayer.remoteState.kuhh.toLocaleString()}
              </span>
            </span>
            {!multiplayer.remoteConnected && (
              <span className="ml-1 px-1.5 py-0.5 rounded bg-[#F87171]/20 text-[#FCA5A5] text-[10px] font-bold">
                P2 Left
              </span>
            )}
            {onLeaveParty && (
              <button
                type="button"
                onClick={onLeaveParty}
                className="ml-1 px-2 py-0.5 rounded-lg bg-[#1B253E] text-[10px] font-bold text-[#CBD5E1] hover:text-[#F87171] cursor-pointer"
              >
                Leave
              </button>
            )}
          </div>
        </div>
      )}

      {/* Minimal Perimeter Utility Controls during Active Play */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none fixed top-3 right-3 z-20 flex items-center gap-1.5 sm:gap-2">
          <div className="pointer-events-auto relative">
            <button
              type="button"
              onClick={() => setShowQualityMenu((v) => !v)}
              aria-label="Graphics quality setting"
              className="arcade-btn-secondary h-11 w-11 sm:w-auto sm:px-3 rounded-xl bg-[#0B1220]/90 border border-[#F8FAFC]/15 text-xs font-semibold text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" />
              <span className="hidden sm:inline capitalize">{quality === 'xhigh' ? 'XHigh' : quality}</span>
            </button>

            {showQualityMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-[#121D33]/96 backdrop-blur-md border border-[#38BDF8]/30 rounded-xl p-1.5 shadow-2xl space-y-1">
                {QUALITY_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      onQualityChange(tier.id);
                      setShowQualityMenu(false);
                    }}
                    className={`arcade-tab w-full text-left px-3 py-2.5 rounded-lg text-xs cursor-pointer ${
                      quality === tier.id
                        ? 'bg-[#38BDF8] text-[#08101E] font-bold'
                        : 'text-[#F8FAFC] hover:bg-[#1E2E4D]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="arcade-btn-secondary pointer-events-auto h-11 w-11 rounded-xl bg-[#0B1220]/90 border border-[#F8FAFC]/15 flex items-center justify-center text-[#F8FAFC] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#F87171]" /> : <Volume2 className="w-4 h-4 text-[#38BDF8]" />}
          </button>

          <button
            type="button"
            onClick={() => setPhase('PAUSED')}
            aria-label="Pause game"
            className="arcade-btn-secondary pointer-events-auto h-11 w-11 rounded-xl bg-[#0B1220]/90 border border-[#F8FAFC]/15 flex items-center justify-center text-[#F8FAFC] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TITLE SCREEN (+ Lore Prologue when available) */}
      {phase === 'TITLE' && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-8 lg:p-10 overflow-y-auto">
          <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
            <img
              src={game.coverImage}
              alt={game.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-58"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080E1C] via-[#080E1C]/75 to-[#080E1C]/50" />
            <div className="absolute inset-0 opacity-65">
              <BasecampAtmosphere focusedGame={game.id} quality={quality} paused={false} contained />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 shrink-0">
            <button
              type="button"
              onClick={onExit}
              className="arcade-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B1220]/90 border border-[#F8FAFC]/16 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#38BDF8]" />
              <span>Back to Basecamp</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="arcade-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B1220]/90 border border-[#F8FAFC]/16 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#F87171]" /> : <Volume2 className="w-4 h-4 text-[#38BDF8]" />}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
          </div>

          <div className="max-w-3xl space-y-5 my-auto py-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold" style={{ color: game.accentHex }}>
              <span>KPSI Adventure</span>
              <span aria-hidden="true">·</span>
              <span>{game.genre}</span>
              {player && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E2E8F0]">Playing as {player.displayName}</span>
                </>
              )}
            </div>

            <div className="space-y-2">
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-none"
                style={{
                  backgroundImage: `linear-gradient(95deg, #FFFFFF 0%, #F8FAFC 55%, ${game.accentHex} 100%)`,
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                {game.title}
              </h1>
              <p className="text-base sm:text-lg text-[#E2E8F0] max-w-2xl leading-relaxed">
                {game.shortDescription}
              </p>
            </div>

            {/* Fantasy-Realistic Pre-Game Story / Lore Prologue */}
            {game.lore && (
              <div className="bg-[#0C1426]/86 backdrop-blur-md border border-[#FB923C]/40 rounded-2xl p-4 sm:p-5 space-y-2.5 shadow-[0_18px_45px_-20px_rgba(251,146,60,0.4)]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FDBA74]">
                  <Sparkles className="w-3.5 h-3.5 text-[#FB923C]" />
                  <span>{game.lore.eyebrow}</span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#FFFFFF] tracking-tight">
                  {game.lore.heading}
                </h2>
                <div className="space-y-2 text-sm text-[#E2E8F0] leading-relaxed">
                  {game.lore.paragraphs.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#94A3B8]">
                Graphics Quality
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1220]/90 border border-[#F8FAFC]/14 rounded-xl">
                {QUALITY_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => onQualityChange(tier.id)}
                    className={`arcade-tab px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      quality === tier.id
                        ? 'bg-[#38BDF8] text-[#08101E] font-bold'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={startNewRun}
                style={{ backgroundColor: game.accentHex }}
                className="arcade-btn-primary inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl text-[#08101E] font-extrabold text-base cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{game.lore ? game.lore.ctaLabel : 'Start Game'}</span>
              </button>
              <span className="text-xs text-[#CBD5E1]">
                Press Enter or Space to start
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F8FAFC]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#CBD5E1] shrink-0">
            <span>PC: {game.pcControls}</span>
            <span>Mobile: {game.mobileControls}</span>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 bg-[#050914]/84 backdrop-blur-sm flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] overflow-y-auto">
          <div className="w-full max-w-md bg-[#121D33] border border-[#F8FAFC]/14 rounded-2xl p-6 sm:p-7 space-y-6 shadow-2xl">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-extrabold text-[#F8FAFC]">Paused</h2>
              <p className="text-sm text-[#94A3B8]">{game.title}</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#94A3B8]">
                <span>Audio Volume</span>
                <span className="font-mono text-[#38BDF8]">{muted ? 'Muted' : `${Math.round(volume * 100)}%`}</span>
              </div>
              <div className="flex items-center gap-3 p-2.5 bg-[#0B1220] border border-[#F8FAFC]/10 rounded-xl">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-[#38BDF8] hover:text-[#FFFFFF] cursor-pointer"
                  aria-label="Toggle mute"
                >
                  {muted ? <VolumeX className="w-4 h-4 text-[#F87171]" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={muted ? 0 : Math.round(volume * 100)}
                  onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                  className="flex-1 accent-[#38BDF8] cursor-pointer"
                  aria-label="Audio volume slider"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#94A3B8]">Graphics Quality</div>
              <div className="grid grid-cols-5 gap-1 p-1 bg-[#0B1220] border border-[#F8FAFC]/10 rounded-xl">
                {QUALITY_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => onQualityChange(tier.id)}
                    className={`arcade-tab py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      quality === tier.id
                        ? 'bg-[#38BDF8] text-[#08101E] font-bold'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPhase('PLAYING')}
                className="arcade-btn-primary w-full py-3 rounded-xl bg-[#38BDF8] text-[#08101E] font-extrabold text-sm hover:bg-[#7DD3FC] cursor-pointer"
              >
                Resume Game
              </button>
              <button
                type="button"
                onClick={() => {
                  if (finishRunRef.current) {
                    exitAfterSaveRef.current = false;
                    finishRunRef.current();
                  }
                }}
                className="arcade-btn-secondary w-full py-2.5 rounded-xl bg-[#064E3B]/75 border border-[#34D399]/45 text-[#6EE7B7] hover:bg-[#065F46] font-bold text-sm cursor-pointer"
              >
                End Run & Save Kuhhs
              </button>
              <button
                type="button"
                onClick={startNewRun}
                className="arcade-btn-secondary w-full py-2.5 rounded-xl bg-[#1B2B47] border border-[#F8FAFC]/14 text-[#F8FAFC] font-semibold text-sm cursor-pointer"
              >
                Restart Run
              </button>
              <button
                type="button"
                onClick={() => {
                  if (finishRunRef.current) {
                    exitAfterSaveRef.current = true;
                    finishRunRef.current();
                  } else {
                    onExit();
                  }
                }}
                className="arcade-btn-secondary w-full py-2.5 rounded-xl bg-[#0B1220]/80 border border-[#F8FAFC]/12 text-[#CBD5E1] hover:text-[#F8FAFC] text-sm cursor-pointer"
              >
                Save Kuhhs & Back to Basecamp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / SCORE SUBMISSION MODAL */}
      {phase === 'GAME_OVER' && lastResult && (
        <div className="absolute inset-0 z-30 bg-[#050914]/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-[#121D33] border border-[#F8FAFC]/14 rounded-2xl p-6 sm:p-7 space-y-5 my-auto shadow-2xl">
            <div className="space-y-1">
              <div className="text-xs font-bold" style={{ color: game.accentHex }}>
                {game.title} · Run Complete
              </div>
              <h2 className="font-display text-3xl font-extrabold text-[#F8FAFC] tabular-nums tracking-tight">
                +{lastResult.kuhhPoints.toLocaleString()} Kuhh Points
              </h2>
              <p className="text-sm text-[#CBD5E1]">{lastResult.summaryMetric}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-y border-[#F8FAFC]/12 py-4">
              {lastResult.breakdown.map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <div className="text-xs text-[#94A3B8]">{item.label}</div>
                  <div className="text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            {completedMissions.length > 0 && (
              <div className="bg-[#34D399]/12 border border-[#34D399]/40 rounded-xl p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                  {completedMissions.length === 1
                    ? 'Daily Mission Complete'
                    : `${completedMissions.length} Daily Missions Complete`}
                </div>
                <div className="space-y-1.5">
                  {completedMissions.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F8FAFC] truncate">{m.title}</span>
                      <span className="font-mono font-bold text-[#FACC15] shrink-0">
                        +{m.bonusKuhh} Kuhh
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[#CBD5E1]">
                  Head back to Basecamp to claim your bonus Kuhh Points.
                </p>
              </div>
            )}

            {newlyUnlocked.length > 0 && (
              <div className="bg-[#38BDF8]/12 border border-[#38BDF8]/40 rounded-xl p-3.5 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                  {newlyUnlocked.length === 1
                    ? 'Badge Unlocked'
                    : `${newlyUnlocked.length} Badges Unlocked`}
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {newlyUnlocked.map((badge) => (
                    <div key={badge.id} className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${badge.accentHex}22`,
                          color: badge.accentHex,
                        }}
                      >
                        <AchievementIcon icon={badge.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#F8FAFC] truncate">
                            {badge.title}
                          </span>
                          <span className="text-[10px] font-bold uppercase text-[#FACC15] shrink-0">
                            {badge.tier}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#CBD5E1] truncate">
                          {badge.description}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {syncStatus === 'saving' && (
                <div className="text-sm text-[#38BDF8]">
                  Saving your Kuhh Points to the leaderboard...
                </div>
              )}

              {syncStatus === 'saved' && player && (
                <div className="flex items-start gap-2.5 text-sm text-[#34D399] bg-[#34D399]/10 border border-[#34D399]/30 rounded-xl p-3.5">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[#F8FAFC]">
                      Saved to Leaderboard{isNewBest ? ' · New Personal Best!' : ''}
                    </div>
                    <div className="text-xs text-[#CBD5E1] tabular-nums">
                      {player.displayName} now has{' '}
                      <span className="font-mono text-[#FACC15] font-bold">
                        {player.totalKuhhPoints.toLocaleString()} Kuhh Points
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {syncStatus === 'needs_name' && (
                <form onSubmit={handleInlineNameSubmit} className="space-y-3 bg-[#0B1220] border border-[#F8FAFC]/14 rounded-xl p-4">
                  <div className="text-xs font-semibold text-[#F8FAFC]">
                    Pick a player name to save your +{lastResult.kuhhPoints.toLocaleString()} Kuhh Points:
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inlineName}
                      onChange={(e) => {
                        setInlineName(e.target.value);
                        setInlineError(null);
                      }}
                      maxLength={DISPLAY_NAME_MAX_LENGTH}
                      placeholder="Your player name"
                      className="flex-1 px-3 py-2 rounded-lg bg-[#121D33] border border-[#F8FAFC]/16 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
                    />
                    <button
                      type="submit"
                      disabled={!inlinePreview?.valid}
                      className="arcade-btn-primary px-4 py-2 rounded-lg bg-[#38BDF8] text-[#08101E] text-xs font-extrabold hover:bg-[#7DD3FC] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      Save Score
                    </button>
                  </div>
                  {inlinePreview?.wasCensored && inlinePreview.valid && (
                    <div className="text-xs text-[#FACC15]">
                      Filtered name: <span className="font-mono text-[#F8FAFC]">{inlinePreview.sanitized}</span>
                    </div>
                  )}
                  {(inlineError || (inlinePreview && !inlinePreview.valid)) && (
                    <div className="text-xs text-[#F87171]">
                      {inlineError || inlinePreview?.blockedReason}
                      {inlinePreview?.wasCensored && inlinePreview.sanitized && (
                        <span className="ml-1 font-mono text-[#FCA5A5]">({inlinePreview.sanitized})</span>
                      )}
                    </div>
                  )}
                </form>
              )}

              {syncStatus === 'error' && (
                <div className="flex items-start justify-between gap-3 text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/30 rounded-xl p-3.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{syncError || 'Could not reach the leaderboard database.'}</span>
                  </div>
                  {player && (
                    <button
                      type="button"
                      onClick={() => void performScoreSync(player, lastResult)}
                      className="px-3 py-1 rounded-lg bg-[#F87171] text-[#08101E] font-bold whitespace-nowrap cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={startNewRun}
                style={{ backgroundColor: game.accentHex }}
                className="arcade-btn-primary flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-[#08101E] font-extrabold text-sm cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="arcade-btn-secondary inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1B2B47] border border-[#F8FAFC]/14 text-[#F8FAFC] font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-[#FACC15]" />
                <span>Leaderboard</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="arcade-btn-secondary px-4 py-3 rounded-xl bg-[#0B1220]/80 border border-[#F8FAFC]/12 text-sm text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer whitespace-nowrap"
              >
                Basecamp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
