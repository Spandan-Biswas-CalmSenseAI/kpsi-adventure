import type { PlayerShopState } from '../lib/shopCatalog';
import { getCosmeticNameClasses, getEquippedNameClasses } from '../lib/shopCatalog';

interface StyledPlayerNameProps {
  name: string;
  shopState?: PlayerShopState | null;
  nameColor?: string;
  nameAnim?: string;
  className?: string;
}

export function StyledPlayerName({
  name,
  shopState,
  nameColor,
  nameAnim,
  className = '',
}: StyledPlayerNameProps) {
  const tokenClasses =
    nameColor || nameAnim
      ? getCosmeticNameClasses(nameColor, nameAnim)
      : shopState
        ? getEquippedNameClasses(shopState)
        : '';
  return <span className={`inline-block ${tokenClasses} ${className}`}>{name}</span>;
}
