import { motion } from 'motion/react';
import { Crown, Play, Shuffle, SlidersHorizontal, Sparkles, Trophy } from 'lucide-react';
import { GAME_REGISTRY, type PlayerBestFieldKey } from '../games/registry';
import type { GameId } from '../games/markingSchemes';
import type { PlayerProfile, ScoreEntry } from '../lib/leaderboardService';
import { QUALITY_TIERS, type QualityTier } from '../lib/quality';
import { GameCardLiveLayer } from '../components/GameCardLiveLayer';
import { SideMenuDrawers, type SideDrawerId } from '../components/SideMenuDrawers';
import { StyledPlayerName } from '../components/StyledPlayerName';
import { MultiplayerPartyBox } from '../components/MultiplayerPartyBox';
import { resolvePublicCosmetics, type PlayerShopState } from '../lib/shopCatalog';
import type { PartyRole, PartyRoom } from '../lib/partyService';

interface BasecampPageProps {
  player: PlayerProfile | null;
  players: PlayerProfile[];
  scores: ScoreEntry[];
  shopState: PlayerShopState;
  activeDrawer: SideDrawerId | null;
  onOpenDrawer: (drawer: SideDrawerId | null) => void;
  loadingLeaderboard: boolean;
  leaderboardError: string | null;
  quality: QualityTier;
  focusedGame: GameId | null;
  onFocusGame: (gameId: GameId | null) => void;
  onQualityChange: (tier: QualityTier) => void;
  onLaunchGame: (gameId: GameId) => void;
  onOpenCallsign: () => void;
  onOpenDeleteAccount: () => void;
  onPlayerUpdated: (profile: PlayerProfile) => void;
  onUpdateShopState: (next: PlayerShopState) => void;
  partyRoom: PartyRoom | null;
  partyRole: PartyRole | null;
  partyNotice: string | null;
  onDismissPartyNotice: () => void;
  onCreateParty: (gameId: GameId) => Promise<void>;
  onJoinParty: (code: string) => Promise<void>;
  onLeaveParty: () => Promise<void>;
  onChangePartyGame: (gameId: GameId) => Promise<void>;
  onStartPartyMatch: () => Promise<void>;
}

const GAME_ACCENTS: Record<
  GameId,
  {
    borderGlow: string;
    cardTint: string;
    accentText: string;
    buttonBg: string;
  }
> = {
  'kelu-adventure': {
    borderGlow: 'rgba(250, 204, 21, 0.6)',
    cardTint: 'from-[#FACC15]/14 via-transparent to-[#34D399]/10',
    accentText: 'text-[#FDE047]',
    buttonBg: 'bg-[#FACC15] hover:bg-[#FDE047] text-[#08101E]',
  },
  'sachins-drive': {
    borderGlow: 'rgba(251, 146, 60, 0.62)',
    cardTint: 'from-[#FB923C]/14 via-transparent to-[#38BDF8]/10',
    accentText: 'text-[#FDBA74]',
    buttonBg: 'bg-[#FB923C] hover:bg-[#FDBA74] text-[#08101E]',
  },
  'hanish-trees': {
    borderGlow: 'rgba(52, 211, 153, 0.62)',
    cardTint: 'from-[#34D399]/14 via-transparent to-[#38BDF8]/10',
    accentText: 'text-[#6EE7B7]',
    buttonBg: 'bg-[#34D399] hover:bg-[#6EE7B7] text-[#08101E]',
  },
  'atharva-mendhak': {
    borderGlow: 'rgba(132, 204, 22, 0.62)',
    cardTint: 'from-[#84CC16]/14 via-transparent to-[#34D399]/10',
    accentText: 'text-[#BEF264]',
    buttonBg: 'bg-[#84CC16] hover:bg-[#A3E635] text-[#08101E]',
  },
  'rudra-maid': {
    borderGlow: 'rgba(244, 114, 182, 0.62)',
    cardTint: 'from-[#F472B6]/14 via-transparent to-[#FACC15]/10',
    accentText: 'text-[#F9A8D4]',
    buttonBg: 'bg-[#F472B6] hover:bg-[#F9A8D4] text-[#08101E]',
  },
  'modi-chaiwala': {
    borderGlow: 'rgba(245, 158, 11, 0.64)',
    cardTint: 'from-[#F59E0B]/14 via-transparent to-[#84CC16]/12',
    accentText: 'text-[#FCD34D]',
    buttonBg: 'bg-[#F59E0B] hover:bg-[#FBBF24] text-[#08101E]',
  },
  'vivek-exercise': {
    borderGlow: 'rgba(34, 211, 238, 0.64)',
    cardTint: 'from-[#22D3EE]/14 via-transparent to-[#10B981]/12',
    accentText: 'text-[#67E8F9]',
    buttonBg: 'bg-[#22D3EE] hover:bg-[#67E8F9] text-[#08101E]',
  },
  'tanishq-andhbhakt': {
    borderGlow: 'rgba(255, 107, 0, 0.66)',
    cardTint: 'from-[#FF6B00]/16 via-transparent to-[#FACC15]/12',
    accentText: 'text-[#FDBA74]',
    buttonBg: 'bg-[#FF6B00] hover:bg-[#FB923C] text-[#08101E]',
  },
  'spandan-coder': {
    borderGlow: 'rgba(168, 85, 247, 0.64)',
    cardTint: 'from-[#A855F7]/14 via-transparent to-[#38BDF8]/12',
    accentText: 'text-[#D8B4FE]',
    buttonBg: 'bg-[#A855F7] hover:bg-[#C084FC] text-[#08101E]',
  },
};

