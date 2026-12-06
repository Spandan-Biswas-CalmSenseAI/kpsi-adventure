import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Coins,
  Crown,
  Flame,
  Lock,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  convertKuhhToKpcTransaction,
  purchaseShopItemWithKuhhTransaction,
  type PlayerProfile,
} from '../lib/leaderboardService';
import {
  getAvailableKpc,
  getAvailableKuhh,
  KPC_EXCHANGE_RATE,
  mapIconToFirestoreEmblem,
  SHOP_CATEGORY_META,
  SHOP_ITEMS,
  type PlayerShopState,
  type ShopCategory,
  type ShopItem,
} from '../lib/shopCatalog';
import { createActionCooldownGuard } from '../lib/antiCheat';
import { soundEngine } from '../lib/audio';
import { EmblemIcon } from './EmblemIcon';

interface KuhhShopPanelProps {
  player: PlayerProfile | null;
  shopState: PlayerShopState;
  onUpdateShopState: (next: PlayerShopState) => void;
  onPlayerUpdated: (profile: PlayerProfile) => void;
  onOpenCallsign: () => void;
}

const RARITY_BADGES: Record<ShopItem['rarity'], string> = {
  Common: 'bg-[#334155]/70 text-[#E2E8F0] border-[#64748B]/40',
  Rare: 'bg-[#0284C7]/25 text-[#7DD3FC] border-[#38BDF8]/40',
  Epic: 'bg-[#7E22CE]/30 text-[#E9D5FF] border-[#A855F7]/45',
  Legendary: 'bg-[#B45309]/35 text-[#FDE047] border-[#FACC15]/50',
  'KPC Mythic': 'bg-gradient-to-r from-[#FACC15]/30 via-[#E879F9]/30 to-[#38BDF8]/30 text-[#FEF08A] border-[#E879F9]/60',
};

