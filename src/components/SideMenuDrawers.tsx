import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  ShoppingBag,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import type { GameId } from '../games/markingSchemes';
import type { PlayerProfile, ScoreEntry } from '../lib/leaderboardService';
import type { QualityTier } from '../lib/quality';
import {
  getAvailableKuhh,
  resolvePublicCosmetics,
  type PlayerShopState,
} from '../lib/shopCatalog';
import { EmblemIcon } from './EmblemIcon';
import { BasecampChatPanel } from './BasecampChatPanel';
import { BasecampLeaderboardPanel } from './BasecampLeaderboardPanel';
import { DailyMissionsPanel } from './DailyMissionsPanel';
import { SelfAnalysisPanel } from './SelfAnalysisPanel';
import { KuhhShopPanel } from './KuhhShopPanel';

export type SideDrawerId = 'profile' | 'missions' | 'leaderboard' | 'chat' | 'shop';

interface SideMenuDrawersProps {
  activeDrawer: SideDrawerId | null;
  onOpenDrawer: (drawer: SideDrawerId | null) => void;
  player: PlayerProfile | null;
  players: PlayerProfile[];
  scores: ScoreEntry[];
  shopState: PlayerShopState;
  loadingLeaderboard: boolean;
  leaderboardError: string | null;
  quality: QualityTier;
  focusedGame: GameId | null;
  onFocusGame: (gameId: GameId | null) => void;
  onLaunchGame: (gameId: GameId) => void;
  onOpenCallsign: () => void;
  onOpenDeleteAccount: () => void;
  onPlayerUpdated: (profile: PlayerProfile) => void;
  onUpdateShopState: (next: PlayerShopState) => void;
}

const LEFT_MENUS: { id: SideDrawerId; label: string; accent: string }[] = [
  { id: 'profile', label: 'Profile', accent: '#A855F7' },
  { id: 'missions', label: 'Missions', accent: '#34D399' },
];

const RIGHT_MENUS: { id: SideDrawerId; label: string; accent: string }[] = [
  { id: 'leaderboard', label: 'Ranks', accent: '#FACC15' },
  { id: 'chat', label: 'Chat', accent: '#38BDF8' },
  { id: 'shop', label: 'Shop', accent: '#E879F9' },
];

