import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Crown, Search, Trophy } from 'lucide-react';
import { GAME_REGISTRY } from '../games/registry';
import type { GameId } from '../games/markingSchemes';
import type { PlayerProfile, ScoreEntry } from '../lib/leaderboardService';
import { EmblemIcon } from './EmblemIcon';
import { StyledPlayerName } from './StyledPlayerName';
import {
  getFrameTokenById,
  resolvePublicCosmetics,
  type PlayerShopState,
} from '../lib/shopCatalog';

type LeaderboardFilter = 'overall' | GameId;
type PanelMode = 'rankings' | 'runs';

interface BasecampLeaderboardPanelProps {
  player: PlayerProfile | null;
  players: PlayerProfile[];
  scores: ScoreEntry[];
  loading: boolean;
  error: string | null;
  focusedGame?: GameId | null;
  shopState?: PlayerShopState | null;
}

const FILTER_TABS: { id: LeaderboardFilter; label: string }[] = [
  { id: 'overall', label: 'All' },
  { id: 'kelu-adventure', label: 'Kelu' },
  { id: 'sachins-drive', label: 'Sachin' },
  { id: 'hanish-trees', label: 'Hanish' },
  { id: 'atharva-mendhak', label: 'Atharva' },
  { id: 'rudra-maid', label: 'Rudra' },
  { id: 'modi-chaiwala', label: 'Modi' },
  { id: 'vivek-exercise', label: 'Vivek' },
  { id: 'tanishq-andhbhakt', label: 'Tanishq' },
  { id: 'spandan-coder', label: 'Spandan' },
];

