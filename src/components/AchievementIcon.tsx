import {
  Award,
  Bug,
  Car,
  Code2,
  Coffee,
  Compass,
  Crown,
  Dumbbell,
  Flag,
  Flame,
  Flower2,
  Gauge,
  Gem,
  Leaf,
  MapPin,
  Medal,
  Mountain,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Sun,
  Target,
  Trees,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import type { AchievementIconId } from '../lib/achievements';

interface AchievementIconProps {
  icon: AchievementIconId;
  className?: string;
}

export function AchievementIcon({ icon, className = 'w-4 h-4' }: AchievementIconProps) {
  switch (icon) {
    case 'flag':
      return <Flag className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'mappin':
      return <MapPin className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'trees':
      return <Trees className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'bug':
      return <Bug className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'medal':
      return <Medal className={className} />;
    case 'mountain':
      return <Mountain className={className} />;
    case 'gauge':
      return <Gauge className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'rocket':
      return <Rocket className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'flower':
      return <Flower2 className={className} />;
    case 'code':
      return <Code2 className={className} />;
  }
}
