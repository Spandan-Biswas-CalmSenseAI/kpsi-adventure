import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNav, type BasecampSection } from './components/TopNav';
import { CallsignModal } from './components/CallsignModal';
import { BasecampAtmosphere } from './components/BasecampAtmosphere';
import { BasecampPage } from './pages/BasecampPage';
import { PlayGamePage } from './pages/PlayGamePage';
import type { GameId } from './games/markingSchemes';
import {
  clearActivePartySession,
  createPartyRoom,
  emptyPartyPlayerState,
  getSavedActivePartySession,
  joinPartyRoom,
  leavePartyRoom,
  P1_COLOR,
  P2_COLOR,
  returnPartyToLobby,
  sendPartyHeartbeat,
  startPartyMatch,
  subscribeToPartyRoom,
  syncPartyPlayerState,
  updatePartyGame,
  type MultiplayerBridge,
  type PartyPlayerState,
  type PartyRole,
  type PartyRoom,
} from './lib/partyService';
import {
  cacheLocalProfile,
  fetchPlayerProfile,
  getCachedLocalProfile,
  getOrCreateLocalPlayerId,
  reconcileSpentKuhhToCloud,
  restoreCachedProfileToCloud,
  savePublicCosmetics,
  subscribeToGlobalLeaderboard,
  type PlayerProfile,
  type ScoreEntry,
} from './lib/leaderboardService';
import {
  getSavedQualityTier,
  saveQualityTier,
  type QualityTier,
} from './lib/quality';
import {
  getEquippedAppThemeToken,
  loadPlayerShopState,
  mapIconToFirestoreEmblem,
  savePlayerShopState,
  type PlayerShopState,
  type ProfileIconId,
} from './lib/shopCatalog';
import type { SideDrawerId } from './components/SideMenuDrawers';

function mapSectionToDrawer(section: BasecampSection): SideDrawerId | null {
  switch (section) {
    case 'chat':
      return 'chat';
    case 'leaderboard':
      return 'leaderboard';
    case 'missions':
      return 'missions';
    case 'self-analysis':
      return 'profile';
    case 'shop':
      return 'shop';
    case 'games':
    default:
      return null;
  }
}

