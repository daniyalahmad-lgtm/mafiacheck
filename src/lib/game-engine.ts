import {
  type GamePhase,
  type GameState,
  type Player,
  type PlayerAction,
  type Role,
  type RoleConfiguration,
  type RoomSettings,
  type Team,
  type VoicePolicy,
} from '../types/game';
import { createRoomCode, secureRandomInt, secureShuffle } from './random';
import { getInitials, now, randomId } from './utils';

const MIN_PLAYERS = 4;
const MAX_PLAYERS = 20;

const PHASE_DURATION_MS: Partial<Record<GamePhase, number>> = {
  roleReveal: 10_000,
  nightIntro: 6_000,
  mafiaTurn: 20_000,
  doctorTurn: 15_000,
  sheriffTurn: 15_000,
  donTurn: 15_000,
  morning: 8_000,
  discussion: 30_000,
  voting: 30_000,
  runoff: 30_000,
  elimination: 7_000,
};

const appendAnnouncement = (
  state: GameState,
  text: string,
  tone: GameState['announcements'][number]['tone'],
  narration?: string,
) => {
  state.announcements = [
    ...state.announcements.slice(-7),
    { id: randomId('announcement'), text, tone, createdAt: now(), narration },
  ];
};

const setPhase = (state: GameState, phase: GamePhase, durationMs: number | null) => {
  state.phase = phase;
  state.phaseEndsAt = durationMs ? now() + durationMs : null;
};

const makeNightState = (): GameState['night'] => ({
  mafiaVotes: {},
  mafiaConfirmed: [],
  doctorTarget: null,
  sheriffTarget: null,
  donTarget: null,
  sheriffResult: null,
  donResult: null,
  resolvedVictim: null,
  doctorSaved: false,
  typingIndicators: [],
});

const makeDiscussionState = (): GameState['discussion'] => ({
  queue: [],
  currentSpeakerIndex: 0,
  turnEndsAt: null,
  completed: [],
});

const makeVotingState = (): GameState['voting'] => ({
  votes: {},
  endsAt: null,
  runoffCandidates: [],
  runoffRound: 0,
});

const getAlivePlayers = (state: GameState) => state.players.filter((player) => player.isAlive);

const getAlivePlayerIds = (state: GameState) => getAlivePlayers(state).map((player) => player.id);

const getRoleHolders = (state: GameState, role: Role) =>
  getAlivePlayers(state).filter((player) => state.assignments[player.id] === role);

const initializeLobbyCountdown = (state: GameState) => {
  if (state.started || !state.settings.autoStartCountdown) {
    state.lobbyCountdownEndsAt = null;
    return;
  }
  if (state.players.length < MIN_PLAYERS) {
    state.lobbyCountdownEndsAt = null;
    return;
  }
  if (!state.lobbyCountdownEndsAt) {
    state.lobbyCountdownEndsAt = now() + 18_000;
  }
};

const buildRolePool = (roleConfig: RoleConfiguration, playerCount: number) => {
  const pool: Role[] = Array.from({ length: roleConfig.mafiaCount }).map(() => 'mafia');
  if (roleConfig.doctorEnabled) pool.push('doctor');
  if (roleConfig.sheriffEnabled) pool.push('sheriff');
  if (roleConfig.donEnabled) pool.push('don');
  while (pool.length < playerCount) {
    pool.push('citizen');
  }
  return pool;
};

const assignRoles = (state: GameState) => {
  const players = secureShuffle(state.players.map((player) => player.id));
  const rolePool = secureShuffle(buildRolePool(state.roleConfig, players.length));
  const assignments: Record<string, Role> = {};
  players.forEach((playerId, index) => {
    assignments[playerId] = rolePool[index];
  });
  state.assignments = assignments;
};

const calculateWinner = (state: GameState): Team | null => {
  const alive = getAlivePlayers(state);
  const aliveMafia = alive.filter((player) => state.assignments[player.id] === 'mafia').length;
  if (aliveMafia === 0) return 'citizens';
  const nonMafia = alive.length - aliveMafia;
  if (nonMafia <= aliveMafia) return 'mafia';
  return null;
};

const getPlayerName = (state: GameState, playerId: string | null) =>
  state.players.find((player) => player.id === playerId)?.displayName ?? 'Unknown';