export function BasecampLeaderboardPanel({
  player,
  players,
  scores,
  loading,
  error,
  focusedGame = null,
  shopState = null,
}: BasecampLeaderboardPanelProps) {
  const [activeFilter, setActiveFilter] = useState<LeaderboardFilter>('overall');
  const [panelMode, setPanelMode] = useState<PanelMode>('rankings');
  const [searchTerm, setSearchTerm] = useState('');

  const playersById = useMemo(
    () => new Map(players.map((p) => [p.playerId, p])),
    [players],
  );

  const rankedPlayers = useMemo(() => {
    const queryLower = searchTerm.trim().toLowerCase();

    if (activeFilter === 'overall') {
      return players
        .filter((p) => !queryLower || p.displayName.toLowerCase().includes(queryLower))
        .map((p) => {
          const isSelf = player?.playerId === p.playerId;
          const currentKuhh =
            isSelf && shopState
              ? Math.max(0, p.totalKuhhPoints - shopState.spentKuhh)
              : p.totalKuhhPoints;
          return {
            player: p,
            scoreValue: currentKuhh,
            sublabel: `${p.gamesPlayed} ${p.gamesPlayed === 1 ? 'run' : 'runs'}`,
          };
        });
    }

    const fieldKey =
      GAME_REGISTRY.find((g) => g.id === activeFilter)?.bestFieldKey ?? 'bestKelu';

    return [...players]
      .filter((p) => p[fieldKey] > 0)
      .sort((a, b) => b[fieldKey] - a[fieldKey])
      .filter((p) => !queryLower || p.displayName.toLowerCase().includes(queryLower))
      .map((p) => ({
        player: p,
        scoreValue: p[fieldKey],
        sublabel: `Total ${p.totalKuhhPoints.toLocaleString()} Kuhh`,
      }));
  }, [players, activeFilter, searchTerm]);

  const filteredRuns = useMemo(() => {
    const queryLower = searchTerm.trim().toLowerCase();
    return scores
      .filter((s) => (activeFilter === 'overall' ? true : s.gameId === activeFilter))
      .filter((s) => !queryLower || s.displayName.toLowerCase().includes(queryLower))
      .slice(0, 15);
  }, [scores, activeFilter, searchTerm]);

  const getGameTitle = (id: GameId) =>
    GAME_REGISTRY.find((g) => g.id === id)?.title ?? id;

  return (
    <aside
      id="leaderboard"
      aria-label="Global Leaderboard"
      className="scroll-mt-24 h-full bg-[#101A2F]/96 border border-[#FACC15]/22 rounded-3xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="p-5 border-b border-[#F8FAFC]/10 space-y-3.5 shrink-0 bg-[#0B1426]/45">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#FACC15]/16 border border-[#FACC15]/35 flex items-center justify-center text-[#FACC15] shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg font-extrabold text-[#FFFFFF] tracking-tight truncate">
              Leaderboard
            </h2>
          </div>

          <div className="inline-flex items-center bg-[#080E1C]/90 border border-[#F8FAFC]/10 rounded-xl p-0.5 text-[11px] font-bold shrink-0">
            {(['rankings', 'runs'] as PanelMode[]).map((mode) => {
              const active = panelMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPanelMode(mode)}
                  className={`arcade-tab relative px-2.5 py-1 rounded-lg cursor-pointer ${
                    active ? 'text-[#08101E]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="leaderboard-mode-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-[#38BDF8]"
                    />
                  )}
                  <span className="relative z-10">{mode === 'rankings' ? 'Players' : 'Top Runs'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-1 p-1 bg-[#080E1C]/90 border border-[#F8FAFC]/10 rounded-xl overflow-x-auto">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            const highlightedByHover = !active && focusedGame === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`arcade-tab relative px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#08101E]'
                    : highlightedByHover
                      ? 'text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="leaderboard-filter-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#38BDF8]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search player..."
            aria-label="Search leaderboard player"
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#080E1C]/90 border border-[#F8FAFC]/12 text-xs text-[#F8FAFC] placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#38BDF8] transition-colors"
          />
        </div>
      </div>

      {/* Body */}
      <div className="divide-y divide-[#F8FAFC]/8 max-h-[540px] overflow-y-auto">
        {error && (
          <div className="p-4 flex items-start gap-2.5 text-xs text-[#FCA5A5] bg-[#EF4444]/10">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]" />
            <span>{error}</span>
          </div>
        )}

        {panelMode === 'rankings' && player && rankedPlayers.length > 0 && (() => {
          const selfIdx = rankedPlayers.findIndex((r) => r.player.playerId === player.playerId);
          if (selfIdx <= 0) return null;
          const above = rankedPlayers[selfIdx - 1];
          const selfRow = rankedPlayers[selfIdx];
          const gap = Math.max(1, above.scoreValue - selfRow.scoreValue + 1);
          return (
            <div className="mx-4 mt-3 mb-1 px-3 py-2 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#CBD5E1] truncate">
                Your Rank: <strong className="text-[#FFFFFF]">#{selfIdx + 1}</strong> · Pass{' '}
                <strong className="text-[#7DD3FC]">{above.player.displayName}</strong>
              </span>
              <span className="font-mono font-bold text-[#FACC15] shrink-0">
                +{gap.toLocaleString()} Kuhh
              </span>
            </div>
          );
        })()}

        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-12 rounded-xl bg-[#1A2845]/60 animate-pulse" />
            ))}
          </div>
        ) : panelMode === 'rankings' ? (
          rankedPlayers.length === 0 ? (
            <div className="p-6 text-center space-y-1.5">
              <div className="text-sm font-bold text-[#F8FAFC]">
                {searchTerm ? 'No matching players' : 'No scores yet'}
              </div>
              <p className="text-xs text-[#94A3B8]">
                {searchTerm
                  ? 'Try another search term.'
                  : 'Play any game above to claim the #1 spot!'}
              </p>
            </div>
          ) : (
            rankedPlayers.map((row, idx) => {
              const isSelf = player?.playerId === row.player.playerId;
              const isFirst = idx === 0;
              const cosmetics = resolvePublicCosmetics(row.player, isSelf ? shopState : null);
              const rankColor = isFirst
                ? 'text-[#FACC15]'
                : idx === 1
                  ? 'text-[#E2E8F0]'
                  : idx === 2
                    ? 'text-[#FB923C]'
                    : 'text-[#94A3B8]';

              return (
                <div
                  key={`${activeFilter}-${row.player.playerId}`}
                  className={`px-4 py-3 flex items-center justify-between gap-2.5 transition-colors ${
                    isFirst
                      ? 'bg-gradient-to-r from-[#FACC15]/14 via-[#FACC15]/5 to-transparent'
                      : isSelf
                        ? 'bg-[#38BDF8]/12'
                        : 'hover:bg-[#1A2845]/45'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`font-mono text-xs font-bold w-6 shrink-0 tabular-nums flex items-center ${rankColor}`}>
                      {isFirst ? <Crown className="w-3.5 h-3.5 text-[#FACC15]" /> : `#${idx + 1}`}
                    </span>
                    <div
                      className={`w-7 h-7 rounded-lg bg-[#080E1C] border flex items-center justify-center shrink-0 ${
                        isFirst
                          ? 'border-[#FACC15]/55 text-[#FACC15]'
                          : 'border-[#F8FAFC]/12 text-[#38BDF8]'
                      } ${getFrameTokenById(cosmetics.profileFrame)}`}
                    >
                      <EmblemIcon emblem={cosmetics.avatarIcon} className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#F8FAFC] truncate flex items-center gap-1">
                        <StyledPlayerName
                          name={row.player.displayName}
                          nameColor={cosmetics.nameColor}
                          nameAnim={cosmetics.nameAnim}
                          className="truncate"
                        />
                        {isSelf && <span className="text-[11px] text-[#38BDF8] shrink-0">(You)</span>}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] truncate tabular-nums">
                        {row.sublabel}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-[#F8FAFC] tabular-nums flex items-center justify-end gap-1.5">
                      <span>{row.scoreValue.toLocaleString()}</span>
                      {row.player.kpcPoints > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#E879F9]/20 border border-[#E879F9]/45 text-[10px] font-extrabold text-[#F0ABFC]">
                          {row.player.kpcPoints} KPC
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#94A3B8]">Kuhh</div>
                  </div>
                </div>
              );
            })
          )
        ) : filteredRuns.length === 0 ? (
          <div className="p-6 text-center space-y-1.5">
            <div className="text-sm font-bold text-[#F8FAFC]">No runs yet</div>
            <p className="text-xs text-[#94A3B8]">
              Finish any game to see top runs here.
            </p>
          </div>
        ) : (
          filteredRuns.map((run) => {
            const runnerProfile = playersById.get(run.playerId);
            const isSelf = player?.playerId === run.playerId;
            const cosmetics = resolvePublicCosmetics(
              runnerProfile ?? { emblem: run.emblem },
              isSelf ? shopState : null,
            );
            return (
              <div
                key={`${activeFilter}-${run.scoreId}`}
                className="px-4 py-3 flex items-center justify-between gap-2.5 hover:bg-[#1A2845]/45 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg bg-[#080E1C] border border-[#F8FAFC]/12 flex items-center justify-center shrink-0 text-[#38BDF8] ${getFrameTokenById(cosmetics.profileFrame)}`}
                  >
                    <EmblemIcon emblem={cosmetics.avatarIcon} className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#94A3B8] truncate">
                      {getGameTitle(run.gameId)}
                    </div>
                    <div className="text-xs font-bold text-[#F8FAFC] truncate">
                      <StyledPlayerName
                        name={run.displayName}
                        nameColor={cosmetics.nameColor}
                        nameAnim={cosmetics.nameAnim}
                      />
                      {runnerProfile && runnerProfile.kpcPoints > 0 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#E879F9]/20 border border-[#E879F9]/45 text-[9px] font-extrabold text-[#F0ABFC]">
                          {runnerProfile.kpcPoints} KPC
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#CBD5E1] truncate">{run.summaryMetric}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                <div className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                  +{run.kuhhPoints.toLocaleString()}
                </div>
                <div className="text-[10px] text-[#94A3B8]">Kuhh</div>
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* Footer count */}
      <div className="px-4 py-2.5 border-t border-[#F8FAFC]/10 bg-[#080E1C]/75 flex items-center justify-between text-[11px] text-[#94A3B8] shrink-0">
        <span>Live Standings</span>
        <span className="font-mono tabular-nums">
          {players.length} {players.length === 1 ? 'player' : 'players'}
        </span>
      </div>
    </aside>
  );
}