export function SideMenuDrawers({
  activeDrawer,
  onOpenDrawer,
  player,
  players,
  scores,
  shopState,
  loadingLeaderboard,
  leaderboardError,
  quality,
  focusedGame,
  onFocusGame,
  onLaunchGame,
  onOpenCallsign,
  onOpenDeleteAccount,
  onPlayerUpdated,
  onUpdateShopState,
}: SideMenuDrawersProps) {
  const isPotato = quality === 'potato';
  const myCosmetics = resolvePublicCosmetics(player, shopState);
  const availableKuhh = getAvailableKuhh(player, shopState);

  const isLeftDrawer = activeDrawer === 'profile' || activeDrawer === 'missions';
  const drawerMaxWidth = activeDrawer === 'shop' ? 'max-w-3xl' : 'max-w-xl';

  const renderMenuIcon = (id: SideDrawerId) => {
    switch (id) {
      case 'profile':
        return <EmblemIcon emblem={myCosmetics.avatarIcon} className="w-4 h-4 shrink-0" />;
      case 'missions':
        return <Zap className="w-4 h-4 shrink-0" />;
      case 'leaderboard':
        return <Trophy className="w-4 h-4 shrink-0" />;
      case 'chat':
        return <MessageSquare className="w-4 h-4 shrink-0" />;
      case 'shop':
        return <ShoppingBag className="w-4 h-4 shrink-0" />;
    }
  };

  return (
    <>
      {/* LEFT EDGE FLOATING ARROWS (Desktop / Tablet) */}
      <div
        className="hidden sm:flex fixed left-0 top-1/2 -translate-y-1/2 z-30 flex-col gap-2.5"
        aria-label="Left quick menus"
      >
        {LEFT_MENUS.map((item) => {
          const isOpen = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenDrawer(isOpen ? null : item.id)}
              title={`Open ${item.label}`}
              className={`group flex items-center gap-2 pl-3 pr-2.5 py-3 rounded-r-2xl border border-l-0 backdrop-blur-md transition-all cursor-pointer shadow-lg ${
                isOpen
                  ? 'bg-[#162647] border-[#38BDF8]/70 text-[#FFFFFF] translate-x-0.5'
                  : 'bg-[#0B1428]/90 border-[#F8FAFC]/16 text-[#CBD5E1] hover:text-[#FFFFFF] hover:pl-4 hover:border-[#F8FAFC]/35'
              }`}
            >
              <span style={{ color: item.accent }}>{renderMenuIcon(item.id)}</span>
              <span className="font-display text-xs font-extrabold tracking-tight">
                {item.label}
              </span>
              <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#FFFFFF] group-hover:translate-x-0.5 transition-transform" />
            </button>
          );
        })}
      </div>

      {/* RIGHT EDGE FLOATING ARROWS (Desktop / Tablet) */}
      <div
        className="hidden sm:flex fixed right-0 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5"
        aria-label="Right quick menus"
      >
        {RIGHT_MENUS.map((item) => {
          const isOpen = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenDrawer(isOpen ? null : item.id)}
              title={`Open ${item.label}`}
              className={`group flex items-center gap-2 pr-3 pl-2.5 py-3 rounded-l-2xl border border-r-0 backdrop-blur-md transition-all cursor-pointer shadow-lg ${
                isOpen
                  ? 'bg-[#162647] border-[#FACC15]/70 text-[#FFFFFF] -translate-x-0.5'
                  : item.id === 'shop'
                    ? 'bg-[#1B1330]/92 border-[#E879F9]/45 text-[#FDE047] hover:pr-4 hover:border-[#FACC15]/75'
                    : 'bg-[#0B1428]/90 border-[#F8FAFC]/16 text-[#CBD5E1] hover:text-[#FFFFFF] hover:pr-4 hover:border-[#F8FAFC]/35'
              }`}
            >
              <ChevronLeft className="w-4 h-4 text-[#94A3B8] group-hover:text-[#FFFFFF] group-hover:-translate-x-0.5 transition-transform" />
              <span className="font-display text-xs font-extrabold tracking-tight">
                {item.label}
              </span>
              <span style={{ color: item.accent }}>{renderMenuIcon(item.id)}</span>
            </button>
          );
        })}
      </div>

      {/* MOBILE BOTTOM COMPACT ARROW DOCK */}
      <div className="sm:hidden fixed bottom-3 left-3 right-3 z-30 flex items-center justify-between gap-1 px-2 py-1.5 rounded-2xl bg-[#0A1224]/94 border border-[#38BDF8]/28 backdrop-blur-md shadow-2xl">
        {[...LEFT_MENUS, ...RIGHT_MENUS].map((item) => {
          const isOpen = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenDrawer(isOpen ? null : item.id)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                isOpen
                  ? 'bg-[#1E335A] text-[#FFFFFF]'
                  : 'text-[#CBD5E1] hover:text-[#FFFFFF]'
              }`}
            >
              <span style={{ color: item.accent }}>{renderMenuIcon(item.id)}</span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SLIDE-OUT DRAWER OVERLAY */}
      <AnimatePresence>
        {activeDrawer && (
          <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <motion.div
              initial={isPotato ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={isPotato ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => onOpenDrawer(null)}
              className="fixed inset-0 bg-[#040814]/75 backdrop-blur-xs"
            />

            {/* Drawer Surface */}
            <motion.div
              initial={
                isPotato
                  ? false
                  : { x: isLeftDrawer ? '-100%' : '100%' }
              }
              animate={{ x: 0 }}
              exit={
                isPotato
                  ? undefined
                  : { x: isLeftDrawer ? '-100%' : '100%' }
              }
              transition={
                isPotato
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 360, damping: 34 }
              }
              className={`relative z-10 h-full w-full ${drawerMaxWidth} bg-[#091022] border-[#38BDF8]/25 shadow-2xl flex flex-col overflow-hidden ${
                isLeftDrawer ? 'mr-auto border-r' : 'ml-auto border-l'
              }`}
            >
              {/* Drawer Header & Quick Menu Switcher */}
              <div className="px-4 py-3 border-b border-[#F8FAFC]/12 bg-[#060B18]/95 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {[...LEFT_MENUS, ...RIGHT_MENUS].map((tab) => {
                    const active = activeDrawer === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => onOpenDrawer(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1D2F55] text-[#FFFFFF] border border-[#38BDF8]/45'
                            : 'text-[#94A3B8] hover:text-[#FFFFFF]'
                        }`}
                      >
                        <span style={{ color: tab.accent }}>{renderMenuIcon(tab.id)}</span>
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {player && (
                    <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FACC15]/14 border border-[#FACC15]/30 font-mono text-[11px] font-bold text-[#FDE047]">
                      {availableKuhh.toLocaleString()} Kuhh
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenDrawer(null)}
                    aria-label="Close drawer"
                    className="arcade-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#13203B] border border-[#F8FAFC]/16 text-xs font-bold text-[#F8FAFC] hover:text-[#7DD3FC] cursor-pointer"
                  >
                    {isLeftDrawer ? <ChevronLeft className="w-4 h-4" /> : <X className="w-4 h-4" />}
                    <span className="hidden sm:inline">Close</span>
                    {!isLeftDrawer && <ChevronRight className="w-4 h-4 hidden sm:inline" />}
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                {activeDrawer === 'profile' && (
                  <SelfAnalysisPanel
                    player={player}
                    players={players}
                    scores={scores}
                    shopState={shopState}
                    focusedGame={focusedGame}
                    onFocusGame={onFocusGame}
                    onOpenCallsign={onOpenCallsign}
                    onOpenDeleteAccount={onOpenDeleteAccount}
                    onLaunchGame={(id) => {
                      onOpenDrawer(null);
                      onLaunchGame(id);
                    }}
                  />
                )}

                {activeDrawer === 'missions' && (
                  <DailyMissionsPanel
                    player={player}
                    scores={scores}
                    onFocusGame={onFocusGame}
                    onLaunchGame={(id) => {
                      onOpenDrawer(null);
                      onLaunchGame(id);
                    }}
                    onOpenCallsign={onOpenCallsign}
                    onPlayerUpdated={onPlayerUpdated}
                  />
                )}

                {activeDrawer === 'leaderboard' && (
                  <BasecampLeaderboardPanel
                    player={player}
                    players={players}
                    scores={scores}
                    loading={loadingLeaderboard}
                    error={leaderboardError}
                    focusedGame={focusedGame}
                    shopState={shopState}
                  />
                )}

                {activeDrawer === 'chat' && (
                  <BasecampChatPanel
                    player={player}
                    players={players}
                    shopState={shopState}
                    onOpenCallsign={onOpenCallsign}
                  />
                )}

                {activeDrawer === 'shop' && (
                  <KuhhShopPanel
                    player={player}
                    shopState={shopState}
                    onUpdateShopState={onUpdateShopState}
                    onPlayerUpdated={onPlayerUpdated}
                    onOpenCallsign={onOpenCallsign}
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