export function KuhhShopPanel({
  player,
  shopState,
  onUpdateShopState,
  onPlayerUpdated,
  onOpenCallsign,
}: KuhhShopPanelProps) {
  const [activeTab, setActiveTab] = useState<ShopCategory>('nameColor');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmingKpc, setConfirmingKpc] = useState(false);
  const [isMintingKpc, setIsMintingKpc] = useState(false);
  const [buyingItemId, setBuyingItemId] = useState<string | null>(null);

  const actionCooldownRef = useRef(createActionCooldownGuard(160, 12));

  const availableKuhh = getAvailableKuhh(player, shopState);
  const totalKpc = player?.kpcPoints ?? 0;
  const availableKpc = getAvailableKpc(player, shopState);
  const kpcProgressPct = Math.min(100, (availableKuhh / KPC_EXCHANGE_RATE) * 100);
  const canMintKpc = Boolean(player) && availableKuhh >= KPC_EXCHANGE_RATE && !isMintingKpc;
  const previewName = player?.displayName || 'KpsiPlayer';

  const itemsInTab = SHOP_ITEMS.filter((i) => i.category === activeTab);
  const activeMeta = SHOP_CATEGORY_META.find((m) => m.id === activeTab) ?? SHOP_CATEGORY_META[0];

  const notify = (msg: string) => {
    setErrorMsg(null);
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const handleRequestKpcConfirm = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!actionCooldownRef.current(e.nativeEvent.isTrusted)) return;
    if (!player) {
      onOpenCallsign();
      return;
    }
    if (availableKuhh < KPC_EXCHANGE_RATE || isMintingKpc) return;
    setErrorMsg(null);
    setConfirmingKpc(true);
  };

  const handleConfirmMintKpc = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!actionCooldownRef.current(e.nativeEvent.isTrusted)) return;
    if (!player || isMintingKpc || availableKuhh < KPC_EXCHANGE_RATE) return;

    setIsMintingKpc(true);
    setErrorMsg(null);
    try {
      const updatedProfile = await convertKuhhToKpcTransaction({
        playerId: player.playerId,
        localSpentKuhh: shopState.spentKuhh,
      });
      onPlayerUpdated(updatedProfile);
      setConfirmingKpc(false);
      soundEngine.playCheckpoint();
      notify(
        `Atomic transaction confirmed! Converted 100,000,000 Kuhh into +1 KPC (Total: ${updatedProfile.kpcPoints} KPC).`,
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to complete KPC conversion right now.';
      if (/Missing or insufficient permissions/i.test(raw)) {
        setErrorMsg(
          'KPC transaction blocked by Firestore security rules: publish the updated firestore.rules (and enable Anonymous Auth) in Firebase Console first.',
        );
      } else {
        setErrorMsg(raw);
      }
      setConfirmingKpc(false);
    } finally {
      setIsMintingKpc(false);
    }
  };

  const isItemEquipped = (item: ShopItem): boolean => {
    switch (item.category) {
      case 'nameColor':
        return shopState.equipped.nameColor === item.id;
      case 'nameAnim':
        return shopState.equipped.nameAnim === item.id;
      case 'appTheme':
        return shopState.equipped.appTheme === item.id;
      case 'profileBg':
        return shopState.equipped.profileBg === item.id;
      case 'avatarIcon':
        return shopState.equipped.avatarIcon === item.iconId;
      case 'profileFrame':
        return shopState.equipped.profileFrame === item.id;
    }
  };

  const applyEquip = (base: PlayerShopState, item: ShopItem): PlayerShopState => {
    const equipped = { ...base.equipped };
    switch (item.category) {
      case 'nameColor':
        equipped.nameColor = item.id;
        break;
      case 'nameAnim':
        equipped.nameAnim = item.id;
        break;
      case 'appTheme':
        equipped.appTheme = item.id;
        break;
      case 'profileBg':
        equipped.profileBg = item.id;
        break;
      case 'avatarIcon':
        if (item.iconId) equipped.avatarIcon = item.iconId;
        break;
      case 'profileFrame':
        equipped.profileFrame = item.id;
        break;
    }
    return { ...base, equipped };
  };

  const handleItemAction = async (item: ShopItem, isTrusted: boolean) => {
    if (!actionCooldownRef.current(isTrusted)) return;
    if (!player) {
      onOpenCallsign();
      return;
    }
    if (buyingItemId !== null || isMintingKpc) return;

    const unlocked = shopState.unlockedIds.includes(item.id) || item.price === 0;
    if (unlocked) {
      if (isItemEquipped(item)) return;
      const next = applyEquip(shopState, item);
      onUpdateShopState(next);
      soundEngine.playJump();
      notify(`Equipped "${item.name}"!`);
      return;
    }

    if (item.currency === 'kpc') {
      if (availableKpc < item.price) return;
      const nextBase: PlayerShopState = {
        ...shopState,
        spentKpc: shopState.spentKpc + item.price,
        unlockedIds: [...shopState.unlockedIds, item.id],
      };
      onUpdateShopState(applyEquip(nextBase, item));
      soundEngine.playPrPerfect();
      notify(`Unlocked & Equipped "${item.name}" for ${item.price} KPC!`);
      return;
    }

    if (availableKuhh < item.price) return;

    setBuyingItemId(item.id);
    setErrorMsg(null);

    const equippedNext = applyEquip(
      {
        ...shopState,
        spentKuhh: 0,
        unlockedIds: [...shopState.unlockedIds, item.id],
      },
      item,
    );

    try {
      const updatedProfile = await purchaseShopItemWithKuhhTransaction({
        playerId: player.playerId,
        priceKuhh: item.price,
        cosmeticPatch: {
          nameColor: equippedNext.equipped.nameColor,
          nameAnim: equippedNext.equipped.nameAnim,
          avatarIcon: equippedNext.equipped.avatarIcon,
          profileFrame: equippedNext.equipped.profileFrame,
          emblem: mapIconToFirestoreEmblem(equippedNext.equipped.avatarIcon),
        },
      });
      onPlayerUpdated(updatedProfile);
      onUpdateShopState(equippedNext);
      soundEngine.playPrPerfect();
      notify(
        `Bought & Equipped "${item.name}"! Balance updated to ${updatedProfile.totalKuhhPoints.toLocaleString()} Kuhh on Leaderboard.`,
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to purchase item right now.';
      if (/Missing or insufficient permissions/i.test(raw)) {
        setErrorMsg(
          'Purchase blocked by Firestore security rules: publish the updated firestore.rules (and enable Anonymous Auth) in Firebase Console so spent Kuhh updates on the Leaderboard.',
        );
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setBuyingItemId(null);
    }
  };

  const renderPreview = (item: ShopItem) => {
    if (item.category === 'nameColor') {
      return (
        <div className="h-12 rounded-xl bg-[#070C18]/90 border border-[#F8FAFC]/10 flex items-center justify-center px-3 overflow-hidden">
          <span className={`font-display text-base font-extrabold truncate ${item.token}`}>
            {previewName}
          </span>
        </div>
      );
    }
    if (item.category === 'nameAnim') {
      const animSampleColor =
        item.id === 'anim-kpc-singularity' ? 'kpsi-color-kpc-imperial' : 'kpsi-color-cyan';
      return (
        <div className="h-12 rounded-xl bg-[#070C18]/90 border border-[#F8FAFC]/10 flex items-center justify-center px-3 overflow-hidden">
          <span className={`font-display text-base font-extrabold truncate ${animSampleColor} ${item.token}`}>
            {previewName}
          </span>
        </div>
      );
    }
    if (item.category === 'appTheme') {
      return (
        <div
          data-app-theme={item.token}
          className="h-12 rounded-xl border border-[#F8FAFC]/18 flex items-center justify-between px-3 overflow-hidden"
        >
          <span className="text-[11px] font-bold text-[#F8FAFC]">Lounge Sky</span>
          <span
            className="w-5 h-5 rounded-full border border-white/40"
            style={{ backgroundColor: item.accentHex, boxShadow: `0 0 12px ${item.accentHex}` }}
          />
        </div>
      );
    }
    if (item.category === 'profileBg') {
      return (
        <div className={`h-12 rounded-xl border border-[#F8FAFC]/18 flex items-center justify-between px-3 ${item.token}`}>
          <span className="text-[11px] font-bold text-[#FFFFFF]">{previewName}</span>
          <span className="font-mono text-[10px] text-[#FDE047]">#1 Profile</span>
        </div>
      );
    }
    if (item.category === 'avatarIcon' && item.iconId) {
      return (
        <div className="h-12 rounded-xl bg-[#070C18]/90 border border-[#F8FAFC]/10 flex items-center justify-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#13223D] border border-white/20 flex items-center justify-center" style={{ color: item.accentHex }}>
            <EmblemIcon emblem={item.iconId} className="w-4.5 h-4.5" />
          </div>
          <span className="text-xs font-bold text-[#E2E8F0]">{previewName}</span>
        </div>
      );
    }
    // profileFrame
    return (
      <div className="h-12 rounded-xl bg-[#070C18]/90 border border-[#F8FAFC]/10 flex items-center justify-center">
        <div className={`w-8 h-8 rounded-lg bg-[#13223D] border border-white/20 flex items-center justify-center text-[#38BDF8] ${item.token}`}>
          <EmblemIcon emblem={shopState.equipped.avatarIcon} className="w-4.5 h-4.5" />
        </div>
      </div>
    );
  };

  return (
    <section
      id="shop"
      aria-label="Kuhh and KhusPasChus Cosmetic Shop"
      className="scroll-mt-24 bg-[#101A2F]/96 border border-[#FACC15]/28 rounded-3xl overflow-hidden shadow-[0_24px_60px_-28px_rgba(250,204,21,0.28)]"
    >
      {/* Top Shop Banner & Wallet Balances */}
      <div className="p-5 sm:p-6 border-b border-[#F8FAFC]/10 bg-[#0B1426]/65 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#FACC15]/14 border border-[#FACC15]/35 text-[11px] font-bold text-[#FDE047]">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>KUHH &amp; KHUSPASCHUS MARKETPLACE</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
            Spend Your Kuhh Points
          </h2>
          <p className="text-xs sm:text-sm text-[#CBD5E1]">
            Customize colorful names, name animations, full-app themes, profile BGs, rare icons, and mint 100M Kuhh into{' '}
            <strong className="text-[#E879F9]">KhusPasChus (KPC)</strong>!
          </p>
        </div>

        {/* Player Wallet Strip */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-[#080E1C]/90 border border-[#FACC15]/35 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FACC15]/15 flex items-center justify-center text-[#FACC15]">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Available Kuhh
              </div>
              <div className="font-mono text-base font-extrabold text-[#FDE047] tabular-nums">
                {player ? availableKuhh.toLocaleString() : '—'}
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-gradient-to-br from-[#2E1065]/80 to-[#0F172A]/95 border border-[#E879F9]/45 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E879F9]/20 flex items-center justify-center text-[#E879F9]">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#F0ABFC]">
                KhusPasChus (KPC)
              </div>
              <div className="font-mono text-base font-extrabold text-[#FFFFFF] tabular-nums">
                {availableKpc.toLocaleString()} spendable · {totalKpc.toLocaleString()} total
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KhusPasChus (KPC) 100M Currency Exchange Bar with Confirmation & Transaction Lock */}
      <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#2E1065]/40 via-[#101A2F]/90 to-[#422006]/35 border-b border-[#F8FAFC]/10 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#F0ABFC]">
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              <span>KHUSPASCHUS EXCHANGE · 100,000,000 KUHH POINTS = 1 KPC</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#34D399]/15 border border-[#34D399]/35 text-[10px] text-[#6EE7B7]">
                <ShieldCheck className="w-3 h-3" /> Atomic Tx
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#080E1C] border border-[#E879F9]/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#E879F9] to-[#FACC15] transition-all duration-300"
                style={{ width: `${kpcProgressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[#CBD5E1] tabular-nums">
              <span>
                Progress to next 1 KPC: {availableKuhh.toLocaleString()} / {KPC_EXCHANGE_RATE.toLocaleString()} Kuhh
              </span>
              <span className="text-[#E879F9] font-bold">{kpcProgressPct.toFixed(4)}%</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestKpcConfirm}
            disabled={!canMintKpc || confirmingKpc}
            title={
              isMintingKpc
                ? 'Conversion transaction in progress...'
                : availableKuhh < KPC_EXCHANGE_RATE
                  ? 'Need 100M Kuhh Points'
                  : 'Convert 100,000,000 Kuhh Points into 1 KPC'
            }
            className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-xs sm:text-sm transition-all ${
              canMintKpc && !confirmingKpc
                ? 'arcade-btn-primary bg-gradient-to-r from-[#E879F9] via-[#A855F7] to-[#FACC15] text-[#08101E] cursor-pointer shadow-[0_10px_28px_-8px_rgba(232,121,249,0.85)]'
                : 'bg-[#080E1C]/80 border border-[#F8FAFC]/12 text-[#64748B] cursor-not-allowed'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>
              {isMintingKpc
                ? 'Minting KPC...'
                : canMintKpc
                  ? 'Buy 1 KPC (100M Kuhh)'
                  : 'Need 100M Kuhh Points'}
            </span>
          </button>
        </div>

        {confirmingKpc && (
          <div className="rounded-2xl bg-[#1A0E36]/95 border border-[#E879F9]/55 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-extrabold text-[#FFFFFF]">
                Convert 100,000,000 Kuhh Points → 1 KPC?
              </div>
              <p className="text-xs text-[#E2E8F0]">
                This atomically deducts 100,000,000 Kuhh from your leaderboard balance and permanently credits +1 KPC.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isMintingKpc}
                onClick={() => setConfirmingKpc(false)}
                className="px-3.5 py-2 rounded-xl bg-[#080E1C]/90 border border-white/15 text-xs font-bold text-[#CBD5E1] hover:text-white cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMintingKpc || !canMintKpc}
                onClick={handleConfirmMintKpc}
                className="arcade-btn-primary px-4 py-2 rounded-xl bg-gradient-to-r from-[#E879F9] to-[#FACC15] text-xs font-extrabold text-[#08101E] cursor-pointer disabled:opacity-50"
              >
                {isMintingKpc ? 'Processing Tx...' : 'Confirm Convert → 1 KPC'}
              </button>
            </div>
          </div>
        )}

        {toastMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-[#34D399]/16 border border-[#34D399]/40 text-xs font-bold text-[#6EE7B7] flex items-center gap-2">
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-[#EF4444]/16 border border-[#EF4444]/40 text-xs font-bold text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Category Tabs + Toast */}
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1.5 bg-[#080E1C]/90 border border-[#F8FAFC]/10 rounded-2xl overflow-x-auto">
            {SHOP_CATEGORY_META.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`arcade-tab relative px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    active ? 'text-[#08101E]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kuhh-shop-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#FACC15]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <Palette className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <span>{activeMeta.tagline}</span>
          </div>
        </div>

        {toastMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-[#34D399]/16 border border-[#34D399]/40 text-xs font-bold text-[#6EE7B7] flex items-center gap-2">
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-[#EF4444]/16 border border-[#EF4444]/40 text-xs font-bold text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Item Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {itemsInTab.map((item) => {
            const unlocked = shopState.unlockedIds.includes(item.id) || item.price === 0;
            const equipped = isItemEquipped(item);
            const canAfford =
              item.currency === 'kpc'
                ? availableKpc >= item.price
                : availableKuhh >= item.price;

            return (
              <div
                key={item.id}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-3.5 transition-colors ${
                  equipped
                    ? 'bg-[#13223D]/95 border-[#34D399]/65 shadow-[0_0_24px_-10px_rgba(52,211,153,0.45)]'
                    : 'bg-[#0B1426]/90 border-[#F8FAFC]/12 hover:border-[#F8FAFC]/26'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${RARITY_BADGES[item.rarity]}`}
                    >
                      {item.rarity}
                    </span>
                    <span
                      className={`font-mono text-xs font-extrabold tabular-nums ${
                        item.price === 0
                          ? 'text-[#94A3B8]'
                          : item.currency === 'kpc'
                            ? 'text-[#E879F9]'
                            : 'text-[#FACC15]'
                      }`}
                    >
                      {item.price === 0
                        ? 'FREE'
                        : item.currency === 'kpc'
                          ? `${item.price} KPC`
                          : `${item.price.toLocaleString()} Kuhh`}
                    </span>
                  </div>

                  {renderPreview(item)}

                  <div>
                    <div className="font-display text-sm font-extrabold text-[#FFFFFF] leading-snug">
                      {item.name}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => void handleItemAction(item, e.nativeEvent.isTrusted)}
                  disabled={equipped || buyingItemId !== null || (!unlocked && !canAfford && Boolean(player))}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all ${
                    equipped
                      ? 'bg-[#34D399]/20 border border-[#34D399]/50 text-[#6EE7B7] cursor-default'
                      : unlocked
                        ? 'arcade-btn-secondary bg-[#1A2B4C] border border-[#38BDF8]/45 text-[#FFFFFF] hover:bg-[#38BDF8] hover:text-[#08101E] cursor-pointer'
                        : !player
                          ? 'bg-[#1A2B4C] border border-[#38BDF8]/40 text-[#7DD3FC] cursor-pointer'
                          : canAfford
                            ? item.currency === 'kpc'
                              ? 'arcade-btn-primary bg-gradient-to-r from-[#E879F9] to-[#FACC15] text-[#08101E] cursor-pointer'
                              : 'arcade-btn-primary bg-[#FACC15] hover:bg-[#FDE047] text-[#08101E] cursor-pointer'
                            : 'bg-[#080E1C] border border-[#F8FAFC]/10 text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Equipped</span>
                    </>
                  ) : buyingItemId === item.id ? (
                    <span>Buying...</span>
                  ) : unlocked ? (
                    <span>Equip</span>
                  ) : !player ? (
                    <span>Set Name to Buy</span>
                  ) : canAfford ? (
                    <span>
                      Buy ({item.currency === 'kpc' ? `${item.price} KPC` : `${item.price.toLocaleString()} Kuhh`})
                    </span>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>
                        {item.currency === 'kpc'
                          ? `Need ${item.price} KPC`
                          : `Need ${(item.price - availableKuhh).toLocaleString()} Kuhh`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