const chooseMafiaTarget = (state: GameState) => {
  const tally = new Map<string, number>();
  Object.values(state.night.mafiaVotes).forEach((target) => {
    if (!target) return;
    tally.set(target, (tally.get(target) ?? 0) + 1);
  });
  if (!tally.size) return null;
  let maxVotes = 0;
  tally.forEach((count) => {
    if (count > maxVotes) maxVotes = count;
  });
  const candidates = [...tally.entries()]
    .filter(([, votes]) => votes === maxVotes)
    .map(([target]) => target);
  if (!candidates.length) return null;
  return candidates[secureRandomInt(candidates.length)];
};

const beginNightIntro = (state: GameState) => {
  state.night = makeNightState();
  setPhase(state, 'nightIntro', PHASE_DURATION_MS.nightIntro ?? null);
  appendAnnouncement(
    state,
    'Nightfall protocol engaged. The city falls silent.',
    'mystery',
    'The city falls asleep... Night has begun.',
  );
};

const beginMafiaTurn = (state: GameState) => {
  const mafiaAlive = getRoleHolders(state, 'mafia').map((player) => player.id);
  if (!mafiaAlive.length) {
    beginDoctorTurn(state);
    return;
  }
  const livingNonMafia = getAlivePlayers(state)
    .filter((player) => !mafiaAlive.includes(player.id))
    .map((player) => player.id);
  state.night.mafiaVotes = {};
  state.night.mafiaConfirmed = [];
  mafiaAlive.forEach((id) => {
    state.night.mafiaVotes[id] = livingNonMafia[0] ?? null;
  });
  setPhase(state, 'mafiaTurn', PHASE_DURATION_MS.mafiaTurn ?? null);
  appendAnnouncement(state, 'Syndicate cell is selecting a target.', 'danger', 'Syndicate... choose your target.');
};

const beginDoctorTurn = (state: GameState) => {
  if (!getRoleHolders(state, 'doctor').length) {
    beginSheriffTurn(state);
    return;
  }
  state.night.doctorTarget = null;
  setPhase(state, 'doctorTurn', PHASE_DURATION_MS.doctorTurn ?? null);
  appendAnnouncement(state, 'Medical override in progress.', 'info', 'Doctor... initiate protection.');
};

const beginSheriffTurn = (state: GameState) => {
  if (!getRoleHolders(state, 'sheriff').length) {
    beginDonTurn(state);
    return;
  }
  state.night.sheriffTarget = null;
  state.night.sheriffResult = null;
  setPhase(state, 'sheriffTurn', PHASE_DURATION_MS.sheriffTurn ?? null);
  appendAnnouncement(
    state,
    'Sheriff is running an active investigation.',
    'info',
    'Sheriff... begin your sweep.',
  );
};

const beginDonTurn = (state: GameState) => {
  if (!getRoleHolders(state, 'don').length) {
    resolveNight(state);
    return;
  }
  state.night.donTarget = null;
  state.night.donResult = null;
  setPhase(state, 'donTurn', PHASE_DURATION_MS.donTurn ?? null);
  appendAnnouncement(state, 'Don is executing a Sheriff trace.', 'danger', 'Don... run the trace.');
};

const beginDiscussion = (state: GameState) => {
  const queue = secureShuffle(getAlivePlayerIds(state));
  state.discussion = {
    queue,
    currentSpeakerIndex: 0,
    turnEndsAt: now() + (PHASE_DURATION_MS.discussion ?? 30_000),
    completed: [],
  };
  state.voting = makeVotingState();
  setPhase(state, 'discussion', null);
  appendAnnouncement(state, 'Open-floor discussion is now live.', 'info', 'Open floor is now live.');
};

const beginVoting = (state: GameState, runoffCandidates: string[] = [], round = 0) => {
  state.voting = {
    votes: {},
    endsAt: now() + (PHASE_DURATION_MS.voting ?? 30_000),
    runoffCandidates,
    runoffRound: round,
  };
  setPhase(state, runoffCandidates.length ? 'runoff' : 'voting', null);
  appendAnnouncement(
    state,
    runoffCandidates.length ? 'Runoff tribunal between tied candidates.' : 'Sentencing vote is now open.',
    'neutral',
    runoffCandidates.length ? 'Runoff tribunal is now active.' : 'Sentencing vote is now active.',
  );
};

const beginElimination = (state: GameState, playerId: string) => {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player || !player.isAlive) {
    beginNightIntro(state);
    return;
  }
  player.isAlive = false;
  player.eliminatedAt = now();
  const role = state.assignments[playerId];
  state.elimination = { playerId, role };
  setPhase(state, 'elimination', PHASE_DURATION_MS.elimination ?? null);
  appendAnnouncement(
    state,
    `${player.displayName} was eliminated and revealed as ${role.toUpperCase()}.`,
    'danger',
    `The votes have been counted. ${player.displayName} has been eliminated.`,
  );
};

