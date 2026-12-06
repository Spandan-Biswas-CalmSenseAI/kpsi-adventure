import { useState } from 'react';
import { Crown, Gamepad2, ShoppingBag, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { PlayerProfile } from '../lib/leaderboardService';
import { soundEngine } from '../lib/audio';
import {
  getAvailableKuhh,
  getEquippedFrameToken,
  type PlayerShopState,
} from '../lib/shopCatalog';
import { EmblemIcon } from './EmblemIcon';
import { StyledPlayerName } from './StyledPlayerName';

export type BasecampSection = 'games' | 'chat' | 'leaderboard' | 'missions' | 'self-analysis' | 'shop';

interface TopNavProps {
  activeSection?: BasecampSection;
  onNavigate: (section: BasecampSection) => void;
  player: PlayerProfile | null;
  shopState?: PlayerShopState | null;
  onOpenCallsign: () => void;
}

export function TopNav({ onNavigate, player, shopState, onOpenCallsign }: TopNavProps) {
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const availableKuhh = player && shopState ? getAvailableKuhh(player, shopState) : player?.totalKuhhPoints ?? 0;
  const kpcPoints = player?.kpcPoints ?? 0;
  const displayIcon = shopState?.equipped.avatarIcon || player?.emblem || 'compass';
  const frameClass = shopState ? getEquippedFrameToken(shopState) : '';

  return (
    <header className="sticky top-0 z-30 bg-[#080E1C]/96 border-b border-[#38BDF8]/18">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('games')}
          className="group inline-flex items-center gap-2.5 min-h-[44px] font-display text-base sm:text-xl font-extrabold tracking-tight text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="relative w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-6">
            <img src="/kpsi-logo.svg" alt="KPSI Adventure" className="w-9 h-9 object-cover" />
            <span className="kpsi-live-dot absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#34D399] border-2 border-[#080E1C]" />
          </span>
          <span className="flex items-center gap-2">
            <span className="bg-gradient-to-r from-[#FFFFFF] via-[#E0F2FE] to-[#7DD3FC] bg-clip-text text-transparent">
              KPSI Adventure
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#34D399]/14 border border-[#34D399]/35 text-[10px] font-mono font-bold text-[#6EE7B7]">
              <Sparkles className="w-2.5 h-2.5" />
              <span>9 LIVE</span>
            </span>
          </span>
        </button>

        {/* Zone 2: Sound Toggle + Shop Quick Jump + Player Account button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMuted(soundEngine.toggleMute())}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="arcade-btn-secondary inline-flex items-center justify-center min-h-[42px] w-[42px] rounded-xl bg-[#13203B] border border-[#38BDF8]/30 text-[#F8FAFC] hover:text-[#7DD3FC] shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#F87171]" /> : <Volume2 className="w-4 h-4 text-[#38BDF8]" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="arcade-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] px-2.5 sm:px-3 py-1.5 text-xs font-extrabold rounded-xl bg-[#1A243E] border border-[#FACC15]/40 text-[#FDE047] hover:text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline sm:inline">Shop</span>
          </button>

          <button
            type="button"
            onClick={onOpenCallsign}
            className="arcade-btn-secondary inline-flex items-center gap-2 min-h-[42px] px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-xl bg-[#13203B] border border-[#38BDF8]/40 text-[#F8FAFC] hover:text-[#7DD3FC] whitespace-nowrap shrink-0 max-w-[215px] sm:max-w-[330px] cursor-pointer"
          >
            {player ? (
              <>
                <span className={`w-6 h-6 rounded-lg bg-[#080E1C] border border-[#38BDF8]/35 flex items-center justify-center shrink-0 ${frameClass}`}>
                  <EmblemIcon emblem={displayIcon} className="w-3.5 h-3.5 text-[#38BDF8]" />
                </span>
                <StyledPlayerName
                  name={player.displayName}
                  shopState={shopState}
                  className="truncate max-w-[90px] sm:max-w-[130px]"
                />
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg bg-[#FACC15]/14 border border-[#FACC15]/30 font-mono text-[11px] text-[#FDE047] tabular-nums shrink-0">
                  {availableKuhh.toLocaleString()} Kuhh
                </span>
                {kpcPoints > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E879F9]/22 border border-[#E879F9]/50 font-mono text-[11px] font-extrabold text-[#F0ABFC] tabular-nums shrink-0">
                    <Crown className="w-3 h-3" />
                    {kpcPoints} KPC
                  </span>
                )}
              </>
            ) : (
              <span>Set Player Name</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
