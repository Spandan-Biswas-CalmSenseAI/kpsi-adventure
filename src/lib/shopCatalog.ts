import type { EmblemId, PlayerProfile } from './leaderboardService';

export const KPC_EXCHANGE_RATE = 100_000_000; // 100 Million Kuhh Points = 1 KhusPasChus (KPC)

export type ShopCategory =
  | 'nameColor'
  | 'nameAnim'
  | 'appTheme'
  | 'profileBg'
  | 'avatarIcon'
  | 'profileFrame';

export type ProfileIconId =
  | EmblemId
  | 'gamepad'
  | 'rocket'
  | 'zap'
  | 'sparkles'
  | 'ghost'
  | 'coffee'
  | 'code'
  | 'dumbbell'
  | 'skull'
  | 'gem'
  | 'lotus'
  | 'swords'
  | 'kpc-orb';

export type CurrencyType = 'kuhh' | 'kpc';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  price: number;
  currency: CurrencyType;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'KPC Mythic';
  /** CSS class, hex gradient, or style token */
  token: string;
  /** Optional preview accent hex */
  accentHex: string;
  /** Optional icon ID for avatarIcon category */
  iconId?: ProfileIconId;
}

export interface EquippedLoadout {
  nameColor: string;
  nameAnim: string;
  appTheme: string;
  profileBg: string;
  avatarIcon: ProfileIconId;
  profileFrame: string;
}

export interface PlayerShopState {
  spentKuhh: number;
  spentKpc: number;
  kpcPoints: number;
  unlockedIds: string[];
  equipped: EquippedLoadout;
  sig?: string;
}

export const SHOP_CATEGORY_META: {
  id: ShopCategory;
  label: string;
  shortLabel: string;
  tagline: string;
}[] = [
  { id: 'nameColor', label: 'Colorful Names', shortLabel: 'Colors', tagline: 'Gradient & neon nameplates' },
  { id: 'nameAnim', label: 'Animated Names', shortLabel: 'Animations', tagline: 'Glow, shimmer, glitch & rainbow FX' },
  { id: 'appTheme', label: 'App Themes', shortLabel: 'Themes', tagline: 'Transform the whole arcade lounge' },
  { id: 'profileBg', label: 'Profile BGs', shortLabel: 'Profile BG', tagline: 'Custom backdrops for your profile card' },
  { id: 'avatarIcon', label: 'Profile Icons', shortLabel: 'Icons', tagline: 'Flex rare emblems beside your name' },
  { id: 'profileFrame', label: 'Avatar Frames', shortLabel: 'Frames', tagline: 'Halo rings & borders around your icon' },
];

export const FREE_ICON_OPTIONS: { id: ProfileIconId; label: string }[] = [
  { id: 'compass', label: 'Compass' },
  { id: 'crown', label: 'Crown' },
  { id: 'flame', label: 'Torch' },
  { id: 'mountain', label: 'Summit' },
  { id: 'leaf', label: 'Canopy' },
  { id: 'wheel', label: 'Highway' },
  { id: 'gamepad', label: 'Arcade' },
  { id: 'rocket', label: 'Rocket' },
  { id: 'zap', label: 'Volt' },
  { id: 'sparkles', label: 'Star' },
  { id: 'ghost', label: 'Phantom' },
  { id: 'coffee', label: 'Chai Mug' },
];