const resolveNight = (state: GameState) => {
  const target = chooseMafiaTarget(state);
  const doctorSaved = Boolean(target && state.night.doctorTarget === target);
  state.night.resolvedVictim = target;
  state.night.doctorSaved = doctorSaved;

  if (target && !doctorSaved) {
    const victim = state.players.find((player) => player.id === target);
    if (victim) {
      victim.isAlive = false;
      victim.eliminatedAt = now();
      appendAnnouncement(
        state,
        `A fatal incident occurred. ${victim.displayName} did not survive the night.`,
        'danger',
        'A fatal incident has been reported.',
      );
    }
  } else if (target && doctorSaved) {
    appendAnnouncement(
      state,
      'An attempted kill was intercepted by medical intervention.',
      'success',
      'There was an attempted crime... but someone was saved.',
    );
  } else {
    appendAnnouncement(state, 'No confirmed casualties overnight.', 'neutral', 'Dawn briefing begins.');
  }

  setPhase(state, 'morning', PHASE_DURATION_MS.morning ?? null);
  appendAnnouncement(state, 'Dawn briefing has begun.', 'mystery', 'The city has awakened.');
};

const resolveVoting = (state: GameState) => {
  const alive = getAlivePlayerIds(state);
  const tally = new Map<string, number>();
  let skipCount = 0;

  Object.entries(state.voting.votes).forEach(([voterId, vote]) => {
    if (!alive.includes(voterId)) return;
    if (vote === 'skip') {
      skipCount += 1;
      return;
    }
    if (!alive.includes(vote)) return;
    tally.set(vote, (tally.get(vote) ?? 0) + 1);
  });

  let topCount = 0;
  tally.forEach((count) => {
    if (count > topCount) topCount = count;
  });
  const leaders = [...tally.entries()]
    .filter(([, count]) => count === topCount)
    .map(([playerId]) => playerId);

  if (skipCount > topCount) {
    state.elimination = null;
    appendAnnouncement(state, 'Hold-fire vote carries. No elimination this cycle.', 'neutral');
    beginNightIntro(state);
    return;
  }

  if (!leaders.length) {
    state.elimination = null;
    appendAnnouncement(state, 'No decisive majority. No elimination this cycle.', 'neutral');
    beginNightIntro(state);
    return;
  }

  if (leaders.length > 1 && state.phase !== 'runoff') {
    beginVoting(state, leaders, 1);
    return;
  }

  if (leaders.length > 1 && state.phase === 'runoff') {
    state.elimination = null;
    appendAnnouncement(state, 'Runoff deadlock remains. No elimination this cycle.', 'neutral');
    beginNightIntro(state);
    return;
  }

  beginElimination(state, leaders[0]);
};

const moveDiscussionForward = (state: GameState) => {
  const currentId = state.discussion.queue[state.discussion.currentSpeakerIndex];
  if (currentId && !state.discussion.completed.includes(currentId)) {
    state.discussion.completed.push(currentId);
  }
  const nextIndex = state.discussion.currentSpeakerIndex + 1;
  if (nextIndex >= state.discussion.queue.length) {
    beginVoting(state);
    return;
  }
  state.discussion.currentSpeakerIndex = nextIndex;
  state.discussion.turnEndsAt = now() + (PHASE_DURATION_MS.discussion ?? 30_000);
};

const finalizeIfWinner = (state: GameState) => {
  const winner = calculateWinner(state);
  if (!winner) return false;

  state.winner = winner;
  setPhase(state, 'ended', null);
  state.elimination = null;
  appendAnnouncement(
    state,
    winner === 'citizens' ? 'Civic forces have reclaimed the city.' : 'The Syndicate now controls the city.',
    winner === 'citizens' ? 'citizensWin' : 'mafiaWin',
    winner === 'citizens' ? 'Civic forces prevail.' : 'The Syndicate now controls the city.',
  );
  return true;
};

const startGame = (state: GameState) => {
  state.started = true;
  state.dayNumber = 1;
  state.winner = null;
  state.elimination = null;
  state.players = state.players.map((player) => ({
    ...player,
    isAlive: true,
    eliminatedAt: null,
  }));
  assignRoles(state);
  state.lobbyCountdownEndsAt = null;
  setPhase(state, 'roleReveal', PHASE_DURATION_MS.roleReveal ?? null);
  appendAnnouncement(state, 'Operational roles have been assigned.', 'info', 'Your directive has been assigned.');
};

