import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Award, Lock, Play, Trash2, TrendingUp, User, Settings2 } from 'lucide-react';
import { GAME_REGISTRY } from '../games/registry';
import type { GameId } from '../games/markingSchemes';
import type { PlayerProfile, ScoreEntry } from '../lib/leaderboardService';
import {
  ACHIEVEMENT_TABS,
  TIER_META,
  evaluatePlayerAchievements,
  getAchievementsForTab,
  type AchievementId,
  type AchievementTab,
} from '../lib/achievements';
import { EmblemIcon } from './EmblemIcon';
import { AchievementIcon } from './AchievementIcon';
import { StyledPlayerName } from './StyledPlayerName';
import {
  getAvailableKpc,
  getAvailableKuhh,
  getEquippedFrameToken,
  getEquippedProfileBgToken,
  type PlayerShopState,
} from '../lib/shopCatalog';

interface SelfAnalysisPanelProps {
  player: PlayerProfile | null;
  players: PlayerProfile[];
  scores: ScoreEntry[];
  shopState?: PlayerShopState | null;
  focusedGame?: GameId | null;
  onFocusGame?: (gameId: GameId | null) => void;
  onOpenCallsign: () => void;
  onOpenDeleteAccount: () => void;
  onLaunchGame: (gameId: GameId) => void;
}

function useAnimatedCounter(target: number, durationMs = 460): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === target) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      setDisplay(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = target;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}

