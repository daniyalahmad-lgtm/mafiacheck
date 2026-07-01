import { create } from 'zustand';
import { audioDirector, DEFAULT_AUDIO_SETTINGS, type MusicScene, type SfxCue } from '../lib/audio';
import { loadAudioSettings, loadProfileName, loadRecoverySession, saveAudioSettings, saveProfileName, saveRecoverySession } from '../lib/db';
import {
  addPlayerToState,
  canPlayerJoin,
  cloneState,
  createDefaultRoomDraft,
  createRoomState,
  describePrivateNightIntel,
  getCurrentSpeakerId,
  getMafiaTeammates,
  getRoleForPlayer,
  getVoicePolicyForPlayer,
  processAction,
  removePlayerFromState,
  tickState,
} from '../lib/game-engine';
import { createRoomCode } from '../lib/random';
import { getInitials } from '../lib/utils';
import { getHostPeerId, normalizeRoomCode, PeerSync } from '../network/peer-sync';
import type {
  AudioSettings,
  ConnectionStatus,
  GameState,
  PlayerAction,
  Role,
  RoomDraft,
  RoomRecoveryState,
} from '../types/game';
import { voiceDirector } from '../lib/voice';

type ActiveScreen = 'home' | 'createRoom' | 'joinRoom' | 'lobby' | 'game' | 'end';

interface StoreState {
  bootstrapped: boolean;
  loading: boolean;
  displayName: string;
  roomCodeInput: string;
  joinError: string | null;
  screen: ActiveScreen;
  connectionStatus: ConnectionStatus;
  isHost: boolean;
  selfId: string;
  roomDraft: RoomDraft;
  game: GameState | null;
  sync: PeerSync | null;
  audioSettings: AudioSettings;
  showAudioSettings: boolean;
  audioUnlocked: boolean;
  roleRevealVisibleUntil: number;
  privateIntelText: string | null;
  voiceDiagnostics: typeof voiceDirector.diagnostics;
  lastAnnouncementId: string | null;
  lastCountdownSecond: number | null;
  bootstrap: () => Promise<void>;
  unlockAudio: (options?: { withFeedback?: boolean }) => Promise<boolean>;
  setDisplayName: (value: string) => void;
  setRoomCodeInput: (value: string) => void;
  setScreen: (screen: ActiveScreen) => void;
  updateRoomDraft: (updates: Partial<RoomDraft>) => void;
  createRoom: () => Promise<void>;
  joinRoom: () => Promise<void>;
  leaveRoom: () => Promise<void>;
  dispatchAction: (action: PlayerAction) => void;
  revealRole: () => void;
  updateAudioSettings: (updates: Partial<AudioSettings>) => void;
  toggleAudioSettings: () => void;
  runTick: () => void;
}

const mapPhaseToScene = (phase: GameState['phase'], winner: GameState['winner']): MusicScene => {
  if (winner === 'citizens') return 'citizensWin';
  if (winner === 'mafia') return 'mafiaWin';

  if (phase === 'lobby' || phase === 'roleReveal') return 'lobby';
  if (phase.includes('night') || ['mafiaTurn', 'doctorTurn', 'sheriffTurn', 'donTurn'].includes(phase)) {
    return 'night';
  }
  return 'day';
};

const sfxForAnnouncement = (tone: NonNullable<GameState['announcements'][number]['tone']>): SfxCue | null => {
  if (tone === 'danger') return 'dangerClick';
  if (tone === 'success') return 'confirm';
  if (tone === 'citizensWin' || tone === 'mafiaWin') return 'impact';
  if (tone === 'mystery') return 'tick';
  return null;
};

const initialDraft = createDefaultRoomDraft();

const baseState = {
  bootstrapped: false,
  loading: false,
  displayName: '',
  roomCodeInput: '',
  joinError: null,
  screen: 'home' as ActiveScreen,
  connectionStatus: 'idle' as ConnectionStatus,
  isHost: false,
  selfId: '',
  roomDraft: initialDraft,
  game: null as GameState | null,
  sync: null as PeerSync | null,
  audioSettings: DEFAULT_AUDIO_SETTINGS,
  showAudioSettings: false,
  audioUnlocked: false,
  roleRevealVisibleUntil: 0,
  privateIntelText: null as string | null,
  voiceDiagnostics: voiceDirector.diagnostics,
  lastAnnouncementId: null as string | null,
  lastCountdownSecond: null as number | null,
};