const validateJoin = (state: GameState) => {
  if (state.started) return { accepted: false, reason: 'Operation already in progress.' };
  if (state.players.length >= state.settings.maxPlayers) {
    return { accepted: false, reason: 'War room capacity reached.' };
  }
  return { accepted: true };
};

export const createDefaultRoomDraft = () => ({
  roomName: 'Midnight Syndicate',
  maxPlayers: 10,
  isPrivate: true,
  voiceChatEnabled: true,
  autoStartCountdown: false,
  mafiaCount: 2 as const,
  doctorEnabled: true,
  sheriffEnabled: true,
  donEnabled: false,
});

export const createHostPlayer = (id: string, displayName: string): Player => ({
  id,
  displayName,
  avatar: getInitials(displayName),
  isHost: true,
  connected: true,
  isAlive: true,
  joinedAt: now(),
  eliminatedAt: null,
});

export const createRoomState = (
  hostId: string,
  displayName: string,
  settings: RoomSettings,
  roleConfig: RoleConfiguration,
  code?: string,
): GameState => {
  const roomCode = code ?? createRoomCode();
  const hostPlayer = createHostPlayer(hostId, displayName);
  return {
    roomCode,
    hostId,
    settings: {
      ...settings,
      maxPlayers: Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, settings.maxPlayers)),
    },
    roleConfig,
    players: [hostPlayer],
    started: false,
    phase: 'lobby',
    phaseEndsAt: null,
    dayNumber: 0,
    assignments: {},
    announcements: [],
    night: makeNightState(),
    discussion: makeDiscussionState(),
    voting: makeVotingState(),
    elimination: null,
    winner: null,
    lobbyCountdownEndsAt: null,
  };
};

export const addPlayerToState = (
  state: GameState,
  playerId: string,
  displayName: string,
  avatar: string,
) => {
  const existing = state.players.find((player) => player.id === playerId);
  if (existing) {
    existing.connected = true;
    return state;
  }
  const candidate = validateJoin(state);
  if (!candidate.accepted) return state;

  state.players.push({
    id: playerId,
    displayName,
    avatar: avatar || getInitials(displayName),
    isHost: false,
    connected: true,
    isAlive: true,
    joinedAt: now(),
    eliminatedAt: null,
  });
  appendAnnouncement(state, `${displayName} entered the war room.`, 'success');
  initializeLobbyCountdown(state);
  return state;
};

export const removePlayerFromState = (state: GameState, playerId: string) => {
  const target = state.players.find((player) => player.id === playerId);
  if (!target) return state;
  target.connected = false;
  if (!state.started) {
    state.players = state.players.filter((player) => player.id !== playerId);
    initializeLobbyCountdown(state);
  } else if (target.isAlive) {
    target.isAlive = false;
    target.eliminatedAt = now();
    appendAnnouncement(state, `${target.displayName} lost signal and moved to observer mode.`, 'danger');
  }
  return state;
};

export const canPlayerJoin = (state: GameState) => validateJoin(state);