export const SHOP_ITEMS: ShopItem[] = [
  // ── 1. COLORFUL NAMES ───────────────────────────────────────────────
  {
    id: 'color-default',
    category: 'nameColor',
    name: 'Arcade Crisp White',
    description: 'Clean default Arctic white lettering.',
    price: 0,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-color-default',
    accentHex: '#F8FAFC',
  },
  {
    id: 'color-cyan',
    category: 'nameColor',
    name: 'Electric Ice Cyan',
    description: 'Razor-sharp sky cyan neon tint.',
    price: 350,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-color-cyan',
    accentHex: '#38BDF8',
  },
  {
    id: 'color-gold',
    category: 'nameColor',
    name: 'Solar Championship Gold',
    description: 'Gleaming trophy gold name styling.',
    price: 750,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-color-gold',
    accentHex: '#FACC15',
  },
  {
    id: 'color-saffron',
    category: 'nameColor',
    name: 'Saffron Lotus Blaze',
    description: 'Fiery orange-to-gold lotus gradient.',
    price: 1_200,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-color-saffron',
    accentHex: '#FF6B00',
  },
  {
    id: 'color-emerald',
    category: 'nameColor',
    name: 'Monsoon Emerald',
    description: 'Vibrant emerald-to-lime lagoon gradient.',
    price: 2_000,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-color-emerald',
    accentHex: '#34D399',
  },
  {
    id: 'color-cyber',
    category: 'nameColor',
    name: 'Cyberpunk Neon Pink',
    description: 'Electric magenta fading into violet.',
    price: 3_500,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'kpsi-color-cyber',
    accentHex: '#F472B6',
  },
  {
    id: 'color-aurora',
    category: 'nameColor',
    name: 'Aurora Prism Gradient',
    description: 'Tri-tone cyan, violet & rose spectrum.',
    price: 7_500,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'kpsi-color-aurora',
    accentHex: '#A855F7',
  },
  {
    id: 'color-kpc-imperial',
    category: 'nameColor',
    name: 'KhusPasChus Imperial Foil',
    description: 'Ultra-rare KPC diamond-gold metallic gradient.',
    price: 1,
    currency: 'kpc',
    rarity: 'KPC Mythic',
    token: 'kpsi-color-kpc-imperial',
    accentHex: '#FDE047',
  },

  // ── 2. ANIMATED NAMES ───────────────────────────────────────────────
  {
    id: 'anim-none',
    category: 'nameAnim',
    name: 'Static Ink',
    description: 'Calm, non-animated text display.',
    price: 0,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-anim-none',
    accentHex: '#94A3B8',
  },
  {
    id: 'anim-pulse',
    category: 'nameAnim',
    name: 'Neon Aura Pulse',
    description: 'Breathing cybernetic backlight glow.',
    price: 900,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-anim-pulse',
    accentHex: '#38BDF8',
  },
  {
    id: 'anim-shimmer',
    category: 'nameAnim',
    name: 'Foil Gradient Wave',
    description: 'Sweeping glossy highlight glide across letters.',
    price: 2_200,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'kpsi-anim-shimmer',
    accentHex: '#FACC15',
  },
  {
    id: 'anim-glitch',
    category: 'nameAnim',
    name: '3AM Matrix Glitch',
    description: 'Subtle RGB terminal chromatic jitter.',
    price: 4_000,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'kpsi-anim-glitch',
    accentHex: '#A855F7',
  },
  {
    id: 'anim-rainbow',
    category: 'nameAnim',
    name: 'Hyper RGB Spectrum',
    description: 'Continuous flowing rainbow hue shift.',
    price: 6_500,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'kpsi-anim-rainbow',
    accentHex: '#F472B6',
  },
  {
    id: 'anim-float',
    category: 'nameAnim',
    name: 'Zero-G Levitate',
    description: 'Smooth hovering bounce + radiant aura.',
    price: 10_000,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'kpsi-anim-float',
    accentHex: '#34D399',
  },
  {
    id: 'anim-kpc-singularity',
    category: 'nameAnim',
    name: 'KPC Cosmic Singularity',
    description: 'Hyper rainbow flow + orbital levitation + starlight glow.',
    price: 1,
    currency: 'kpc',
    rarity: 'KPC Mythic',
    token: 'kpsi-anim-kpc-singularity',
    accentHex: '#FDE047',
  },

  // ── 3. APP THEMES ───────────────────────────────────────────────────
  {
    id: 'theme-default',
    category: 'appTheme',
    name: 'Deep Arcade Midnight',
    description: 'Classic KPSI sapphire blue & sky neon.',
    price: 0,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'default',
    accentHex: '#38BDF8',
  },
  {
    id: 'theme-saffron',
    category: 'appTheme',
    name: 'Saffron Lotus Festival',
    description: 'Warm twilight amber, marigold & lotus accents.',
    price: 1_500,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'saffron',
    accentHex: '#FF6B00',
  },
  {
    id: 'theme-monsoon',
    category: 'appTheme',
    name: 'Monsoon Emerald Canopy',
    description: 'Lush rainforest teal, jade & lime glow.',
    price: 2_800,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'monsoon',
    accentHex: '#34D399',
  },
  {
    id: 'theme-crimson',
    category: 'appTheme',
    name: 'Crimson Gym Inferno',
    description: 'High-adrenaline dark ruby & ember sparks.',
    price: 4_500,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'crimson',
    accentHex: '#F43F5E',
  },
  {
    id: 'theme-vapor',
    category: 'appTheme',
    name: '3AM Synthwave Violet',
    description: 'Late-night ultraviolet neon coder lounge.',
    price: 6_500,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'vapor',
    accentHex: '#A855F7',
  },
  {
    id: 'theme-gold-vip',
    category: 'appTheme',
    name: 'Obsidian Gold VIP',
    description: 'Jet obsidian slate trimmed with molten gold.',
    price: 15_000,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'gold-vip',
    accentHex: '#FACC15',
  },
  {
    id: 'theme-kpc-cosmos',
    category: 'appTheme',
    name: 'KhusPasChus Void Eclipse',
    description: 'The ultimate prism nebula theme reserved for KPC holders.',
    price: 1,
    currency: 'kpc',
    rarity: 'KPC Mythic',
    token: 'kpc-cosmos',
    accentHex: '#E879F9',
  },

  // ── 4. PROFILE BACKGROUNDS ──────────────────────────────────────────
  {
    id: 'bg-default',
    category: 'profileBg',
    name: 'Basecamp Steel Slate',
    description: 'Standard dark slate profile panel.',
    price: 0,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-pbg-default',
    accentHex: '#64748B',
  },
  {
    id: 'bg-cyber-grid',
    category: 'profileBg',
    name: 'Cyan Matrix Blueprint',
    description: 'Glowing isometric sky grid across your profile.',
    price: 600,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-pbg-cyber-grid',
    accentHex: '#38BDF8',
  },
  {
    id: 'bg-lotus-aura',
    category: 'profileBg',
    name: 'Saffron Rally Glow',
    description: 'Golden sunset flare & warm saffron radiance.',
    price: 1_400,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-pbg-lotus-aura',
    accentHex: '#FF6B00',
  },
  {
    id: 'bg-emerald-pond',
    category: 'profileBg',
    name: 'Moonlit Lily Lagoon',
    description: 'Bioluminescent teal water ripples.',
    price: 2_600,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'kpsi-pbg-emerald-pond',
    accentHex: '#34D399',
  },
  {
    id: 'bg-sakura-cafe',
    category: 'profileBg',
    name: 'Sakura Starlight Lounge',
    description: 'Blossom rose & indigo sparkle gradient.',
    price: 4_800,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'kpsi-pbg-sakura-cafe',
    accentHex: '#F472B6',
  },
  {
    id: 'bg-kpc-supernova',
    category: 'profileBg',
    name: 'KPC Crowned Supernova',
    description: 'Animated prism vortex framing your entire stat sheet.',
    price: 1,
    currency: 'kpc',
    rarity: 'KPC Mythic',
    token: 'kpsi-pbg-kpc-supernova',
    accentHex: '#FACC15',
  },

  // ── 5. SHOP PROFILE ICONS ───────────────────────────────────────────
  {
    id: 'icon-code',
    category: 'avatarIcon',
    name: '3AM Terminal',
    description: 'Exclusive coder bracket badge beside your name.',
    price: 450,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'icon-code',
    accentHex: '#A855F7',
    iconId: 'code',
  },
  {
    id: 'icon-dumbbell',
    category: 'avatarIcon',
    name: 'Neon Dumbbell',
    description: 'Heavy iron flex badge from Vivek’s arena.',
    price: 850,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'icon-dumbbell',
    accentHex: '#22D3EE',
    iconId: 'dumbbell',
  },
  {
    id: 'icon-skull',
    category: 'avatarIcon',
    name: 'Cyber Raider Skull',
    description: 'Menacing arcade challenger icon.',
    price: 1_800,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'icon-skull',
    accentHex: '#F43F5E',
    iconId: 'skull',
  },
  {
    id: 'icon-gem',
    category: 'avatarIcon',
    name: 'Prismatic Diamond',
    description: 'High-roller gem emblem.',
    price: 3_600,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'icon-gem',
    accentHex: '#38BDF8',
    iconId: 'gem',
  },
  {
    id: 'icon-lotus',
    category: 'avatarIcon',
    name: 'Sacred 5-Petal Lotus',
    description: 'The iconic orange 5-petal lotus badge!',
    price: 5_200,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'icon-lotus',
    accentHex: '#FF6B00',
    iconId: 'lotus',
  },
  {
    id: 'icon-swords',
    category: 'avatarIcon',
    name: 'Twin Champion Blades',
    description: 'Dual crossed blades for leaderboard dominators.',
    price: 8_500,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'icon-swords',
    accentHex: '#FACC15',
    iconId: 'swords',
  },
  {
    id: 'icon-kpc-orb',
    category: 'avatarIcon',
    name: 'KhusPasChus Core Orb',
    description: 'Pulsing crystalline core of pure 100M Kuhh energy.',
    price: 1,
    currency: 'kpc',
    rarity: 'KPC Mythic',
    token: 'icon-kpc-orb',
    accentHex: '#E879F9',
    iconId: 'kpc-orb',
  },

  // ── 6. AVATAR FRAMES ────────────────────────────────────────────────
  {
    id: 'frame-none',
    category: 'profileFrame',
    name: 'Standard Border',
    description: 'Minimal dark icon border.',
    price: 0,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-frame-none',
    accentHex: '#64748B',
  },
  {
    id: 'frame-neon',
    category: 'profileFrame',
    name: 'Electric Cyan Ring',
    description: 'Glowing cyan border around your profile icon.',
    price: 550,
    currency: 'kuhh',
    rarity: 'Common',
    token: 'kpsi-frame-neon',
    accentHex: '#38BDF8',
  },
  {
    id: 'frame-gold',
    category: 'profileFrame',
    name: 'Royal Gold Crest',
    description: '24K gold halo around your emblem everywhere.',
    price: 1_900,
    currency: 'kuhh',
    rarity: 'Epic',
    token: 'kpsi-frame-gold',
    accentHex: '#FACC15',
  },
  {
    id: 'frame-inferno',
    category: 'profileFrame',
    name: 'Saffron Phoenix Ring',
    description: 'Blazing orange-red ring pulsing behind your icon.',
    price: 4_200,
    currency: 'kuhh',
    rarity: 'Legendary',
    token: 'kpsi-frame-inferno',
    accentHex: '#FF6B00',
  },
  {
    id: 'frame-party-duo',
    category: 'profileFrame',
    name: 'Party Duo Halo',
    description: 'Dual Cyan + Pink co-op energy ring for 2-player squad legends.',
    price: 1_500,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-frame-party-duo',
    accentHex: '#F472B6',
  },
  {
    id: 'color-cyber-lime',
    category: 'nameColor',
    name: 'Cyber Lime Volt',
    description: 'Radioactive arcade lime-to-cyan nameplate tint.',
    price: 1_100,
    currency: 'kuhh',
    rarity: 'Rare',
    token: 'kpsi-color-cyber-lime',
    accentHex: '#84CC16',
  },
  {
    id: 'frame-kpc-prism',
    category: 'profileFrame',
    name: 'KPC Eternal Prism',
    description: 'Spinning rainbow crystal halo around your icon.',
    price: 1,
    currency: 'kpc',
    rarity: 'KPC Mythic',
    token: 'kpsi-frame-kpc-prism',
    accentHex: '#E879F9',
  },
];