const applyGameSideEffects = (current: StoreState, nextState: GameState | null) => {
  if (!nextState) {
    audioDirector.setScene('menu');
    return;
  }

  audioDirector.setScene(mapPhaseToScene(nextState.phase, nextState.winner));
  const latest = nextState.announcements.at(-1);
  if (!latest || latest.id === current.lastAnnouncementId) return;

  if (latest.narration) {
    audioDirector.speak(latest.narration);
  }
  const cue = sfxForAnnouncement(latest.tone);
  if (cue) audioDirector.playSfx(cue);
};

const setRecoverySession = async (session: RoomRecoveryState | null) => {
  await saveRecoverySession(session);
};

export const useGameStore = create<StoreState>((set, get) => ({
  ...baseState,

  bootstrap: async () => {
    set({ loading: true });
    const [displayName, savedAudio, recovery] = await Promise.all([
      loadProfileName(),
      loadAudioSettings(),
      loadRecoverySession(),
    ]);

    const nextAudio = savedAudio ?? DEFAULT_AUDIO_SETTINGS;
    audioDirector.setSettings(nextAudio);
    set({
      loading: false,
      bootstrapped: true,
      displayName: displayName || recovery?.displayName || '',
      audioSettings: nextAudio,
      roomCodeInput: recovery?.roomCode ?? '',
    });
    audioDirector.setScene('menu');

    if (recovery && !recovery.wasHost) {
      set({ roomCodeInput: recovery.roomCode });
    }
  },

  unlockAudio: async (options) => {
    const withFeedback = options?.withFeedback ?? true;
    const state = get();
    const unlocked = await audioDirector.unlock();
    if (!unlocked) return false;

    if (!state.audioUnlocked) {
      set({ audioUnlocked: true });
      if (withFeedback) {
        audioDirector.playSfx('hover');
      }
    }
    return true;
  },

  setDisplayName: (value) => {
    set({ displayName: value });
    void saveProfileName(value);
  },

  setRoomCodeInput: (value) => set({ roomCodeInput: value.toUpperCase().slice(0, 6) }),

  setScreen: (screen) => set({ screen, joinError: null }),

  updateRoomDraft: (updates) =>
    set((state) => ({
      roomDraft: {
        ...state.roomDraft,
        ...updates,
      },
    })),

  createRoom: async () => {
    const state = get();
    const displayName = state.displayName.trim();
    if (!displayName) {
      set({ joinError: 'Enter your agent alias first.' });
      return;
    }
    if (displayName.length < 2) {
      set({ joinError: 'Alias must contain at least 2 characters.' });
      return;
    }

    const roomCode = createRoomCode();
    const hostId = getHostPeerId(roomCode);
    const sync = new PeerSync();
    const settings = {
      roomName: state.roomDraft.roomName.trim() || 'Midnight Syndicate',
      maxPlayers: state.roomDraft.maxPlayers,
      isPrivate: state.roomDraft.isPrivate,
      voiceChatEnabled: state.roomDraft.voiceChatEnabled,
      autoStartCountdown: state.roomDraft.autoStartCountdown,
    };
    const roleConfig = {
      mafiaCount: state.roomDraft.mafiaCount,
      doctorEnabled: state.roomDraft.doctorEnabled,
      sheriffEnabled: state.roomDraft.sheriffEnabled,
      donEnabled: state.roomDraft.donEnabled,
    };
    const game = createRoomState(hostId, displayName, settings, roleConfig, roomCode);

    const commitHostMutation = (mutation: (draft: GameState) => void) => {
      const current = get();
      if (!current.game) return;
      const before = JSON.stringify(current.game);
      const next = cloneState(current.game);
      mutation(next);
      tickState(next);
      const after = JSON.stringify(next);
      if (before === after) return;
      applyGameSideEffects(current, next);
      set({
        game: next,
        screen: next.phase === 'ended' ? 'end' : next.phase === 'lobby' ? 'lobby' : 'game',
        privateIntelText: describePrivateNightIntel(next, current.selfId),
        lastAnnouncementId: next.announcements.at(-1)?.id ?? current.lastAnnouncementId,
      });
      get().sync?.broadcastState(next);
    };

    await sync.createHost(roomCode, {
      onStatus: (status) => {
        set({ connectionStatus: status });
      },
      onJoinRequest: (playerId, payload) => {
        const store = get();
        const currentGame = store.game;
        if (!currentGame) return { accepted: false, reason: 'War room is not initialized yet.' };
        const validation = canPlayerJoin(currentGame);
        if (!validation.accepted) {
          return { accepted: false, reason: validation.reason };
        }
        commitHostMutation((draft) => {
          addPlayerToState(draft, playerId, payload.displayName, payload.avatar);
        });
        audioDirector.playSfx('join');
        return { accepted: true };
      },
      onPlayerAction: (playerId, action) => {
        commitHostMutation((draft) => {
          processAction(draft, playerId, action);
        });
      },
      onPlayerLeft: (playerId) => {
        commitHostMutation((draft) => {
          removePlayerFromState(draft, playerId);
        });
      },
      onError: (message) => {
        set({ joinError: message, connectionStatus: 'offline' });
      },
    });

    set({
      sync,
      game,
      isHost: true,
      selfId: hostId,
      connectionStatus: 'connected',
      screen: 'lobby',
      joinError: null,
      privateIntelText: null,
    });
    applyGameSideEffects(get(), game);
    await setRecoverySession({
      roomCode,
      displayName,
      playerId: hostId,
      wasHost: true,
      updatedAt: Date.now(),
    });

    if (sync.peerInstance) {
      await voiceDirector.attachPeer(sync.peerInstance, hostId, settings.voiceChatEnabled);
    }
    set({ voiceDiagnostics: voiceDirector.diagnostics });
  },

  joinRoom: async () => {
    const state = get();
    const displayName = state.displayName.trim();
    const roomCode = normalizeRoomCode(state.roomCodeInput);

    if (!displayName) {
      set({ joinError: 'Enter your agent alias first.' });
      return;
    }
    if (roomCode.length !== 6) {
      set({ joinError: 'Access code must be exactly 6 characters.' });
      return;
    }

    const sync = new PeerSync();
    const avatar = getInitials(displayName);

    set({
      loading: true,
      joinError: null,
      connectionStatus: 'connecting',
    });

    await sync.joinRoom(roomCode, { displayName, avatar }, {
      onStatus: (status) => {
        set({ connectionStatus: status });
      },
      onJoinAccepted: async (playerId) => {
        set({
          loading: false,
          sync,
          isHost: false,
          selfId: playerId,
          connectionStatus: 'connected',
          joinError: null,
        });
        await setRecoverySession({
          roomCode,
          displayName,
          playerId,
          wasHost: false,
          updatedAt: Date.now(),
        });
      },
      onJoinRejected: (reason) => {
        set({
          loading: false,
          joinError: reason,
          connectionStatus: 'offline',
          sync: null,
        });
        sync.destroy();
      },
      onState: async (incoming) => {
        const current = get();
        applyGameSideEffects(current, incoming);
        set({
          game: incoming,
          screen: incoming.phase === 'ended' ? 'end' : incoming.phase === 'lobby' ? 'lobby' : 'game',
          privateIntelText: describePrivateNightIntel(incoming, current.selfId),
          lastAnnouncementId: incoming.announcements.at(-1)?.id ?? current.lastAnnouncementId,
        });
        const peer = sync.peerInstance;
        if (peer) {
          await voiceDirector.attachPeer(peer, current.selfId, incoming.settings.voiceChatEnabled);
        }
        set({ voiceDiagnostics: voiceDirector.diagnostics });
      },
      onRoomClosed: async () => {
        await get().leaveRoom();
        set({ joinError: 'Command host disconnected. War room is now closed.' });
      },
      onError: (message) => {
        set({ loading: false, joinError: message, connectionStatus: 'offline' });
      },
    });
  },

  leaveRoom: async () => {
    const state = get();
    if (state.isHost) {
      state.sync?.closeRoom();
    } else if (state.sync && state.game) {
      state.sync.sendAction({ type: 'leaveRoom' });
    }
    state.sync?.destroy();
    voiceDirector.stop();
    await setRecoverySession(null);

    set({
      sync: null,
      game: null,
      isHost: false,
      selfId: '',
      connectionStatus: 'idle',
      screen: 'home',
      roomCodeInput: '',
      roleRevealVisibleUntil: 0,
      privateIntelText: null,
      lastAnnouncementId: null,
      lastCountdownSecond: null,
      voiceDiagnostics: voiceDirector.diagnostics,
    });
    audioDirector.setScene('menu');
  },

  dispatchAction: (action) => {
    const state = get();
    if (!state.game || !state.selfId) return;
    audioDirector.playSfx(
      action.type === 'castVote'
        ? 'vote'
        : action.type === 'startGame'
          ? 'primaryClick'
          : action.type === 'playAgain'
            ? 'confirm'
            : 'click',
    );

    if (state.isHost) {
      const next = cloneState(state.game);
      processAction(next, state.selfId, action);
      tickState(next);
      applyGameSideEffects(state, next);
      set({
        game: next,
        screen: next.phase === 'ended' ? 'end' : next.phase === 'lobby' ? 'lobby' : 'game',
        privateIntelText: describePrivateNightIntel(next, state.selfId),
        lastAnnouncementId: next.announcements.at(-1)?.id ?? state.lastAnnouncementId,
      });
      state.sync?.broadcastState(next);
      return;
    }
    state.sync?.sendAction(action);
  },

  revealRole: () => {
    const state = get();
    if (!state.game || !state.selfId) return;
    if (!state.game.started) return;
    audioDirector.playSfx('reveal');
    set({ roleRevealVisibleUntil: Date.now() + 2_000 });
  },

  updateAudioSettings: (updates) => {
    const next = {
      ...get().audioSettings,
      ...updates,
    };
    set({ audioSettings: next });
    audioDirector.setSettings(next);
    voiceDirector.setVoiceChatVolume(next.voiceChatVolume);
    void saveAudioSettings(next);
  },

  toggleAudioSettings: () => set((state) => ({ showAudioSettings: !state.showAudioSettings })),

  runTick: () => {
    const state = get();
    if (!state.game) return;

    const voicePolicy = getVoicePolicyForPlayer(state.game, state.selfId);
    voiceDirector.updatePolicy(voicePolicy);
    const peerIds = state.game.players.filter((player) => player.connected).map((player) => player.id);
    void voiceDirector.syncPeers(peerIds);

    const nextDiagnostics = voiceDirector.diagnostics;

    const countdownSource =
      state.game.phase === 'lobby'
        ? state.game.lobbyCountdownEndsAt
        : state.game.phaseEndsAt ?? state.game.discussion.turnEndsAt ?? state.game.voting.endsAt ?? null;
    const remaining = countdownSource ? Math.max(0, countdownSource - Date.now()) : 0;
    const nextSecond = Math.ceil(remaining / 1000);
    if (nextSecond !== state.lastCountdownSecond && nextSecond > 0 && nextSecond <= 5) {
      audioDirector.playSfx(nextSecond === 1 ? 'impact' : 'countdown');
    }

    if (state.isHost) {
      const next = cloneState(state.game);
      tickState(next);
      const maybeScreen = next.phase === 'ended' ? 'end' : next.phase === 'lobby' ? 'lobby' : 'game';
      const changed = JSON.stringify(next) !== JSON.stringify(state.game);
      if (changed) {
        applyGameSideEffects(state, next);
        set({
          game: next,
          screen: maybeScreen,
          privateIntelText: describePrivateNightIntel(next, state.selfId),
          lastAnnouncementId: next.announcements.at(-1)?.id ?? state.lastAnnouncementId,
          voiceDiagnostics: nextDiagnostics,
          lastCountdownSecond: nextSecond,
        });
        state.sync?.broadcastState(next);
      } else {
        set({
          voiceDiagnostics: nextDiagnostics,
          lastCountdownSecond: nextSecond,
        });
      }
      return;
    }

    const privateIntel = describePrivateNightIntel(state.game, state.selfId);
    const screen = state.game.phase === 'ended' ? 'end' : state.game.phase === 'lobby' ? 'lobby' : 'game';
    set({
      screen,
      privateIntelText: privateIntel,
      voiceDiagnostics: nextDiagnostics,
      lastCountdownSecond: nextSecond,
    });
  },
}));

export const useSelfRole = () =>
  useGameStore((state) => (state.game && state.selfId ? (getRoleForPlayer(state.game, state.selfId) as Role | null) : null));

const EMPTY_TEAMMATES: string[] = [];

export const useMafiaTeammates = () => {
  const game = useGameStore((state) => state.game);
  const selfId = useGameStore((state) => state.selfId);
  if (!game || !selfId) return EMPTY_TEAMMATES;
  return getMafiaTeammates(game, selfId);
};

export const useCurrentSpeaker = () =>
  useGameStore((state) => (state.game ? getCurrentSpeakerId(state.game) : null));