export const processAction = (state: GameState, actorId: string, action: PlayerAction) => {
  const actor = state.players.find((player) => player.id === actorId);
  if (!actor) return state;

  switch (action.type) {
    case 'startGame':
      if (actorId !== state.hostId || state.started || state.players.length < MIN_PLAYERS) return state;
      startGame(state);
      return state;

    case 'skipRoleReveal':
      if (actorId !== state.hostId || state.phase !== 'roleReveal') return state;
      beginNightIntro(state);
      return state;

    case 'mafiaTyping':
      if (state.assignments[actorId] !== 'mafia' || state.phase !== 'mafiaTurn') return state;
      if (action.isTyping && !state.night.typingIndicators.includes(actorId)) {
        state.night.typingIndicators.push(actorId);
      }
      if (!action.isTyping) {
        state.night.typingIndicators = state.night.typingIndicators.filter((id) => id !== actorId);
      }
      return state;

    case 'mafiaVote':
      if (state.phase !== 'mafiaTurn' || state.assignments[actorId] !== 'mafia' || !actor.isAlive) return state;
      if (state.assignments[action.targetId] === 'mafia') return state;
      if (!state.players.find((player) => player.id === action.targetId && player.isAlive)) return state;
      state.night.mafiaVotes[actorId] = action.targetId;
      return state;

    case 'mafiaConfirm':
      if (state.phase !== 'mafiaTurn' || state.assignments[actorId] !== 'mafia' || !actor.isAlive) return state;
      if (!state.night.mafiaConfirmed.includes(actorId)) state.night.mafiaConfirmed.push(actorId);
      return state;

    case 'doctorSelect':
      if (state.phase !== 'doctorTurn' || state.assignments[actorId] !== 'doctor' || !actor.isAlive) return state;
      if (!state.players.find((player) => player.id === action.targetId && player.isAlive)) return state;
      state.night.doctorTarget = action.targetId;
      return state;

    case 'sheriffSelect':
      if (state.phase !== 'sheriffTurn' || state.assignments[actorId] !== 'sheriff' || !actor.isAlive) return state;
      if (!state.players.find((player) => player.id === action.targetId && player.isAlive)) return state;
      state.night.sheriffTarget = action.targetId;
      state.night.sheriffResult = {
        targetId: action.targetId,
        isPositive: state.assignments[action.targetId] === 'mafia',
        visibleUntil: now() + 3_000,
      };
      return state;

    case 'donSelect':
      if (state.phase !== 'donTurn' || state.assignments[actorId] !== 'don' || !actor.isAlive) return state;
      if (!state.players.find((player) => player.id === action.targetId && player.isAlive)) return state;
      state.night.donTarget = action.targetId;
      state.night.donResult = {
        targetId: action.targetId,
        isPositive: state.assignments[action.targetId] === 'sheriff',
        visibleUntil: now() + 3_000,
      };
      return state;

    case 'discussionContinue':
      return state;

    case 'discussionEndTurn': {
      if (state.phase !== 'discussion') return state;
      const currentSpeaker = state.discussion.queue[state.discussion.currentSpeakerIndex];
      if (currentSpeaker !== actorId && actorId !== state.hostId) return state;
      moveDiscussionForward(state);
      return state;
    }

    case 'castVote': {
      const validVoter = state.players.find((player) => player.id === actorId);
      if (!validVoter || !validVoter.isAlive) return state;
      if (!['voting', 'runoff'].includes(state.phase)) return state;
      if (state.voting.votes[actorId]) return state;
      if (state.phase === 'runoff') {
        if (!state.voting.runoffCandidates.includes(action.target)) return state;
      } else if (action.target !== 'skip') {
        const target = state.players.find((player) => player.id === action.target && player.isAlive);
        if (!target) return state;
      }
      state.voting.votes[actorId] = action.target;
      return state;
    }

    case 'playAgain':
      if (actorId !== state.hostId || state.phase !== 'ended') return state;
      state.started = false;
      state.phase = 'lobby';
      state.phaseEndsAt = null;
      state.dayNumber = 0;
      state.assignments = {};
      state.winner = null;
      state.elimination = null;
      state.players = state.players.map((player) => ({
        ...player,
        isAlive: true,
        eliminatedAt: null,
      }));
      initializeLobbyCountdown(state);
      appendAnnouncement(state, 'War room reopened for a new operation.', 'success');
      return state;

    case 'leaveRoom':
      removePlayerFromState(state, actorId);
      return state;

    default:
      return state;
  }
};

const isEveryoneVoted = (state: GameState) => {
  const aliveVoters = getAlivePlayerIds(state);
  return aliveVoters.every((playerId) => Boolean(state.voting.votes[playerId]));
};

const isAllMafiaReady = (state: GameState) => {
  const mafiaAlive = getRoleHolders(state, 'mafia').map((player) => player.id);
  if (!mafiaAlive.length) return true;
  const allConfirmed = mafiaAlive.every((id) => state.night.mafiaConfirmed.includes(id));
  if (!allConfirmed) return false;
  const selected = mafiaAlive.map((id) => state.night.mafiaVotes[id]).filter(Boolean);
  if (!selected.length) return false;
  return selected.every((target) => target === selected[0]);
};

