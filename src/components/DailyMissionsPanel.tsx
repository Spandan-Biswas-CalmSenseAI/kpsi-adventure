import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CalendarCheck2, CheckCircle2, Clock, Flame, Gift, Play } from 'lucide-react';
import type { GameId } from '../games/markingSchemes';
import {
  claimDailyMissionReward,
  fetchClaimedMissionIds,
  type PlayerProfile,
  type ScoreEntry,
} from '../lib/leaderboardService';
import {
  evaluateDailyMissions,
  getDailyMissionsForDate,
  getDailyStreakInfo,
  getTimeUntilReset,
  getTodayDateKey,
  markMissionClaimedLocal,
  type EvaluatedDailyMission,
} from '../lib/dailyMissions';
import { soundEngine } from '../lib/audio';
import { AchievementIcon } from './AchievementIcon';

interface DailyMissionsPanelProps {
  player: PlayerProfile | null;
  scores: ScoreEntry[];
  onFocusGame?: (gameId: GameId | null) => void;
  onLaunchGame: (gameId: GameId) => void;
  onOpenCallsign: () => void;
  onPlayerUpdated: (profile: PlayerProfile) => void;
}

export function DailyMissionsPanel({
  player,
  scores,
  onFocusGame,
  onLaunchGame,
  onOpenCallsign,
  onPlayerUpdated,
}: DailyMissionsPanelProps) {
  const [dateKey, setDateKey] = useState(() => getTodayDateKey());
  const [resetLabel, setResetLabel] = useState(() => getTimeUntilReset());
  const [cloudClaimedIds, setCloudClaimedIds] = useState<string[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimBanner, setClaimBanner] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => {
      const nextKey = getTodayDateKey();
      setDateKey((prev) => (prev === nextKey ? prev : nextKey));
      setResetLabel(getTimeUntilReset());
    };
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!player?.playerId) {
      setCloudClaimedIds([]);
      return;
    }
    let active = true;
    const missionIds = getDailyMissionsForDate(dateKey).map((m) => m.id);
    fetchClaimedMissionIds(player.playerId, dateKey, missionIds)
      .then((ids) => {
        if (!active) return;
        setCloudClaimedIds(ids);
        ids.forEach((id) => markMissionClaimedLocal(player.playerId, id, dateKey));
      })
      .catch(() => {
        // Fallback to local claimed cache if offline
      });
    return () => {
      active = false;
    };
  }, [player?.playerId, dateKey]);

  const missions = useMemo(
    () => evaluateDailyMissions(player, scores, cloudClaimedIds, dateKey),
    [player, scores, cloudClaimedIds, dateKey],
  );

  const completedCount = missions.filter((m) => m.completed).length;
  const claimedCount = missions.filter((m) => m.claimed).length;
  const totalBonusPool = missions.reduce((sum, m) => sum + m.bonusKuhh, 0);
  const streakInfo = useMemo(
    () => getDailyStreakInfo(player?.playerId ?? null),
    [player?.playerId, scores.length],
  );

  const handleClaim = async (mission: EvaluatedDailyMission) => {
    if (!player) {
      onOpenCallsign();
      return;
    }
    if (!mission.completed || mission.claimed || claimingId) return;

    setClaimingId(mission.id);
    setClaimError(null);
    setClaimBanner(null);

    try {
      const { updatedProfile, alreadyClaimed } = await claimDailyMissionReward({
        player,
        missionId: mission.id,
        dateKey,
        bonusKuhh: mission.bonusKuhh,
      });
      markMissionClaimedLocal(player.playerId, mission.id, dateKey);
      setCloudClaimedIds((prev) => (prev.includes(mission.id) ? prev : [...prev, mission.id]));
      onPlayerUpdated(updatedProfile);
      soundEngine.playCheckpoint();
      setClaimBanner(
        alreadyClaimed
          ? `${mission.title} was already claimed today.`
          : `Claimed +${mission.bonusKuhh.toLocaleString()} Bonus Kuhh!`,
      );
    } catch (err) {
      setClaimError(
        err instanceof Error ? err.message : 'Could not claim mission reward right now.',
      );
    } finally {
      setClaimingId(null);
    }
  };

  const handlePlayMission = (mission: EvaluatedDailyMission) => {
    if (mission.relatedGame) {
      onLaunchGame(mission.relatedGame);
      return;
    }
    const todayPlayed = new Set<GameId>();
    if (player) {
      for (const s of scores) {
        if (s.playerId === player.playerId && s.createdAt && getTodayDateKey(s.createdAt.toDate()) === dateKey) {
          todayPlayed.add(s.gameId);
        }
      }
    }
    const order: GameId[] = [
      'vivek-exercise',
      'tanishq-andhbhakt',
      'spandan-coder',
      'modi-chaiwala',
      'atharva-mendhak',
      'rudra-maid',
      'sachins-drive',
      'kelu-adventure',
      'hanish-trees',
    ];
    const nextGame = order.find((g) => !todayPlayed.has(g)) ?? 'vivek-exercise';
    onLaunchGame(nextGame);
  };

  return (
    <section
      id="missions"
      aria-label="Daily Missions"
      className="scroll-mt-24 h-full bg-[#101A2F]/96 border border-[#34D399]/22 rounded-3xl p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/16 border border-[#38BDF8]/35 flex items-center justify-center text-[#38BDF8] shrink-0">
            <CalendarCheck2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-[#FFFFFF] tracking-tight">
                Daily Missions
              </h2>
              {streakInfo.currentStreak > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FB923C]/18 border border-[#FB923C]/45 text-[10px] font-extrabold text-[#FDBA74]">
                  <Flame className="w-3 h-3 text-[#FB923C]" />
                  {streakInfo.currentStreak}d Streak
                </span>
              )}
            </div>
            <p className="text-xs text-[#94A3B8] tabular-nums">
              {claimedCount}/{missions.length} claimed · +{totalBonusPool.toLocaleString()} bonus Kuhh
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#94A3B8] tabular-nums shrink-0 pt-1">
          <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span>{resetLabel}</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 rounded-full bg-[#080E1C] overflow-hidden border border-[#F8FAFC]/8">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.round((completedCount / Math.max(1, missions.length)) * 100)}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#FACC15] to-[#34D399]"
        />
      </div>

      {claimBanner && (
        <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399] bg-[#34D399]/10 border border-[#34D399]/30 rounded-xl px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{claimBanner}</span>
        </div>
      )}

      {claimError && (
        <div className="text-xs text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-xl px-3.5 py-2.5">
          {claimError}
        </div>
      )}

      {/* Clean vertical mission list inside the 4-col card */}
      <div className="space-y-3">
        {missions.map((mission) => {
          const isClaiming = claimingId === mission.id;
          const canClaim = mission.completed && !mission.claimed;

          return (
            <div
              key={mission.id}
              onMouseEnter={() => {
                if (mission.relatedGame) onFocusGame?.(mission.relatedGame);
              }}
              onMouseLeave={() => {
                if (mission.relatedGame) onFocusGame?.(null);
              }}
              style={{
                borderColor: mission.claimed
                  ? 'rgba(52, 211, 153, 0.35)'
                  : canClaim
                    ? 'rgba(250, 204, 21, 0.6)'
                    : 'rgba(248, 250, 252, 0.1)',
              }}
              className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                mission.claimed
                  ? 'bg-[#0D1E22]/85'
                  : canClaim
                    ? 'bg-[#172540]/95'
                    : 'bg-[#080E1C]/82 hover:bg-[#0D172B]/90'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: `${mission.accentHex}1A`,
                    borderColor: `${mission.accentHex}45`,
                    color: mission.accentHex,
                  }}
                >
                  <AchievementIcon icon={mission.icon} className="w-4 h-4" />
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#F8FAFC] leading-snug">
                      {mission.title}
                    </h3>
                    <span className="font-mono text-[11px] font-bold text-[#FACC15] tabular-nums shrink-0">
                      +{mission.bonusKuhh}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-snug">
                    {mission.description}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="h-1.5 rounded-full bg-[#060A14] overflow-hidden">
                  <div
                    style={{
                      width: `${mission.progressPct}%`,
                      backgroundColor: mission.claimed
                        ? '#34D399'
                        : canClaim
                          ? '#FACC15'
                          : mission.accentHex,
                    }}
                    className="h-full rounded-full transition-all duration-300"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] font-semibold tabular-nums ${
                      mission.claimed
                        ? 'text-[#34D399]'
                        : canClaim
                          ? 'text-[#FDE047]'
                          : 'text-[#94A3B8]'
                    }`}
                  >
                    {mission.claimed
                      ? 'Reward Claimed'
                      : canClaim
                        ? 'Completed!'
                        : mission.progressLabel}
                  </span>

                  {mission.claimed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34D399]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Done</span>
                    </span>
                  ) : canClaim ? (
                    <button
                      type="button"
                      disabled={isClaiming}
                      onClick={() => void handleClaim(mission)}
                      className="arcade-btn-primary inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#08101E] text-[11px] font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Gift className="w-3 h-3" />
                      <span>
                        {isClaiming
                          ? 'Claiming...'
                          : player
                            ? `Claim +${mission.bonusKuhh}`
                            : 'Set Name'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePlayMission(mission)}
                      className="arcade-link inline-flex items-center gap-1 text-[11px] font-bold text-[#38BDF8] cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>Play</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
