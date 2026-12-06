export type QualityTier = 'potato' | 'low' | 'medium' | 'high' | 'xhigh';

export interface QualityConfig {
  id: QualityTier;
  label: string;
  description: string;
  maxDpr: number;
  particleScale: number;
  enableGlow: boolean;
  enableExtraParallax: boolean;
  enableTrails: boolean;
  enableWeather: boolean;
}

export const QUALITY_TIERS: QualityConfig[] = [
  {
    id: 'potato',
    label: 'Potato',
    description: 'Ultra-light flat visuals, zero particles, blurs, or animations for max FPS.',
    maxDpr: 0.65,
    particleScale: 0,
    enableGlow: false,
    enableExtraParallax: false,
    enableTrails: false,
    enableWeather: false,
  },
  {
    id: 'low',
    label: 'Low',
    description: 'Crisp core visuals with minimal particles and no glow effects.',
    maxDpr: 1.0,
    particleScale: 0.25,
    enableGlow: false,
    enableExtraParallax: false,
    enableTrails: false,
    enableWeather: false,
  },
  {
    id: 'medium',
    label: 'Medium',
    description: 'Balanced desktop and mobile performance with smooth parallax.',
    maxDpr: 1.25,
    particleScale: 0.6,
    enableGlow: false,
    enableExtraParallax: true,
    enableTrails: true,
    enableWeather: false,
  },
  {
    id: 'high',
    label: 'High',
    description: 'Sharp retina rendering, full particles, trails, and lighting.',
    maxDpr: 1.75,
    particleScale: 1.0,
    enableGlow: true,
    enableExtraParallax: true,
    enableTrails: true,
    enableWeather: true,
  },
  {
    id: 'xhigh',
    label: 'XHigh',
    description: 'Maximum resolution, lush particle bursts, and atmospheric effects.',
    maxDpr: 2.0,
    particleScale: 1.5,
    enableGlow: true,
    enableExtraParallax: true,
    enableTrails: true,
    enableWeather: true,
  },
];

const STORAGE_KEY = 'kpsi_adventure_quality_tier';

export function getSavedQualityTier(): QualityTier {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'potato' || raw === 'low' || raw === 'medium' || raw === 'high' || raw === 'xhigh') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  // Auto-select smooth default for mobile vs desktop
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return 'medium';
  }
  return 'high';
}

export function saveQualityTier(tier: QualityTier): void {
  try {
    localStorage.setItem(STORAGE_KEY, tier);
  } catch {
    // Ignore storage errors
  }
}

export function getQualityConfig(tier: QualityTier): QualityConfig {
  return QUALITY_TIERS.find((q) => q.id === tier) ?? QUALITY_TIERS[2];
}