export const tickState = (state: GameState) => {
  const currentTime = now();
  initializeLobbyCountdown(state);

  if (!state.started && state.lobbyCountdownEndsAt && currentTime >= state.lobbyCountdownEndsAt) {
    if (state.players.length >= MIN_PLAYERS) {
      startGame(state);
    } else {
      state.lobbyCountdownEndsAt = null;
    }
  }

  if (state.phase === 'roleReveal' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    beginNightIntro(state);
  }

  if (state.phase === 'nightIntro' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    beginMafiaTurn(state);
  }

  if (state.phase === 'mafiaTurn') {
    const timedOut = state.phaseEndsAt ? currentTime >= state.phaseEndsAt : false;
    if (timedOut || isAllMafiaReady(state)) {
      beginDoctorTurn(state);
    }
  }

  if (state.phase === 'doctorTurn' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    beginSheriffTurn(state);
  }

  if (state.phase === 'sheriffTurn' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    beginDonTurn(state);
  }

  if (state.phase === 'donTurn' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    resolveNight(state);
  }

  if (state.phase === 'morning' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    state.dayNumber += 1;
    if (finalizeIfWinner(state)) return state;
    beginDiscussion(state);
  }

  if (state.phase === 'discussion' && state.discussion.turnEndsAt && currentTime >= state.discussion.turnEndsAt) {
    moveDiscussionForward(state);
  }

  if (
    ['voting', 'runoff'].includes(state.phase) &&
    (isEveryoneVoted(state) || (state.voting.endsAt ? currentTime >= state.voting.endsAt : false))
  ) {
    resolveVoting(state);
  }

  if (state.phase === 'elimination' && state.phaseEndsAt && currentTime >= state.phaseEndsAt) {
    if (!finalizeIfWinner(state)) {
      beginNightIntro(state);
    }
  }

  return state;
};

export const cloneState = (state: GameState) => structuredClone(state);

export const getCurrentSpeakerId = (state: GameState) =>
  state.phase === 'discussion' ? state.discussion.queue[state.discussion.currentSpeakerIndex] ?? null : null;

export const getRoleForPlayer = (state: GameState, playerId: string) => state.assignments[playerId] ?? null;

export const getMafiaTeammates = (state: GameState, playerId: string) => {
  if (state.assignments[playerId] !== 'mafia') return [];
  return state.players
    .filter((player) => player.id !== playerId && state.assignments[player.id] === 'mafia')
    .map((player) => player.id);
};

export const getVoicePolicyForPlayer = (state: GameState, playerId: string): VoicePolicy => {
  const self = state.players.find((player) => player.id === playerId);
  if (!self) return { canSpeak: false, audibleFrom: [], mutedReason: 'lobby' };
  if (!self.isAlive && state.phase !== 'ended') {
    return { canSpeak: false, audibleFrom: [], mutedReason: 'eliminated' };
  }

  switch (state.phase) {
    case 'discussion': {
      const currentSpeaker = getCurrentSpeakerId(state);
      if (!currentSpeaker) return { canSpeak: false, audibleFrom: [], mutedReason: 'discussion' };
      const alive = getAlivePlayerIds(state);
      return {
        canSpeak: currentSpeaker === playerId,
        audibleFrom: alive.includes(currentSpeaker) ? [currentSpeaker] : [],
        mutedReason: currentSpeaker === playerId ? 'open' : 'notYourTurn',
      };
    }
    case 'mafiaTurn': {
      const mafiaAlive = getRoleHolders(state, 'mafia').map((player) => player.id);
      if (mafiaAlive.length <= 1) {
        return { canSpeak: false, audibleFrom: [], mutedReason: 'mafiaCoordination' };
      }
      const isMafia = state.assignments[playerId] === 'mafia';
      return {
        canSpeak: isMafia,
        audibleFrom: isMafia ? mafiaAlive.filter((id) => id !== playerId) : [],
        mutedReason: isMafia ? 'open' : 'mafiaCoordination',
      };
    }
    case 'lobby':
      return { canSpeak: false, audibleFrom: [], mutedReason: 'lobby' };
    case 'ended':
      return {
        canSpeak: self.isAlive,
        audibleFrom: getAlivePlayerIds(state).filter((id) => id !== playerId),
        mutedReason: self.isAlive ? 'open' : 'eliminated',
      };
    default:
      return { canSpeak: false, audibleFrom: [], mutedReason: 'night' };
  }
};

export const describePrivateNightIntel = (state: GameState, playerId: string) => {
  const role = getRoleForPlayer(state, playerId);

  if (role === 'sheriff' && state.night.sheriffResult && now() <= state.night.sheriffResult.visibleUntil) {
    const targetName = getPlayerName(state, state.night.sheriffResult.targetId);
    return state.night.sheriffResult.isPositive
      ? `${targetName} IS Mafia.`
      : `${targetName} is NOT Mafia.`;
  }

  if (role === 'don' && state.night.donResult && now() <= state.night.donResult.visibleUntil) {
    const targetName = getPlayerName(state, state.night.donResult.targetId);
    return state.night.donResult.isPositive
      ? `${targetName} IS the Sheriff.`
      : `${targetName} is NOT the Sheriff.`;
  }

  return null;
};

