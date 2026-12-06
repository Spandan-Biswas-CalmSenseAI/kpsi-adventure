export type GameId =
  | 'kelu-adventure'
  | 'sachins-drive'
  | 'hanish-trees'
  | 'atharva-mendhak'
  | 'rudra-maid'
  | 'modi-chaiwala'
  | 'vivek-exercise'
  | 'tanishq-andhbhakt'
  | 'spandan-coder';

export interface RunResult {
  gameId: GameId;
  rawScore: number;
  kuhhPoints: number;
  summaryMetric: string;
  breakdown: { label: string; value: string }[];
  metrics?: Record<string, number>;
}

export interface MarkingScheme {
  gameId: GameId;
  formulaHeadline: string;
  rules: string[];
  computeKuhhPoints: (metrics: Record<string, number>) => number;
}

function toSafeNonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(value));
}

export const MARKING_SCHEMES: Record<GameId, MarkingScheme> = {
  'kelu-adventure': {
    gameId: 'kelu-adventure',
    formulaHeadline: '10 Kuhh Points per Kelu banana + Combo & Distance Bonus',
    rules: [
      'Each Kelu banana collected awards 10 base Kuhh Points.',
      'Chaining Kelu bananas without missing builds a combo bonus (+6 Kuhh Points per max combo step).',
      'Surviving deeper across the canopy grants 2 Kuhh Points per 10 meters traveled.',
      'Triggering a Golden Peel Dash awards +25 bonus Kuhh Points.',
    ],
    computeKuhhPoints: ({ bananas = 0, maxCombo = 0, distanceMeters = 0, dashes = 0 }) => {
      const total =
        bananas * 10 + maxCombo * 6 + Math.floor(distanceMeters / 10) * 2 + dashes * 25;
      return toSafeNonNegativeInt(total);
    },
  },
  'sachins-drive': {
    gameId: 'sachins-drive',
    formulaHeadline: '1 Kuhh Point per 2 km driven + City Checkpoints & Chai Boosts',
    rules: [
      'Every 2 km driven on the Raipur to Chandigarh highway earns 1 Kuhh Point.',
      'Reaching each highway city checkpoint awards +75 Kuhh Points.',
      'Reaching Chandigarh Sector 17 (1,420 km) grants a +350 Kuhh Points arrival bonus.',
      'Near-miss overtakes (+8 Kuhh) and roadside Dhaba Chai pickups (+15 Kuhh) stack extra points.',
    ],
    computeKuhhPoints: ({
      distanceKm = 0,
      checkpoints = 0,
      nearMisses = 0,
      chaiBoosts = 0,
      reachedChandigarh = 0,
    }) => {
      const total =
        Math.floor(distanceKm / 2) +
        checkpoints * 75 +
        nearMisses * 8 +
        chaiBoosts * 15 +
        (reachedChandigarh > 0 ? 350 : 0);
      return toSafeNonNegativeInt(total);
    },
  },
  'hanish-trees': {
    gameId: 'hanish-trees',
    formulaHeadline: '20 Kuhh Points per Hanish Bloom + Grove Growth & Beetle Saves',
    rules: [
      'Growing a Hanish tree to Full Bloom and harvesting awards 20 base Kuhh Points.',
      'Scream combos multiply bloom harvests (+12 Kuhh Points per max Hanish chain).',
      'Swatting incoming Atharva bats awards +10 Kuhh Points each.',
      'Keeping Hanish trees standing past each wave awards +40 Grove Bonus Kuhh Points.',
    ],
    computeKuhhPoints: ({ blooms = 0, maxCombo = 0, beetlesSwatted = 0, wavesCleared = 0 }) => {
      const total =
        blooms * 20 + maxCombo * 12 + beetlesSwatted * 10 + wavesCleared * 40;
      return toSafeNonNegativeInt(total);
    },
  },
  'atharva-mendhak': {
    gameId: 'atharva-mendhak',
    formulaHeadline: '12 Kuhh per Bug Snatched + Lily Pads & Dragonfly Combos',
    rules: [
      'Each buzzing pond fly snatched by Atharva earns 12 base Kuhh Points.',
      'Catching sparkling golden dragonflies grants +25 bonus Kuhh Points each.',
      'Leaping across floating lily pads awards +5 Kuhh Points per pad climbed.',
      'Chaining bug snatches adds +10 Kuhh Points per max combo step.',
    ],
    computeKuhhPoints: ({ bugs = 0, dragonflies = 0, padsCleared = 0, maxCombo = 0 }) => {
      const total = bugs * 12 + dragonflies * 25 + padsCleared * 5 + maxCombo * 10;
      return toSafeNonNegativeInt(total);
    },
  },
  'rudra-maid': {
    gameId: 'rudra-maid',
    formulaHeadline: 'Cafe Tips Earned + VIP Bell Orders, Upgrades & Nyaa Fevers',
    rules: [
      'Every 25 Cafe Tips clicked or auto-earned awards 1 Kuhh Point.',
      'Serving Golden Cat-Bell VIP orders grants +35 bonus Kuhh Points each.',
      'Triggering Nyaa Fever Overdrive awards +45 Kuhh Points per fever.',
      'Investing in maid cafe upgrades adds +16 Kuhh Points per upgrade bought.',
    ],
    computeKuhhPoints: ({ tips = 0, vipServed = 0, upgradesBought = 0, fevers = 0 }) => {
      const total =
        Math.floor(tips / 25) + vipServed * 35 + upgradesBought * 16 + fevers * 45;
      return toSafeNonNegativeInt(total);
    },
  },
  'modi-chaiwala': {
    gameId: 'modi-chaiwala',
    formulaHeadline: '16 Kuhh per Chai Served + Masala Specials & Sewage Bio-Gas Mastery',
    rules: [
      'Every piping-hot kulhad chai served earns 16 base Kuhh Points.',
      'Serving spiced Adrak Masala & VIP chai orders awards +22 bonus Kuhh Points each.',
      'Clearing sewage bio-gas pipe clogs awards +30 bonus Kuhh Points each.',
      'Maintaining a streak adds +12 Kuhh per max combo and +35 per rush wave cleared.',
    ],
    computeKuhhPoints: ({
      cupsServed = 0,
      masalaSpecials = 0,
      maxCombo = 0,
      clogsCleared = 0,
      rushWaves = 0,
    }) => {
      const total =
        cupsServed * 16 +
        masalaSpecials * 22 +
        maxCombo * 12 +
        clogsCleared * 30 +
        rushWaves * 35;
      return toSafeNonNegativeInt(total);
    },
  },
  'vivek-exercise': {
    gameId: 'vivek-exercise',
    formulaHeadline: '16 Kuhh per Gym Rep/Obstacle + 100m Gym Laps, Whey & Max Streak',
    rules: [
      'Every obstacle cleared or Golden Dumbbell grabbed with Vivek earns 16 Kuhh Points.',
      'Completing each 100m neon gym lap awards +45 Set Bonus Kuhh Points.',
      'Snatching floating Whey Shakes grants +25 bonus Kuhh Points and +1 Heart.',
      'Chaining clean dodges & pickups adds +12 Kuhh Points per max streak.',
    ],
    computeKuhhPoints: ({
      reps = 0,
      setsCompleted = 0,
      wheyCaught = 0,
      maxCombo = 0,
    }) => {
      const total =
        reps * 16 +
        setsCompleted * 45 +
        wheyCaught * 25 +
        maxCombo * 12;
      return toSafeNonNegativeInt(total);
    },
  },
  'tanishq-andhbhakt': {
    gameId: 'tanishq-andhbhakt',
    formulaHeadline: '12 Kuhh per Orange Lotus + Parade Fans, Cloud Blasts & Supernovas',
    rules: [
      'Every Orange Lotus collected while surfing earns 12 base Kuhh Points (Golden = 3x!).',
      'Recruiting cheering Rally Fans via Megaphones adds +5 Kuhh Points per fan.',
      'Vaporizing Storm Clouds in Saffron Supernova awards +25 bonus Kuhh Points each.',
      'Triggering Saffron Supernovas adds +50 Kuhh Points plus +8 per max combo.',
    ],
    computeKuhhPoints: ({
      targetsLit = 0,
      bounces = 0,
      powerups = 0,
      wavesCleared = 0,
      maxCombo = 0,
    }) => {
      const total =
        targetsLit * 12 +
        bounces * 5 +
        powerups * 25 +
        wavesCleared * 50 +
        maxCombo * 8;
      return toSafeNonNegativeInt(total);
    },
  },
  'spandan-coder': {
    gameId: 'spandan-coder',
    formulaHeadline: '20 Kuhh per Code Packet + Glitch Bugs Zapped & Live App Releases',
    rules: [
      'Every Golden Code Packet compiled for Spandan earns 20 Kuhh Points.',
      'Zapping crawling Glitch Bugs & 3-HP Boss Outages awards +24 Kuhh Points each.',
      'Launching a new app version (v1.0 to IPO!) awards +55 Kuhh Points each.',
      'Keeping a clean 3AM streak adds +12 Kuhh Points per max combo.',
    ],
    computeKuhhPoints: ({
      tasksSolved = 0,
      bugsFixed = 0,
      deploys = 0,
      maxCombo = 0,
    }) => {
      const total =
        tasksSolved * 20 +
        bugsFixed * 24 +
        deploys * 55 +
        maxCombo * 12;
      return toSafeNonNegativeInt(total);
    },
  },
};