const DEFAULT_UNLOCKED_IDS = [
  'color-default',
  'anim-none',
  'theme-default',
  'bg-default',
  'frame-none',
];

const PRIVATE_SALT_TOKENS = ['kpsi', '9917', 'khuspaschus', 'anti_tamper'];

function computeShopSignature(
  playerId: string,
  spentKuhh: number,
  spentKpc: number,
  unlockedIds: string[],
): string {
  const payload = `${PRIVATE_SALT_TOKENS.join(':')}|${playerId}|${spentKuhh}|${spentKpc}|${[...unlockedIds].sort().join(',')}`;
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

// Private module closure mirror so DevTools edits mid-session are caught
const memoryShopMirror = new Map<string, PlayerShopState>();

export function createDefaultShopState(baseEmblem: EmblemId = 'compass'): PlayerShopState {
  return {
    spentKuhh: 0,
    spentKpc: 0,
    kpcPoints: 0,
    unlockedIds: [...DEFAULT_UNLOCKED_IDS],
    equipped: {
      nameColor: 'color-default',
      nameAnim: 'anim-none',
      appTheme: 'theme-default',
      profileBg: 'bg-default',
      avatarIcon: baseEmblem,
      profileFrame: 'frame-none',
    },
  };
}

function getStorageKey(playerId: string | null | undefined): string {
  return `kpsi_shop_state_v2_${playerId || 'guest'}`;
}

export function loadPlayerShopState(
  playerId: string | null | undefined,
  fallbackEmblem: EmblemId = 'compass',
): PlayerShopState {
  const pid = playerId || 'guest';
  const mem = memoryShopMirror.get(pid);
  if (mem) return mem;

  const def = createDefaultShopState(fallbackEmblem);
  try {
    const raw = localStorage.getItem(getStorageKey(playerId));
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<PlayerShopState>;
    const spentKuhh = Math.max(0, Math.floor(Number(parsed.spentKuhh || 0)));
    const spentKpc = Math.max(0, Math.floor(Number(parsed.spentKpc || 0)));
    const unlockedIds = Array.from(
      new Set([
        ...DEFAULT_UNLOCKED_IDS,
        ...(Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds.filter((x): x is string => typeof x === 'string') : []),
      ]),
    );

    // Integrity verification: if signature present and mismatched, reject forged local edits
    const expectedSig = computeShopSignature(pid, spentKuhh, spentKpc, unlockedIds);
    if (parsed.sig && parsed.sig !== expectedSig) {
      return def;
    }

    const loaded: PlayerShopState = {
      spentKuhh,
      spentKpc,
      kpcPoints: 0, // Authoritative KPC always comes from Firestore player.kpcPoints
      unlockedIds,
      equipped: {
        nameColor: parsed.equipped?.nameColor || def.equipped.nameColor,
        nameAnim: parsed.equipped?.nameAnim || def.equipped.nameAnim,
        appTheme: parsed.equipped?.appTheme || def.equipped.appTheme,
        profileBg: parsed.equipped?.profileBg || def.equipped.profileBg,
        avatarIcon: (parsed.equipped?.avatarIcon as ProfileIconId) || fallbackEmblem,
        profileFrame: parsed.equipped?.profileFrame || def.equipped.profileFrame,
      },
      sig: expectedSig,
    };
    memoryShopMirror.set(pid, loaded);
    return loaded;
  } catch {
    return def;
  }
}

export function savePlayerShopState(
  playerId: string | null | undefined,
  state: PlayerShopState,
): void {
  const pid = playerId || 'guest';
  const safeSpentKuhh = Math.max(0, Math.floor(Number(state.spentKuhh || 0)));
  const safeSpentKpc = Math.max(0, Math.floor(Number(state.spentKpc || 0)));
  const safeUnlocked = Array.from(new Set([...DEFAULT_UNLOCKED_IDS, ...state.unlockedIds]));
  const sig = computeShopSignature(pid, safeSpentKuhh, safeSpentKpc, safeUnlocked);
  const secured: PlayerShopState = {
    ...state,
    spentKuhh: safeSpentKuhh,
    spentKpc: safeSpentKpc,
    unlockedIds: safeUnlocked,
    sig,
  };
  memoryShopMirror.set(pid, secured);
  try {
    localStorage.setItem(getStorageKey(playerId), JSON.stringify(secured));
  } catch {
    // ignore storage errors
  }
}

export function getAvailableKuhh(
  player: PlayerProfile | null,
  shopState: PlayerShopState,
): number {
  if (!player) return 0;
  return Math.max(0, player.totalKuhhPoints - shopState.spentKuhh);
}

export function getAvailableKpc(
  player: PlayerProfile | null,
  shopState: PlayerShopState,
): number {
  if (!player) return 0;
  return Math.max(0, (player.kpcPoints || 0) - shopState.spentKpc);
}

export function isFreeIcon(iconId: ProfileIconId): boolean {
  return FREE_ICON_OPTIONS.some((o) => o.id === iconId);
}

export function isIconUnlocked(iconId: ProfileIconId, shopState: PlayerShopState): boolean {
  if (isFreeIcon(iconId)) return true;
  const item = SHOP_ITEMS.find((i) => i.category === 'avatarIcon' && i.iconId === iconId);
  return item ? shopState.unlockedIds.includes(item.id) : false;
}

export function mapIconToFirestoreEmblem(iconId: ProfileIconId): EmblemId {
  switch (iconId) {
    case 'crown':
    case 'swords':
    case 'gem':
      return 'crown';
    case 'flame':
    case 'lotus':
    case 'rocket':
    case 'zap':
    case 'kpc-orb':
      return 'flame';
    case 'mountain':
    case 'dumbbell':
    case 'skull':
      return 'mountain';
    case 'leaf':
    case 'coffee':
      return 'leaf';
    case 'wheel':
    case 'gamepad':
    case 'code':
      return 'wheel';
    case 'compass':
    case 'sparkles':
    case 'ghost':
    default:
      return 'compass';
  }
}

export function getItemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

export function getEquippedAppThemeToken(shopState: PlayerShopState): string {
  return getItemById(shopState.equipped.appTheme)?.token || 'default';
}

export function getEquippedProfileBgToken(shopState: PlayerShopState): string {
  return getItemById(shopState.equipped.profileBg)?.token || 'kpsi-pbg-default';
}

export function getEquippedFrameToken(shopState: PlayerShopState): string {
  return getItemById(shopState.equipped.profileFrame)?.token || 'kpsi-frame-none';
}

export interface PublicCosmetics {
  nameColor: string;
  nameAnim: string;
  avatarIcon: ProfileIconId;
  profileFrame: string;
}

export function resolvePublicCosmetics(
  player?: {
    emblem?: EmblemId;
    nameColor?: string;
    nameAnim?: string;
    avatarIcon?: string;
    profileFrame?: string;
  } | null,
  localShopState?: PlayerShopState | null,
): PublicCosmetics {
  return {
    nameColor: player?.nameColor || localShopState?.equipped.nameColor || 'color-default',
    nameAnim: player?.nameAnim || localShopState?.equipped.nameAnim || 'anim-none',
    avatarIcon:
      (player?.avatarIcon as ProfileIconId | undefined) ||
      localShopState?.equipped.avatarIcon ||
      player?.emblem ||
      'compass',
    profileFrame: player?.profileFrame || localShopState?.equipped.profileFrame || 'frame-none',
  };
}

export function getCosmeticNameClasses(
  nameColor?: string,
  nameAnim?: string,
): string {
  const colorToken = getItemById(nameColor || 'color-default')?.token || 'kpsi-color-default';
  const animToken = getItemById(nameAnim || 'anim-none')?.token || 'kpsi-anim-none';
  return `kpsi-styled-name ${colorToken} ${animToken}`;
}

export function getFrameTokenById(frameId?: string): string {
  return getItemById(frameId || 'frame-none')?.token || 'kpsi-frame-none';
}

export function getEquippedNameClasses(shopState: PlayerShopState): string {
  return getCosmeticNameClasses(shopState.equipped.nameColor, shopState.equipped.nameAnim);
}