export function SelfAnalysisPanel({
  player,
  players,
  scores,
  shopState = null,
  focusedGame = null,
  onFocusGame,
  onOpenCallsign,
  onOpenDeleteAccount,
  onLaunchGame,
}: SelfAnalysisPanelProps) {
  const [achievementTab, setAchievementTab] = useState<AchievementTab>('all');
  const [selectedAchievementId, setSelectedAchievementId] = useState<AchievementId | null>(null);

  const achievements = useMemo(
    () => evaluatePlayerAchievements(player, players, scores),
    [player, players, scores],
  );
  const tabAchievements = useMemo(
    () => getAchievementsForTab(achievements, achievementTab),
    [achievements, achievementTab],
  );
  const tabUnlockedCount = useMemo(
    () => tabAchievements.filter((a) => a.unlocked).length,
    [tabAchievements],
  );

  const activeTabMeta =
    ACHIEVEMENT_TABS.find((t) => t.id === achievementTab) ?? ACHIEVEMENT_TABS[0];

  const activeBadge = useMemo(() => {
    if (selectedAchievementId) {
      const found = tabAchievements.find((a) => a.id === selectedAchievementId);
      if (found) return found;
    }
    return tabAchievements.find((a) => a.unlocked) ?? tabAchievements[0] ?? null;
  }, [tabAchievements, selectedAchievementId]);

  const analysis = useMemo(() => {
    const rankIndex = player
      ? players.findIndex((p) => p.playerId === player.playerId)
      : -1;
    const rank = rankIndex >= 0 ? rankIndex + 1 : null;
    const avgPerRun =
      player && player.gamesPlayed > 0
        ? Math.round(player.totalKuhhPoints / player.gamesPlayed)
        : 0;

    const gameBreakdowns = GAME_REGISTRY.map((game) => {
      const myBest = player ? player[game.bestFieldKey] : 0;
      let topLeader: PlayerProfile | null = null;
      for (const p of players) {
        if (p[game.bestFieldKey] > 0 && (!topLeader || p[game.bestFieldKey] > topLeader[game.bestFieldKey])) {
          topLeader = p;
        }
      }
      const leaderBest = topLeader ? topLeader[game.bestFieldKey] : 0;
      const pctOfLeader =
        leaderBest > 0 ? Math.min(100, Math.round((myBest / leaderBest) * 100)) : myBest > 0 ? 100 : 0;
      const isLeader = Boolean(player && topLeader && topLeader.playerId === player.playerId && myBest > 0);

      return {
        game,
        myBest,
        leaderBest,
        pctOfLeader,
        isLeader,
      };
    });

    const personalRuns = player
      ? scores.filter((s) => s.playerId === player.playerId).slice(0, 3)
      : [];

    return {
      rank,
      avgPerRun,
      gameBreakdowns,
      personalRuns,
    };
  }, [player, players, scores]);

  const animatedTotal = useAnimatedCounter(player?.totalKuhhPoints ?? 0);
  const animatedRuns = useAnimatedCounter(player?.gamesPlayed ?? 0);
  const animatedAvg = useAnimatedCounter(analysis.avgPerRun);

  const getGameTitle = (id: GameId) =>
    GAME_REGISTRY.find((g) => g.id === id)?.title ?? id;

  return (
    <aside
      id="self-analysis"
      aria-label="Your Profile & Stats"
      className={`scroll-mt-24 h-full border border-[#A855F7]/24 rounded-3xl flex flex-col overflow-hidden ${
        shopState ? getEquippedProfileBgToken(shopState) : 'bg-[#101A2F]/96'
      }`}
    >
      {/* Header */}
      <div className="p-5 border-b border-[#F8FAFC]/10 flex items-center justify-between gap-2 shrink-0 bg-[#0B1426]/45">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#A855F7]/18 border border-[#A855F7]/38 flex items-center justify-center text-[#C084FC] shrink-0">
            <User className="w-4 h-4" />
          </div>
          <h2 className="font-display text-lg font-extrabold text-[#FFFFFF] tracking-tight truncate">
            Your Profile
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenCallsign}
          className="arcade-link inline-flex items-center gap-1 text-xs font-bold text-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>{player ? 'Edit Account' : 'Set Name'}</span>
        </button>
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {/* Identity Strip with Equipped Profile BG, Frame, Color & Anim */}
        <div
          className={`flex items-center gap-3 border border-[#F8FAFC]/14 rounded-xl p-3.5 ${
            shopState ? getEquippedProfileBgToken(shopState) : 'bg-[#080E1C]/88'
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl bg-[#13223D] border border-[#38BDF8]/40 flex items-center justify-center text-[#38BDF8] shrink-0 ${
              shopState ? getEquippedFrameToken(shopState) : ''
            }`}
          >
            <EmblemIcon
              emblem={shopState?.equipped.avatarIcon || player?.emblem || 'compass'}
              className="w-5 h-5"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-[#94A3B8]">Saved Player</div>
            <div className="font-bold text-sm text-[#FFFFFF] truncate">
              {player ? (
                <StyledPlayerName name={player.displayName} shopState={shopState} />
              ) : (
                'Not Set Yet'
              )}
            </div>
            {player && shopState && (
              <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-mono">
                <span className="text-[#FDE047]">
                  Wallet: {getAvailableKuhh(player, shopState).toLocaleString()} Kuhh
                </span>
                <span className="text-[#E879F9]">
                  · {player.kpcPoints.toLocaleString()} KPC ({getAvailableKpc(player, shopState).toLocaleString()} avail)
                </span>
              </div>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] text-[#94A3B8]">Rank</div>
            <div className="font-mono text-sm font-bold text-[#FACC15] tabular-nums">
              {analysis.rank ? `#${analysis.rank}` : '—'}
            </div>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-[#080E1C]/88 border border-[#F8FAFC]/8 rounded-xl p-2.5">
            <div className="text-[10px] text-[#94A3B8]">Kuhh Balance</div>
            <div className="font-mono text-base font-bold text-[#FACC15] tabular-nums mt-0.5 truncate">
              {animatedTotal.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#1B0F33]/88 border border-[#E879F9]/30 rounded-xl p-2.5">
            <div className="text-[10px] text-[#F0ABFC]">KPC Coins</div>
            <div className="font-mono text-base font-extrabold text-[#E879F9] tabular-nums mt-0.5 truncate">
              {(player?.kpcPoints ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="bg-[#080E1C]/88 border border-[#F8FAFC]/8 rounded-xl p-2.5">
            <div className="text-[10px] text-[#94A3B8]">Runs</div>
            <div className="font-mono text-base font-bold text-[#FFFFFF] tabular-nums mt-0.5">
              {animatedRuns.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#080E1C]/88 border border-[#F8FAFC]/8 rounded-xl p-2.5">
            <div className="text-[10px] text-[#94A3B8]">Avg / Run</div>
            <div className="font-mono text-base font-bold text-[#34D399] tabular-nums mt-0.5">
              {animatedAvg.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Per-Game Best Scores */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
            <TrendingUp className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Your Best vs #1</span>
          </div>

          <div className="space-y-2">
            {analysis.gameBreakdowns.map((item) => {
              const isHighlighted = focusedGame === item.game.id;
              const targetPct = item.myBest > 0 ? Math.max(8, item.pctOfLeader) : 0;

              return (
                <div
                  key={item.game.id}
                  onMouseEnter={() => onFocusGame?.(item.game.id)}
                  onMouseLeave={() => onFocusGame?.(null)}
                  className={`rounded-xl p-2 -mx-2 space-y-1 transition-colors ${
                    isHighlighted ? 'bg-[#1A2845]/75' : 'hover:bg-[#1A2845]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F8FAFC] truncate">{item.game.title}</span>
                    <span className="font-mono text-[11px] tabular-nums shrink-0">
                      <span className="font-bold text-[#FACC15]">{item.myBest.toLocaleString()}</span>
                      <span className="text-[#94A3B8]">
                        {' '}/ {item.leaderBest > 0 ? item.leaderBest.toLocaleString() : '—'}
                      </span>
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[#080E1C] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${targetPct}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                      style={{
                        backgroundColor: item.isLeader ? '#34D399' : item.game.accentHex,
                      }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Inline Badges (everything right on one page) */}
        <div className="space-y-2.5 pt-2 border-t border-[#F8FAFC]/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
              <Award className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Badges</span>
            </div>
            <span className="font-mono text-[11px] font-bold text-[#38BDF8] tabular-nums">
              {tabUnlockedCount} / {tabAchievements.length}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#080E1C]/90 border border-[#F8FAFC]/10 rounded-xl overflow-x-auto">
            {ACHIEVEMENT_TABS.map((tab) => {
              const active = achievementTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAchievementTab(tab.id);
                    setSelectedAchievementId(null);
                  }}
                  className={`arcade-tab relative px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    active ? 'text-[#08101E]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="achievements-tab-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      style={{ backgroundColor: tab.accentHex }}
                      className="absolute inset-0 rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-1.5 max-h-[168px] overflow-y-auto pr-0.5">
            {tabAchievements.map((badge) => {
              const isSelected = activeBadge?.id === badge.id;
              const tierInfo = TIER_META[badge.tier];
              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setSelectedAchievementId(badge.id)}
                  title={`${badge.title} — ${badge.description}`}
                  style={{
                    borderColor: badge.unlocked
                      ? isSelected
                        ? badge.accentHex
                        : tierInfo.ringHex
                      : isSelected
                        ? 'rgba(248, 250, 252, 0.35)'
                        : 'rgba(248, 250, 252, 0.08)',
                  }}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-center cursor-pointer transition-colors ${
                    badge.unlocked
                      ? 'bg-[#0C172B] text-[#F8FAFC]'
                      : 'bg-[#080E1C]/70 text-[#64748B]'
                  }`}
                >
                  <div
                    className="w-6 h-6 rounded-lg flex items-center justify-center"
                    style={{
                      backgroundColor: badge.unlocked
                        ? `${badge.accentHex}22`
                        : 'rgba(148, 163, 184, 0.08)',
                      color: badge.unlocked ? badge.accentHex : '#64748B',
                    }}
                  >
                    {badge.unlocked ? (
                      <AchievementIcon icon={badge.icon} className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                  </div>
                  <span className="text-[9.5px] font-semibold leading-tight line-clamp-1 w-full px-0.5">
                    {badge.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {activeBadge && (
            <div className="bg-[#080E1C]/88 border border-[#F8FAFC]/10 rounded-xl p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F8FAFC] truncate">
                  {activeBadge.title}
                </span>
                <span
                  className={`font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                    activeBadge.unlocked ? 'text-[#34D399]' : 'text-[#38BDF8]'
                  }`}
                >
                  {activeBadge.unlocked ? 'UNLOCKED' : activeBadge.progressLabel}
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-snug">
                {activeBadge.description}
              </p>
              {!activeBadge.unlocked && activeBadge.relatedGame && (
                <button
                  type="button"
                  onClick={() => onLaunchGame(activeBadge.relatedGame!)}
                  className="arcade-link inline-flex items-center gap-1 text-[11px] font-bold text-[#38BDF8] pt-0.5 cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  <span>Play {activeTabMeta.label === 'All' ? 'Now' : activeTabMeta.label}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Recent Runs */}
        {analysis.personalRuns.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#F8FAFC]/10">
            <div className="text-xs font-bold text-[#F8FAFC]">Your Recent Runs</div>
            <div className="space-y-1.5">
              {analysis.personalRuns.map((run) => (
                <div
                  key={run.scoreId}
                  className="bg-[#080E1C]/85 border border-[#F8FAFC]/8 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                      {getGameTitle(run.gameId)}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] truncate">{run.summaryMetric}</div>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#FACC15] tabular-nums shrink-0">
                    +{run.kuhhPoints.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Direct Account Controls (including visible Delete Account button) */}
        <div className="pt-3 border-t border-[#F8FAFC]/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenCallsign}
            className="arcade-btn-secondary flex-1 py-2 px-3 rounded-xl bg-[#16233E] border border-[#F8FAFC]/14 text-xs font-bold text-[#F8FAFC] cursor-pointer"
          >
            {player ? 'Change Name' : 'Create Account'}
          </button>
          {player && (
            <button
              type="button"
              onClick={onOpenDeleteAccount}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#EF4444]/14 border border-[#EF4444]/35 text-xs font-bold text-[#FCA5A5] hover:bg-[#EF4444] hover:text-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Account</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
