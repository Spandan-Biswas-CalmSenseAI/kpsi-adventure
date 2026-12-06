import type { GameId } from './markingSchemes';

export type PlayerBestFieldKey =
  | 'bestKelu'
  | 'bestSachin'
  | 'bestHanish'
  | 'bestAtharva'
  | 'bestRudra'
  | 'bestModi'
  | 'bestVivek'
  | 'bestTanishq'
  | 'bestSpandan';

export interface GameLorePrologue {
  eyebrow: string;
  heading: string;
  paragraphs: string[];
  ctaLabel: string;
}

export interface GameCatalogEntry {
  id: GameId;
  title: string;
  genre: string;
  tagline: string;
  shortDescription: string;
  coverImage: string;
  pcControls: string;
  mobileControls: string;
  accentHex: string;
  bestFieldKey: PlayerBestFieldKey;
  lore?: GameLorePrologue;
}

// Central KPSI Adventure Game Registry.
// Add new playable games here to automatically register them across Basecamp, Leaderboard, and Scoring Rules.
export const GAME_REGISTRY: GameCatalogEntry[] = [
  {
    id: 'kelu-adventure',
    title: 'Kelu Adventure',
    genre: 'Flat Jungle Runner',
    tagline: 'Play as Kelu chasing golden bananas along a smooth jungle trail.',
    shortDescription:
      'Run as Kelu across a flat, sunlit jungle trail with no tricky platforms or pits. Chase golden bananas, hop gentle obstacles, and dash to big combos.',
    coverImage: '/src/assets/images/kelu_realistic_jungle_1796407654390.jpg',
    pcControls: 'Space / W / Up Hop · Shift / D Dash · P Pause',
    mobileControls: 'Tap Left or JUMP Hop · Tap Right or DASH Dash',
    accentHex: '#FACC15',
    bestFieldKey: 'bestKelu',
  },
  {
    id: 'sachins-drive',
    title: "Sachin's Drive",
    genre: 'Fantasy Highway Drive',
    tagline: 'Drive Sachin 1,420 km to Chandigarh, then race infinitely to random world cities.',
    shortDescription:
      'Take the wheel of Sachin through twilight aurora highways. Your car speeds up every 40 km forever—reach Chandigarh and keep driving to random cities worldwide.',
    coverImage: '/src/assets/images/sachin_fantasy_highway_1796407631637.jpg',
    pcControls: 'A / D or Left / Right Steer · W / Space Turbo · H Horn',
    mobileControls: 'Drag Road or Tap Arrows Steer · Turbo & Horn Buttons',
    accentHex: '#FB923C',
    bestFieldKey: 'bestSachin',
    lore: {
      eyebrow: 'Prologue · Raipur to Chandigarh (1,420 km)',
      heading: 'A Promise Across 1,420 Kilometers',
      paragraphs: [
        'Years ago, someone dear to Sachin left Raipur without a goodbye, carrying a piece of every sunset they once watched together. Tonight, a single postcard arrived with no return address—only a hand-drawn map of Chandigarh under northern stars and three words: "Meet me before dawn."',
        'Sachin turns the key. The highway ahead shimmers between real asphalt and dreamlike twilight, lit by emerald auroras and drifting fireflies. Every 10 km, the engine awakens faster as old memories pull the car closer to the reunion waiting at Sector 17.',
      ],
      ctaLabel: "Start Sachin's Engine",
    },
  },
  {
    id: 'hanish-trees',
    title: 'Hanish Trees',
    genre: 'Twilight Grove Defense',
    tagline: 'Grow 5 Hanish trees, swat faster Atharva bats each wave, and bloom.',
    shortDescription:
      'Protect five glowing Hanish trees against Atharva bats that fly faster every wave. Beat the wave countdown timer, harvest golden blooms, and cheer Huh-ni-sh!',
    coverImage: '/src/assets/images/hanish_twilight_grove_1796407631083.jpg',
    pcControls: 'Click / Tap Orbs, Atharva Bats & Blooming Hanish · Keys 1–5 Harvest',
    mobileControls: 'Tap Orbs, Atharva Bats & Blooming Hanish Trees',
    accentHex: '#34D399',
    bestFieldKey: 'bestHanish',
  },
  {
    id: 'atharva-mendhak',
    title: 'Atharva Mendhak',
    genre: 'Monsoon Pond Hopper',
    tagline: 'Leap across lotus pads as Atharva the frog and whip your tongue at golden dragonflies.',
    shortDescription:
      'Jump lily pad to lily pad across a rising monsoon lagoon as Atharva! Whip out your elastic tongue to snatch flies & golden dragonflies, dodge spiky wasps, and trigger Ribbit Fever.',
    coverImage: '/src/assets/images/atharva_mendhak_pond_1796412966404.svg',
    pcControls: 'A / D or Arrows Leap Pads · Click Bug or Space Tongue Lash',
    mobileControls: 'Tap Any Lily Pad to Leap · Tap Bugs to Snatch · Thumb Pad Below',
    accentHex: '#84CC16',
    bestFieldKey: 'bestAtharva',
  },
  {
    id: 'rudra-maid',
    title: 'Rudra Maid',
    genre: 'Cat-Ear Cafe Clicker',
    tagline: 'Tap Rudra in his cat-ear maid outfit, buy cafe upgrades, and trigger Nyaa Fever!',
    shortDescription:
      'Run a high-speed 75-second maid cafe rush with Rudra! Tap fast to bounce his cat ears and rack up tips, snag Golden Cat-Bell VIP orders, and stack upgrades for x4 Nyaa Fever.',
    coverImage: '/src/assets/images/rudra_maid_cafe_1796412967780.jpg',
    pcControls: 'Click Rudra or Space Tap · Click VIP Bells · Keys 1–4 Buy Upgrades',
    mobileControls: 'Multi-Tap Rudra & VIP Bells · Tap Bottom Upgrade Tray',
    accentHex: '#F472B6',
    bestFieldKey: 'bestRudra',
  },
  {
    id: 'modi-chaiwala',
    title: 'Modi Chaiwala',
    genre: 'Sewage-Gas Chai Tapri',
    tagline: 'Serve piping-hot masala chai on a bustling street powered by underground sewage bio-gas!',
    shortDescription:
      'Step behind the brass kettle as Modi! Pump bubbling green bio-gas from the street manhole into the sweet spot, clear pipe clogs, garnish Adrak Masala, and pour high-arc kulhad chai before customers walk.',
    coverImage: '/src/assets/images/modi_chaiwala_stall_1796412967824.jpg',
    pcControls: 'Space Pump Sewage Gas · W Brew · E Masala · Click Customer or 1–3 Serve',
    mobileControls: 'Tap Customers & Clogs Directly · Pump, Brew & Masala Buttons',
    accentHex: '#F59E0B',
    bestFieldKey: 'bestModi',
  },
  {
    id: 'vivek-exercise',
    title: 'Vivek Exercise',
    genre: '4-Way Gym Boxing Arena',
    tagline: 'Stand in the neon gym ring with Vivek and smash punchbags, kettlebells & the Titan Boss Bag!',
    shortDescription:
      'Hold the center ring with Vivek! Punch incoming Punchbags, Kettlebells & Golden Dumbbells across 4 directional lanes, weave past red Cheat Samosas, chug Whey Shakes, and KO the Titan Boss Bag.',
    coverImage: '/src/assets/images/vivek_exercise_cover_ai.jpg',
    pcControls: 'WASD / Arrows Smash 4 Lanes · Space Smart Strike · Click Quadrant',
    mobileControls: 'Tap Any Lane / Pad Around Vivek · Mash Screen in Beast Mode',
    accentHex: '#22D3EE',
    bestFieldKey: 'bestVivek',
  },
  {
    id: 'tanishq-andhbhakt',
    title: 'Tanishq Andhbhakt',
    genre: 'Jetpack-Lotus Sky Rally',
    tagline: 'Surf the twilight sky atop a giant Orange Lotus and build Tanishq’s rally crowd!',
    shortDescription:
      'Ride a giant glowing 5-petal Orange Lotus with Tanishq! Hold to soar, collect raining Orange & Golden Lotuses, grab Megaphones to recruit cheering parade fans, and trigger Saffron Supernova.',
    coverImage: '/src/assets/images/tanishq_andhbhakt_cover_ai.jpg',
    pcControls: 'Hold Space / W / Up / Click to Surf Up · Release to Swoop',
    mobileControls: 'Press & Hold Anywhere to Soar Up · Release to Swoop',
    accentHex: '#FF6B00',
    bestFieldKey: 'bestTanishq',
  },
  {
    id: 'spandan-coder',
    title: 'Spandan Coder',
    genre: '3AM Bug-Squash Defense',
    tagline: 'Zap scurrying Glitch Bugs, crack Armored Outages, and ship Spandan’s app to IPO!',
    shortDescription:
      'Defend Spandan’s 3:00 AM dual-monitor desk! Tap scurrying 404 & NullPtr Glitch Bugs, crack 3-HP Boss Outages, grab Code Orbs & Coffee for 3AM Flow, and launch live releases from v1.0 to IPO.',
    coverImage: '/src/assets/images/spandan_coder_cover_ai.jpg',
    pcControls: 'Click Bugs, Code Orbs & Coffee · Space AI Zap Pulse',
    mobileControls: 'Tap Bugs, Code Orbs & Coffee Directly · Tap AI ZAP Button',
    accentHex: '#A855F7',
    bestFieldKey: 'bestSpandan',
  },
];

export function getGameById(id: string): GameCatalogEntry | undefined {
  return GAME_REGISTRY.find((g) => g.id === id);
}
