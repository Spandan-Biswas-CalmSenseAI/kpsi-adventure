import {
  Code2,
  Coffee,
  Compass,
  Crown,
  Dumbbell,
  Flame,
  Gamepad2,
  Gem,
  Ghost,
  Mountain,
  Navigation,
  Rocket,
  Skull,
  Sparkles,
  Sprout,
  Swords,
  Zap,
} from 'lucide-react';
import type { ProfileIconId } from '../lib/shopCatalog';

interface EmblemIconProps {
  emblem: ProfileIconId;
  className?: string;
}

export function EmblemIcon({ emblem, className = 'w-4 h-4' }: EmblemIconProps) {
  switch (emblem) {
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'mountain':
      return <Mountain className={className} aria-hidden="true" />;
    case 'leaf':
      return <Sprout className={className} aria-hidden="true" />;
    case 'wheel':
      return <Navigation className={className} aria-hidden="true" />;
    case 'gamepad':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'rocket':
      return <Rocket className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'ghost':
      return <Ghost className={className} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={className} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'dumbbell':
      return <Dumbbell className={className} aria-hidden="true" />;
    case 'skull':
      return <Skull className={className} aria-hidden="true" />;
    case 'gem':
      return <Gem className={className} aria-hidden="true" />;
    case 'swords':
      return <Swords className={className} aria-hidden="true" />;
    case 'lotus':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none">
          <path
            d="M32 6C24 18 22 30 32 41C42 30 40 18 32 6Z"
            fill="#FF7A18"
            stroke="#0A0A0A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 41C21 36 16 25 18 11C25 18 28 29 32 41Z"
            fill="#FF8C24"
            stroke="#0A0A0A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 41C43 36 48 25 46 11C39 18 36 29 32 41Z"
            fill="#FF8C24"
            stroke="#0A0A0A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M31 41C16 40 8 28 6 14C15 19 22 30 31 41Z"
            fill="#FF9E44"
            stroke="#0A0A0A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M33 41C48 40 56 28 58 14C49 19 42 30 33 41Z"
            fill="#FF9E44"
            stroke="#0A0A0A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M16 47C22 41 28 41 32 49C36 41 42 41 48 47C42 52 22 52 16 47Z"
            fill="#22C55E"
            stroke="#0A0A0A"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M30 50C29 55 26 57 22 57M34 50C35 55 38 57 42 57" stroke="#0A0A0A" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'kpc-orb':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none">
          <defs>
            <linearGradient id="kpcOrbGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FACC15" />
              <stop offset="50%" stopColor="#E879F9" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <polygon points="32,4 56,22 48,54 16,54 8,22" fill="url(#kpcOrbGrad)" stroke="#FFFFFF" strokeWidth="3" />
          <polygon points="32,14 44,25 39,44 25,44 20,25" fill="rgba(255,255,255,0.28)" />
        </svg>
      );
    case 'compass':
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
}