function KpsiAdventureApp() {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [focusedGame, setFocusedGame] = useState<GameId | null>(null);
  const [activeSection, setActiveSection] = useState<BasecampSection>('games');
  const [activeDrawer, setActiveDrawer] = useState<SideDrawerId | null>(null);
  const [pendingScrollSection, setPendingScrollSection] = useState<BasecampSection | null>(null);
  const [player, setPlayer] = useState<PlayerProfile | null>(() => getCachedLocalProfile());
  const [shopState, setShopState] = useState<PlayerShopState>(() => {
    const cached = getCachedLocalProfile();
    return loadPlayerShopState(cached?.playerId, cached?.emblem || 'compass');
  });
  const [callsignModalOpen, setCallsignModalOpen] = useState(false);
  const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);
  const [quality, setQuality] = useState<QualityTier>(() => getSavedQualityTier());

  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  // 2-Player Multiplayer Party state
  const [partyRoom, setPartyRoom] = useState<PartyRoom | null>(null);
  const [partyRole, setPartyRole] = useState<PartyRole | null>(null);
  const [partyNotice, setPartyNotice] = useState<string | null>(null);
  const lastPartyRunKeyRef = useRef<number>(0);
  const localPartyStateRef = useRef<PartyPlayerState>(emptyPartyPlayerState());
  const lastPartySendMsRef = useRef<number>(0);
  const partySendTimerRef = useRef<number | null>(null);
  const partyRoomRef = useRef<PartyRoom | null>(null);
  const partyRoleRef = useRef<PartyRole | null>(null);
  partyRoomRef.current = partyRoom;
  partyRoleRef.current = partyRole;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  useEffect(() => {
    if (activeGame !== null || !pendingScrollSection) return;
    const target = pendingScrollSection;
    const drawer = mapSectionToDrawer(target);
    setActiveDrawer(drawer);
    setPendingScrollSection(null);
  }, [activeGame, pendingScrollSection]);

  const handleNavigateSection = useCallback(
    (section: BasecampSection) => {
      setActiveSection(section);
      if (activeGame !== null) {
        setActiveGame(null);
        setPendingScrollSection(section);
        return;
      }
      setActiveDrawer(mapSectionToDrawer(section));
      if (section === 'games') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeGame],
  );

  // Reliable player persistence: hydrate from cloud, or auto-restore cached local profile so player info is never lost
  useEffect(() => {
    let active = true;
    const cached = getCachedLocalProfile();
    const localId = cached?.playerId || getOrCreateLocalPlayerId();

    fetchPlayerProfile(localId)
      .then(async (cloudProfile) => {
        if (!active) return;
        if (cloudProfile) {
          cacheLocalProfile(cloudProfile);
          setPlayer(cloudProfile);
        } else if (cached) {
          // Re-save cached local player profile to cloud instead of wiping it
          try {
            const restored = await restoreCachedProfileToCloud(cached);
            if (!active) return;
            setPlayer(restored);
          } catch {
            if (!active) return;
            setPlayer(cached);
          }
        } else {
          setPlayer(null);
          setOpenDeleteConfirm(false);
          setCallsignModalOpen(true);
        }
      })
      .catch(() => {
        if (!active) return;
        if (cached) {
          setPlayer(cached);
        } else {
          setOpenDeleteConfirm(false);
          setCallsignModalOpen(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToGlobalLeaderboard(
      (nextPlayers) => {
        setPlayers(nextPlayers);
        setLoadingLeaderboard(false);
        setLeaderboardError(null);
      },
      (nextScores) => {
        setScores(nextScores);
      },
      (errMessage) => {
        setLeaderboardError(errMessage);
        setLoadingLeaderboard(false);
      },
    );
    return unsubscribe;
  }, []);

  // Keep current player's saved profile & localStorage synced whenever cloud leaderboard updates
  useEffect(() => {
    if (!player?.playerId || players.length === 0) return;
    const liveSelf = players.find((p) => p.playerId === player.playerId);
    if (!liveSelf) return;

    if (
      liveSelf.displayName !== player.displayName ||
      liveSelf.emblem !== player.emblem ||
      liveSelf.nameColor !== player.nameColor ||
      liveSelf.nameAnim !== player.nameAnim ||
      liveSelf.avatarIcon !== player.avatarIcon ||
      liveSelf.profileFrame !== player.profileFrame ||
      liveSelf.totalKuhhPoints !== player.totalKuhhPoints ||
      liveSelf.kpcPoints !== player.kpcPoints ||
      liveSelf.gamesPlayed !== player.gamesPlayed ||
      liveSelf.bestKelu !== player.bestKelu ||
      liveSelf.bestSachin !== player.bestSachin ||
      liveSelf.bestHanish !== player.bestHanish ||
      liveSelf.bestAtharva !== player.bestAtharva ||
      liveSelf.bestRudra !== player.bestRudra ||
      liveSelf.bestModi !== player.bestModi ||
      liveSelf.bestVivek !== player.bestVivek ||
      liveSelf.bestTanishq !== player.bestTanishq ||
      liveSelf.bestSpandan !== player.bestSpandan
    ) {
      cacheLocalProfile(liveSelf);
      setPlayer(liveSelf);
    }
  }, [players, player]);

  const handlePlayerUpdated = useCallback((updated: PlayerProfile) => {
    cacheLocalProfile(updated);
    setPlayer(updated);
  }, []);

  useEffect(() => {
    setShopState(loadPlayerShopState(player?.playerId, player?.emblem || 'compass'));
  }, [player?.playerId]);

  // Ensure equipped local cosmetics & legacy spentKuhh are synced to public Firestore profile so other players see them on the leaderboard
  const cloudSyncAttemptRef = useRef<string>('');
  useEffect(() => {
    if (!player?.playerId) return;
    const eq = shopState.equipped;
    const safeEmblem = mapIconToFirestoreEmblem(eq.avatarIcon);

    // 1. Reconcile legacy local spentKuhh into Firestore totalKuhhPoints
    if (shopState.spentKuhh > 0 && player.totalKuhhPoints > 0) {
      const sigKey = `reconcile:${player.playerId}:${shopState.spentKuhh}:${player.totalKuhhPoints}`;
      if (cloudSyncAttemptRef.current === sigKey) return;
      cloudSyncAttemptRef.current = sigKey;
      void reconcileSpentKuhhToCloud({
        player,
        spentKuhh: shopState.spentKuhh,
        cosmeticPatch: {
          nameColor: eq.nameColor,
          nameAnim: eq.nameAnim,
          avatarIcon: eq.avatarIcon,
          profileFrame: eq.profileFrame,
          emblem: safeEmblem,
        },
      })
        .then((synced) => {
          const clearedShop: PlayerShopState = { ...shopState, spentKuhh: 0 };
          savePlayerShopState(synced.playerId, clearedShop);
          setShopState(clearedShop);
          cacheLocalProfile(synced);
          setPlayer(synced);
        })
        .catch((err) => {
          console.error('Wallet reconcile failed:', err);
        });
      return;
    }

    // 2. Sync public cosmetics whenever Firestore profile differs from local equipped loadout
    const needsCosmeticSync =
      (eq.nameColor && eq.nameColor !== 'color-default' && eq.nameColor !== player.nameColor) ||
      (eq.nameAnim && eq.nameAnim !== 'anim-none' && eq.nameAnim !== player.nameAnim) ||
      (eq.avatarIcon && eq.avatarIcon !== player.avatarIcon) ||
      (eq.profileFrame && eq.profileFrame !== 'frame-none' && eq.profileFrame !== player.profileFrame);

    if (!needsCosmeticSync) return;
    const cosKey = `cos:${player.playerId}:${eq.nameColor}:${eq.nameAnim}:${eq.avatarIcon}:${eq.profileFrame}`;
    if (cloudSyncAttemptRef.current === cosKey) return;
    cloudSyncAttemptRef.current = cosKey;

    void savePublicCosmetics({
      player,
      nameColor: eq.nameColor,
      nameAnim: eq.nameAnim,
      avatarIcon: eq.avatarIcon,
      profileFrame: eq.profileFrame,
      emblem: safeEmblem,
    })
      .then((synced) => {
        cacheLocalProfile(synced);
        setPlayer(synced);
      })
      .catch((err) => {
        console.error('Public cosmetic sync failed:', err);
      });
  }, [
    player?.playerId,
    player?.nameColor,
    player?.nameAnim,
    player?.avatarIcon,
    player?.profileFrame,
    player?.totalKuhhPoints,
    shopState,
  ]);

  const handleUpdateShopState = useCallback(
    (next: PlayerShopState) => {
      setShopState(next);
      savePlayerShopState(player?.playerId, next);

      if (
        player &&
        (next.equipped.nameColor !== player.nameColor ||
          next.equipped.nameAnim !== player.nameAnim ||
          next.equipped.avatarIcon !== player.avatarIcon ||
          next.equipped.profileFrame !== player.profileFrame)
      ) {
        const safeEmblem = mapIconToFirestoreEmblem(next.equipped.avatarIcon);
        const optimisticPlayer: PlayerProfile = {
          ...player,
          nameColor: next.equipped.nameColor,
          nameAnim: next.equipped.nameAnim,
          avatarIcon: next.equipped.avatarIcon,
          profileFrame: next.equipped.profileFrame,
          emblem: safeEmblem,
        };
        cacheLocalProfile(optimisticPlayer);
        setPlayer(optimisticPlayer);

        void savePublicCosmetics({
          player,
          nameColor: next.equipped.nameColor,
          nameAnim: next.equipped.nameAnim,
          avatarIcon: next.equipped.avatarIcon,
          profileFrame: next.equipped.profileFrame,
          emblem: safeEmblem,
        })
          .then((synced) => {
            setPlayer(synced);
          })
          .catch(() => {
            // Keeps optimistic local look if updated firestore.rules not yet published
          });
      }
    },
    [player],
  );

  const handleIdentitySaved = useCallback(
    (updated: PlayerProfile, chosenIcon: ProfileIconId) => {
      cacheLocalProfile(updated);
      setPlayer(updated);
      const current = loadPlayerShopState(updated.playerId, updated.emblem);
      const next: PlayerShopState = {
        ...current,
        equipped: {
          ...current.equipped,
          avatarIcon: chosenIcon,
        },
      };
      savePlayerShopState(updated.playerId, next);
      setShopState(next);
    },
    [],
  );

  const handleQualityChange = useCallback((tier: QualityTier) => {
    setQuality(tier);
    saveQualityTier(tier);
  }, []);

  const handleLaunchGame = useCallback((gameId: GameId) => {
    setFocusedGame(gameId);
    setActiveGame(gameId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Reconnect saved party session in same browser tab if present (one-shot restore; live effect below handles ongoing updates)
  useEffect(() => {
    const saved = getSavedActivePartySession();
    if (!saved) return;
    let unsub: (() => void) | null = null;
    unsub = subscribeToPartyRoom(
      saved.code,
      saved.transport,
      (room) => {
        if (unsub) {
          unsub();
          unsub = null;
        }
        if (!room || room.status === 'ended') {
          clearActivePartySession();
          setPartyRoom(null);
          setPartyRole(null);
          if (room?.disconnectNotice) setPartyNotice(room.disconnectNotice);
          return;
        }
        setPartyRole(saved.role);
        setPartyRoom(room);
      },
      () => {
        clearActivePartySession();
      },
    );
    return () => {
      if (unsub) unsub();
    };
  }, []);

  // Subscribe to live updates whenever partyRoom.code/transport changes
  useEffect(() => {
    if (!partyRoom?.code) return;
    const unsub = subscribeToPartyRoom(
      partyRoom.code,
      partyRoom.transport || 'firestore',
      (nextRoom) => {
        if (!nextRoom) {
          clearActivePartySession();
          setPartyRoom(null);
          setPartyRole(null);
          setPartyNotice('Party room was closed by the host.');
          return;
        }
        if (nextRoom.status === 'ended') {
          clearActivePartySession();
          setPartyRoom(null);
          setPartyRole(null);
          setPartyNotice(nextRoom.disconnectNotice || 'Host ended the party.');
          return;
        }
        if (nextRoom.disconnectNotice && nextRoom.playerCount === 1 && partyRoleRef.current === 'host') {
          setPartyNotice(nextRoom.disconnectNotice);
        }
        setPartyRoom(nextRoom);

        // Auto-start game on both host and guest when host triggers play
        if (nextRoom.status === 'playing' && nextRoom.runKey !== lastPartyRunKeyRef.current) {
          lastPartyRunKeyRef.current = nextRoom.runKey;
          localPartyStateRef.current = emptyPartyPlayerState();
          setFocusedGame(nextRoom.gameId);
          setActiveGame(nextRoom.gameId);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      },
      (errMsg) => {
        setPartyNotice(`Party sync issue: ${errMsg}`);
      },
    );
    return unsub;
  }, [partyRoom?.code, partyRoom?.transport]);

  // Periodic heartbeat (every 20s only while playing so lobby joins never collide) & graceful tab-close cleanup
  useEffect(() => {
    if (!partyRoom?.code || !partyRole) return;
    const interval = window.setInterval(() => {
      if (partyRoomRef.current && partyRoleRef.current && partyRoomRef.current.status === 'playing') {
        void sendPartyHeartbeat(partyRoomRef.current, partyRoleRef.current).catch(() => {});
      }
    }, 20000);

    const onUnload = () => {
      if (partyRoomRef.current && partyRoleRef.current) {
        void leavePartyRoom(
          partyRoomRef.current,
          partyRoleRef.current,
          player?.displayName || 'Player',
        );
      }
    };
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [partyRoom?.code, partyRole, player?.displayName]);

  const handleCreateParty = useCallback(
    async (initialGame: GameId) => {
      const created = await createPartyRoom(player, focusedGame || initialGame);
      lastPartyRunKeyRef.current = created.runKey;
      setPartyRole('host');
      setPartyRoom(created);
      setPartyNotice(null);
    },
    [player, focusedGame],
  );

  const handleJoinParty = useCallback(
    async (code: string) => {
      const joined = await joinPartyRoom(code, player);
      lastPartyRunKeyRef.current = joined.status === 'playing' ? 0 : joined.runKey;
      setPartyRole('guest');
      setPartyRoom(joined);
      setPartyNotice(null);
      if (joined.status === 'playing') {
        lastPartyRunKeyRef.current = joined.runKey;
        setFocusedGame(joined.gameId);
        setActiveGame(joined.gameId);
      }
    },
    [player],
  );

  const handleLeaveParty = useCallback(async () => {
    if (!partyRoom || !partyRole) return;
    const r = partyRoom;
    const rl = partyRole;
    setPartyRoom(null);
    setPartyRole(null);
    lastPartyRunKeyRef.current = 0;
    await leavePartyRoom(r, rl, player?.displayName || 'Player');
  }, [partyRoom, partyRole, player?.displayName]);

  const handleChangePartyGame = useCallback(
    async (gameId: GameId) => {
      if (!partyRoom || partyRole !== 'host') return;
      await updatePartyGame(partyRoom, gameId);
    },
    [partyRoom, partyRole],
  );

  const handleStartPartyMatch = useCallback(async () => {
    if (!partyRoom || partyRole !== 'host') return;
    await startPartyMatch(partyRoom);
  }, [partyRoom, partyRole]);

  const sendPartyState = useCallback((patch: Partial<PartyPlayerState>) => {
    const r = partyRoomRef.current;
    const rl = partyRoleRef.current;
    if (!r || !rl) return;
    const nextState: PartyPlayerState = {
      ...localPartyStateRef.current,
      ...patch,
      updatedAtMs: Date.now(),
    };
    localPartyStateRef.current = nextState;

    const now = Date.now();
    const isUrgentAction = patch.actionSeq !== undefined;
    const elapsed = now - lastPartySendMsRef.current;

    if (isUrgentAction || elapsed >= 120) {
      lastPartySendMsRef.current = now;
      if (partySendTimerRef.current) {
        window.clearTimeout(partySendTimerRef.current);
        partySendTimerRef.current = null;
      }
      void syncPartyPlayerState(r, rl, nextState).catch(() => {});
    } else if (!partySendTimerRef.current) {
      partySendTimerRef.current = window.setTimeout(() => {
        partySendTimerRef.current = null;
        lastPartySendMsRef.current = Date.now();
        if (partyRoomRef.current && partyRoleRef.current) {
          void syncPartyPlayerState(
            partyRoomRef.current,
            partyRoleRef.current,
            localPartyStateRef.current,
          ).catch(() => {});
        }
      }, 120 - elapsed);
    }
  }, []);

  const multiplayerBridge: MultiplayerBridge | undefined = useMemo(() => {
    if (!partyRoom || !partyRole || activeGame === null) return undefined;
    const isHost = partyRole === 'host';
    const remoteMember = isHost ? partyRoom.guest : partyRoom.host;
    const remoteConnected = Boolean(remoteMember && remoteMember.connected);
    return {
      active: true,
      roomCode: partyRoom.code,
      role: partyRole,
      localColor: isHost ? P1_COLOR : P2_COLOR,
      remoteColor: isHost ? P2_COLOR : P1_COLOR,
      localName: (isHost ? partyRoom.host.displayName : partyRoom.guest?.displayName) || 'You',
      remoteName: remoteMember?.displayName || 'Player 2',
      remoteConnected,
      remoteState: isHost ? partyRoom.p2 : partyRoom.p1,
      sendState: sendPartyState,
    };
  }, [partyRoom, partyRole, activeGame, sendPartyState]);

  const openEditAccount = useCallback(() => {
    setOpenDeleteConfirm(false);
    setCallsignModalOpen(true);
  }, []);

  const openDeleteAccount = useCallback(() => {
    setOpenDeleteConfirm(true);
    setCallsignModalOpen(true);
  }, []);

  const appThemeToken = getEquippedAppThemeToken(shopState);

  return (
    <div
      data-quality={quality}
      data-app-theme={appThemeToken}
      className="relative min-h-screen flex flex-col bg-[#080E1C] text-[#F8FAFC] transition-colors duration-300"
    >
      <BasecampAtmosphere
        focusedGame={activeGame ?? focusedGame}
        appTheme={appThemeToken}
        quality={quality}
        paused={activeGame !== null}
      />

      {activeGame !== null ? (
        <PlayGamePage
          gameId={activeGame}
          player={player}
          quality={quality}
          multiplayer={multiplayerBridge}
          onQualityChange={handleQualityChange}
          onExit={() => {
            if (partyRoom && partyRole === 'host') {
              void returnPartyToLobby(partyRoom).catch(() => {});
            }
            handleNavigateSection('games');
          }}
          onLeaveParty={() => void handleLeaveParty()}
          onOpenLeaderboard={() => handleNavigateSection('leaderboard')}
          onPlayerUpdated={handlePlayerUpdated}
        />
      ) : (
        <div className="relative z-10 min-h-screen flex flex-col">
          <TopNav
            activeSection={activeSection}
            onNavigate={handleNavigateSection}
            player={player}
            shopState={shopState}
            onOpenCallsign={openEditAccount}
          />

          <main className="flex-1">
            <BasecampPage
              player={player}
              players={players}
              scores={scores}
              shopState={shopState}
              activeDrawer={activeDrawer}
              onOpenDrawer={setActiveDrawer}
              loadingLeaderboard={loadingLeaderboard}
              leaderboardError={leaderboardError}
              quality={quality}
              focusedGame={focusedGame}
              onFocusGame={setFocusedGame}
              onQualityChange={handleQualityChange}
              onLaunchGame={handleLaunchGame}
              onOpenCallsign={openEditAccount}
              onOpenDeleteAccount={openDeleteAccount}
              onPlayerUpdated={handlePlayerUpdated}
              onUpdateShopState={handleUpdateShopState}
              partyRoom={partyRoom}
              partyRole={partyRole}
              partyNotice={partyNotice}
              onDismissPartyNotice={() => setPartyNotice(null)}
              onCreateParty={handleCreateParty}
              onJoinParty={handleJoinParty}
              onLeaveParty={handleLeaveParty}
              onChangePartyGame={handleChangePartyGame}
              onStartPartyMatch={handleStartPartyMatch}
            />
          </main>

          <footer className="border-t border-[#F8FAFC]/10 bg-[#080E1C]/85 backdrop-blur-md">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#94A3B8]">
              <span className="font-display text-sm font-extrabold text-[#FFFFFF] tracking-tight">
                KPSI Adventure
              </span>
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => handleNavigateSection('games')}
                  className="arcade-link py-0.5 cursor-pointer"
                >
                  Games
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateSection('chat')}
                  className="arcade-link py-0.5 cursor-pointer"
                >
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateSection('leaderboard')}
                  className="arcade-link py-0.5 cursor-pointer"
                >
                  Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateSection('missions')}
                  className="arcade-link py-0.5 cursor-pointer"
                >
                  Missions
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateSection('self-analysis')}
                  className="arcade-link py-0.5 cursor-pointer"
                >
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateSection('shop')}
                  className="arcade-link py-0.5 text-[#FDE047] font-bold cursor-pointer"
                >
                  Shop
                </button>
              </div>
            </div>
          </footer>

          <CallsignModal
            open={callsignModalOpen}
            player={player}
            shopState={shopState}
            initialConfirmDelete={openDeleteConfirm}
            onClose={() => {
              setCallsignModalOpen(false);
              setOpenDeleteConfirm(false);
            }}
            onSaved={handleIdentitySaved}
            onDeleted={() => {
              setPlayer(null);
              setOpenDeleteConfirm(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KpsiAdventureApp />
    </ErrorBoundary>
  );
}