export function BasecampPage({
  player,
  players,
  scores,
  shopState,
  activeDrawer,
  onOpenDrawer,
  loadingLeaderboard,
  leaderboardError,
  quality,
  focusedGame,
  onFocusGame,
  onQualityChange,
  onLaunchGame,
  onOpenCallsign,
  onOpenDeleteAccount,
  onPlayerUpdated,
  onUpdateShopState,
  partyRoom,
  partyRole,
  partyNotice,
  onDismissPartyNotice,
  onCreateParty,
  onJoinParty,
  onLeaveParty,
  onChangePartyGame,
  onStartPartyMatch,
}: BasecampPageProps) {
  const getGameLeader = (bestField: PlayerBestFieldKey) => {
    let bestPlayer: PlayerProfile | null = null;
    for (const p of players) {
      if (p[bestField] > 0 && (!bestPlayer || p[bestField] > bestPlayer[bestField])) {
        bestPlayer = p;
      }
    }
    return bestPlayer;
  };

  const topGlobalChampion = players[0] ?? null;
  const topChampionCosmetics = topGlobalChampion
    ? resolvePublicCosmetics(
        topGlobalChampion,
        player?.playerId === topGlobalChampion.playerId ? shopState : null,
      )
    : null;
  const myCosmetics = resolvePublicCosmetics(player, shopState);

  const isPotato = quality === 'potato';

  const handleLaunchRandom = () => {
    const randomGame = GAME_REGISTRY[Math.floor(Math.random() * GAME_REGISTRY.length)];
    if (randomGame) onLaunchGame(randomGame.id);
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)]">
      {/* Side-Arrow Slide-Out Menus (Left: Profile & Missions | Right: Ranks, Chat & Shop) */}
      <SideMenuDrawers
        activeDrawer={activeDrawer}
        onOpenDrawer={onOpenDrawer}
        player={player}
        players={players}
        scores={scores}
        shopState={shopState}
        loadingLeaderboard={loadingLeaderboard}
        leaderboardError={leaderboardError}
        quality={quality}
        focusedGame={focusedGame}
        onFocusGame={onFocusGame}
        onLaunchGame={onLaunchGame}
        onOpenCallsign={onOpenCallsign}
        onOpenDeleteAccount={onOpenDeleteAccount}
        onPlayerUpdated={onPlayerUpdated}
        onUpdateShopState={onUpdateShopState}
      />

      <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-16 lg:px-20 py-6 pb-24 sm:pb-12 space-y-6">
        {/* Clean Minimal Arcade Header Strip */}
        <motion.section
          initial={isPotato ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={isPotato ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className={`relative overflow-hidden rounded-3xl border border-[#38BDF8]/22 p-5 sm:p-6 ${
            isPotato
              ? 'bg-[#101C36]'
              : 'bg-gradient-to-br from-[#101C36]/96 via-[#0F1930]/95 to-[#171235]/96 shadow-[0_24px_60px_-28px_rgba(56,189,248,0.38)]'
          }`}
        >
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#38BDF8]/12 border border-[#38BDF8]/30 text-[11px] font-bold text-[#7DD3FC]">
                  <span className="kpsi-live-dot w-2 h-2 rounded-full bg-[#34D399]" />
                  <span>{GAME_REGISTRY.length} ARCADES LIVE</span>
                </span>
                {topGlobalChampion && topChampionCosmetics && (
                  <button
                    type="button"
                    onClick={() => onOpenDrawer('leaderboard')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FACC15]/12 border border-[#FACC15]/30 text-[11px] font-bold text-[#FDE047] hover:bg-[#FACC15]/20 cursor-pointer"
                  >
                    <Crown className="w-3 h-3 shrink-0" />
                    <span>#1:</span>
                    <StyledPlayerName
                      name={topGlobalChampion.displayName}
                      nameColor={topChampionCosmetics.nameColor}
                      nameAnim={topChampionCosmetics.nameAnim}
                    />
                  </button>
                )}
                {player && player.kpcPoints > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenDrawer('shop')}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E879F9]/20 border border-[#E879F9]/50 text-[11px] font-extrabold text-[#F0ABFC] hover:bg-[#E879F9]/30 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>{player.kpcPoints.toLocaleString()} KPC</span>
                  </button>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {player ? (
                  <>
                    <span className="kpsi-animated-gradient bg-gradient-to-r from-[#FFFFFF] via-[#7DD3FC] to-[#FACC15] bg-clip-text text-transparent">
                      Welcome back,{' '}
                    </span>
                    <StyledPlayerName
                      name={`${player.displayName}!`}
                      nameColor={myCosmetics.nameColor}
                      nameAnim={myCosmetics.nameAnim}
                    />
                  </>
                ) : (
                  <span className="kpsi-animated-gradient bg-gradient-to-r from-[#FFFFFF] via-[#7DD3FC] to-[#FACC15] bg-clip-text text-transparent">
                    KPSI Arcade Lounge
                  </span>
                )}
              </h1>

              <p className="text-xs sm:text-sm text-[#CBD5E1]">
                Pick a game below or tap the <strong className="text-[#FFFFFF]">side arrows</strong> for Shop, Rankings, Chat, Missions, and Profile.
              </p>
            </div>

            <div className="relative flex flex-wrap items-center gap-2.5 shrink-0">
              {/* Quality Selector */}
              <div className="flex items-center gap-2 bg-[#080E1C]/85 border border-[#F8FAFC]/12 rounded-2xl px-3 py-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="hidden sm:inline">Graphics</span>
                </span>
                <div className="inline-flex items-center gap-0.5">
                  {QUALITY_TIERS.map((tier) => {
                    const active = quality === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onQualityChange(tier.id)}
                        className={`arcade-tab relative px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                          active ? 'text-[#08101E]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="basecamp-quality-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[#38BDF8]"
                          />
                        )}
                        <span className="relative z-10">{tier.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleLaunchRandom}
                className="arcade-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#60A5FA] text-xs sm:text-sm font-extrabold text-[#08101E] cursor-pointer whitespace-nowrap shadow-[0_10px_25px_-10px_rgba(56,189,248,0.8)]"
              >
                <Shuffle className="w-4 h-4" />
                <span>Surprise Me</span>
              </motion.button>
            </div>
          </div>
        </motion.section>

        {/* 2-PLAYER REAL-TIME MULTIPLAYER PARTY BOX */}
        <MultiplayerPartyBox
          room={partyRoom}
          role={partyRole}
          notice={partyNotice}
          onDismissNotice={onDismissPartyNotice}
          onCreateParty={onCreateParty}
          onJoinParty={onJoinParty}
          onLeaveParty={onLeaveParty}
          onChangeGame={onChangePartyGame}
          onStartMatch={onStartPartyMatch}
        />

        {/* ROW 1: ALL 9 PLAYABLE GAMES FRONT & CENTER */}
        <section id="games" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#FACC15]/16 border border-[#FACC15]/35 flex items-center justify-center text-[#FACC15]">
                <Trophy className="w-4 h-4" />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#FFFFFF] tracking-tight">
                Arcade Lineup
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#94A3B8]">
              Hover to preview · Tap any card to jump right in
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {GAME_REGISTRY.map((game, index) => {
              const leader = getGameLeader(game.bestFieldKey);
              const personalBest = player ? player[game.bestFieldKey] : 0;
              const accent = GAME_ACCENTS[game.id];
              const isFocused = focusedGame === game.id;

              return (
                <motion.article
                  key={game.id}
                  initial={isPotato ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    isPotato
                      ? { duration: 0 }
                      : {
                          duration: 0.36,
                          delay: index * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                  whileHover={isPotato ? undefined : { y: -4 }}
                  onMouseEnter={() => onFocusGame(game.id)}
                  onMouseLeave={() => onFocusGame(focusedGame === game.id ? null : focusedGame)}
                  style={{
                    borderColor: isFocused ? accent.borderGlow : 'rgba(248, 250, 252, 0.14)',
                  }}
                  className="group relative h-full bg-[#101A2F]/96 border rounded-3xl overflow-hidden flex flex-col transition-[border-color] duration-200"
                >
                  {/* Signature Top Accent Bar */}
                  <div className="h-1 w-full shrink-0" style={{ backgroundColor: game.accentHex }} />

                  {/* 16:9 Cover Artwork */}
                  <div
                    onClick={() => onLaunchGame(game.id)}
                    className="relative aspect-video overflow-hidden bg-[#080E1C] cursor-pointer shrink-0"
                  >
                    <img
                      src={game.coverImage}
                      alt={game.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101A2F] via-[#101A2F]/20 to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-md bg-[#080E1C]/90 border font-mono text-[10px] font-extrabold text-[#FFFFFF]"
                        style={{ borderColor: `${game.accentHex}70` }}
                      >
                        0{index + 1} · {game.genre}
                      </span>
                    </div>
                    <GameCardLiveLayer gameId={game.id} active={isFocused} quality={quality} />
                  </div>

                  {/* Uniform Even Body & Footer */}
                  <div className="relative p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#FFFFFF] tracking-tight group-hover:text-[#7DD3FC] transition-colors truncate">
                        {game.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed line-clamp-2 min-h-[2.5rem]">
                        {game.shortDescription}
                      </p>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-[#F8FAFC]/10">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-[#080E1C]/80 border border-[#F8FAFC]/10 px-3 py-2 min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                            Your Best
                          </span>
                          <span className={`font-mono text-xs font-extrabold tabular-nums truncate block ${accent.accentText}`}>
                            {personalBest > 0 ? `${personalBest.toLocaleString()} Kuhh` : 'Unplayed'}
                          </span>
                        </div>

                        <div className="rounded-xl bg-[#080E1C]/80 border border-[#F8FAFC]/10 px-3 py-2 min-w-0">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                            <Crown className="w-2.5 h-2.5 shrink-0" />
                            <span>#1 Champ</span>
                          </span>
                          <span className="font-mono text-xs font-bold text-[#F8FAFC] tabular-nums truncate block">
                            {leader ? (
                              <>
                                <StyledPlayerName
                                  name={leader.displayName}
                                  nameColor={
                                    resolvePublicCosmetics(
                                      leader,
                                      player?.playerId === leader.playerId ? shopState : null,
                                    ).nameColor
                                  }
                                  nameAnim={
                                    resolvePublicCosmetics(
                                      leader,
                                      player?.playerId === leader.playerId ? shopState : null,
                                    ).nameAnim
                                  }
                                />
                                {` · ${leader[game.bestFieldKey].toLocaleString()}`}
                              </>
                            ) : (
                              'Open'
                            )}
                          </span>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileHover={isPotato ? undefined : { scale: 1.02 }}
                        whileTap={isPotato ? undefined : { scale: 0.97 }}
                        onClick={() => onLaunchGame(game.id)}
                        className={`arcade-btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl font-extrabold text-sm cursor-pointer whitespace-nowrap ${accent.buttonBg}`}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Play {game.title}</span>
                      </motion.button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
