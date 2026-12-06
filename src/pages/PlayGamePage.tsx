import { GameShell, type GameCanvasProps } from '../components/GameShell';
import { getGameById } from '../games/registry';
import type { GameId } from '../games/markingSchemes';
import { KeluAdventureGame } from '../games/kelu-adventure/KeluAdventureGame';
import { SachinsDriveGame } from '../games/sachins-drive/SachinsDriveGame';
import { HanishTreesGame } from '../games/hanish-trees/HanishTreesGame';
import { AtharvaMendhakGame } from '../games/atharva-mendhak/AtharvaMendhakGame';
import { RudraMaidGame } from '../games/rudra-maid/RudraMaidGame';
import { ModiChaiwalaGame } from '../games/modi-chaiwala/ModiChaiwalaGame';
import { VivekExerciseGame } from '../games/vivek-exercise/VivekExerciseGame';
import { TanishqAndhbhaktGame } from '../games/tanishq-andhbhakt/TanishqAndhbhaktGame';
import { SpandanCoderGame } from '../games/spandan-coder/SpandanCoderGame';
import type { PlayerProfile } from '../lib/leaderboardService';
import type { QualityTier } from '../lib/quality';
import type { MultiplayerBridge } from '../lib/partyService';

interface PlayGamePageProps {
  gameId: GameId;
  player: PlayerProfile | null;
  quality: QualityTier;
  multiplayer?: MultiplayerBridge;
  onQualityChange: (tier: QualityTier) => void;
  onExit: () => void;
  onLeaveParty?: () => void;
  onOpenLeaderboard: () => void;
  onPlayerUpdated: (profile: PlayerProfile) => void;
}

export function PlayGamePage({
  gameId,
  player,
  quality,
  multiplayer,
  onQualityChange,
  onExit,
  onLeaveParty,
  onOpenLeaderboard,
  onPlayerUpdated,
}: PlayGamePageProps) {
  const game = getGameById(gameId);

  if (!game) {
    return (
      <div className="min-h-screen bg-[#0B111C] flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Game Not Found</h1>
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl bg-[#F5B73B] text-[#0B111C] font-bold text-sm cursor-pointer"
          >
            Return to Basecamp
          </button>
        </div>
      </div>
    );
  }

  const renderGameCanvas = (props: GameCanvasProps) => {
    switch (game.id) {
      case 'kelu-adventure':
        return <KeluAdventureGame {...props} />;
      case 'sachins-drive':
        return <SachinsDriveGame {...props} />;
      case 'hanish-trees':
        return <HanishTreesGame {...props} />;
      case 'atharva-mendhak':
        return <AtharvaMendhakGame {...props} />;
      case 'rudra-maid':
        return <RudraMaidGame {...props} />;
      case 'modi-chaiwala':
        return <ModiChaiwalaGame {...props} />;
      case 'vivek-exercise':
        return <VivekExerciseGame {...props} />;
      case 'tanishq-andhbhakt':
        return <TanishqAndhbhaktGame {...props} />;
      case 'spandan-coder':
        return <SpandanCoderGame {...props} />;
    }
  };

  return (
    <GameShell
      game={game}
      player={player}
      quality={quality}
      multiplayer={multiplayer}
      onQualityChange={onQualityChange}
      onExit={onExit}
      onLeaveParty={onLeaveParty}
      onOpenLeaderboard={onOpenLeaderboard}
      onPlayerUpdated={onPlayerUpdated}
      renderGame={renderGameCanvas}
    />
  );
}
