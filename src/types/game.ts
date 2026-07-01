export type Role = 'citizen' | 'mafia' | 'doctor' | 'sheriff' | 'don';
export type Team = 'citizens' | 'mafia';

export type GamePhase =
  | 'home'
  | 'lobby'
  | 'roleReveal'
  | 'nightIntro'
  | 'mafiaTurn'
  | 'doctorTurn'
  | 'sheriffTurn'
  | 'donTurn'
  | 'morning'
  | 'discussion'
  | 'voting'
  | 'runoff'
  | 'elimination'
  | 'ended';

export interface RoomSettings {
  roomName: string;
  maxPlayers: number;
  isPrivate: boolean;
  voiceChatEnabled: boolean;
  autoStartCountdown: boolean;
}

export interface RoleConfiguration {
  mafiaCount: 1 | 2 | 3;
  doctorEnabled: boolean;
  sheriffEnabled: boolean;
  donEnabled: boolean;
}

export interface Player {
  id: string;
  displayName: string;
  avatar: string;
  isHost: boolean;
  connected: boolean;
  isAlive: boolean;
  joinedAt: number;
  eliminatedAt: number | null;
}

export interface Announcement {
  id: string;
  text: string;
  tone:
    | 'neutral'
    | 'danger'
    | 'success'
    | 'mystery'
    | 'info'
    | 'citizensWin'
    | 'mafiaWin';
  createdAt: number;
  narration?: string;
}

export interface InvestigationResult {
  targetId: string;
  isPositive: boolean;
  visibleUntil: number;
}

export interface NightState {
  mafiaVotes: Record<string, string | null>;
  mafiaConfirmed: string[];
  doctorTarget: string | null;
  sheriffTarget: string | null;
  donTarget: string | null;
  sheriffResult: InvestigationResult | null;
  donResult: InvestigationResult | null;
  resolvedVictim: string | null;
  doctorSaved: boolean;
  typingIndicators: string[];
}

export interface DiscussionState {
  queue: string[];
  currentSpeakerIndex: number;
  turnEndsAt: number | null;
  completed: string[];
}

export type VoteTarget = string | 'skip';

export interface VotingState {
  votes: Record<string, VoteTarget>;
  endsAt: number | null;
  runoffCandidates: string[];
  runoffRound: number;
}

export interface EliminationRecord {
  playerId: string;
  role: Role;
}

export interface VoicePolicy {
  canSpeak: boolean;
  audibleFrom: string[];
  mutedReason:
    | 'night'
    | 'roleAction'
    | 'notYourTurn'
    | 'eliminated'
    | 'discussion'
    | 'mafiaCoordination'
    | 'lobby'
    | 'open';
}

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  narratorVolume: number;
  sfxVolume: number;
  voiceChatVolume: number;
  muteMusic: boolean;
  muteSfx: boolean;
  disableNarrator: boolean;
}

export interface RoomRecoveryState {
  roomCode: string;
  displayName: string;
  playerId: string;
  wasHost: boolean;
  updatedAt: number;
}

export interface GameState {
  roomCode: string;
  hostId: string;
  settings: RoomSettings;
  roleConfig: RoleConfiguration;
  players: Player[];
  started: boolean;
  phase: GamePhase;
  phaseEndsAt: number | null;
  dayNumber: number;
  assignments: Record<string, Role>;
  announcements: Announcement[];
  night: NightState;
  discussion: DiscussionState;
  voting: VotingState;
  elimination: EliminationRecord | null;
  winner: Team | null;
  lobbyCountdownEndsAt: number | null;
}

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface RoomDraft {
  roomName: string;
  maxPlayers: number;
  isPrivate: boolean;
  voiceChatEnabled: boolean;
  autoStartCountdown: boolean;
  mafiaCount: 1 | 2 | 3;
  doctorEnabled: boolean;
  sheriffEnabled: boolean;
  donEnabled: boolean;
}

export type PlayerAction =
  | { type: 'startGame' }
  | { type: 'skipRoleReveal' }
  | { type: 'mafiaVote'; targetId: string }
  | { type: 'mafiaConfirm' }
  | { type: 'mafiaTyping'; isTyping: boolean }
  | { type: 'doctorSelect'; targetId: string }
  | { type: 'sheriffSelect'; targetId: string }
  | { type: 'donSelect'; targetId: string }
  | { type: 'discussionEndTurn' }
  | { type: 'discussionContinue' }
  | { type: 'castVote'; target: VoteTarget }
  | { type: 'leaveRoom' }
  | { type: 'playAgain' };

export type WireMessage =
  | { type: 'join'; payload: { displayName: string; avatar: string } }
  | { type: 'joinAccepted'; payload: { playerId: string } }
  | { type: 'joinRejected'; payload: { reason: string } }
  | { type: 'state'; payload: GameState }
  | { type: 'action'; payload: PlayerAction }
  | { type: 'roomClosed' }
  | { type: 'ping' }
  | { type: 'pong' };

