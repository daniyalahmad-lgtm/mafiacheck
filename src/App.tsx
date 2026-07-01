import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Copy,
  Crown,
  Gamepad2,
  Link2,
  Mic,
  MoonStar,
  Play,
  Settings2,
  ShieldCheck,
  Skull,
  UserRoundPlus,
  Users,
} from 'lucide-react';
import { AmbientBackground } from './components/ambient-background';
import { AudioSettingsPanel } from './components/audio-settings-panel';
import { LandingCharacterShowcase } from './components/landing-characters';
import { LandingSideCharacters } from './components/landing-side-characters';
import { PhaseBanner } from './components/phase-banner';
import { PlayerCard } from './components/player-card';
import { Button } from './components/ui/button';
import { Card, CardDescription, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { audioDirector } from './lib/audio';
import { Switch } from './components/ui/switch';
import { ROLE_DEFINITIONS } from './lib/roles';
import { cn, formatCountdown } from './lib/utils';
import { voiceDirector } from './lib/voice';
import {
  useCurrentSpeaker,
  useGameStore,
  useMafiaTeammates,
  useSelfRole,
} from './store/use-game-store';

const ROLE_SETUP_COPY = [
  {
    role: 'citizen',
    title: 'Citizen',
    description: 'Always active. Unlimited seats.',
  },
  {
    role: 'mafia',
    title: 'Mafia',
    description: 'Mandatory faction. 1 to 3 operatives.',
  },
  {
    role: 'doctor',
    title: 'Doctor',
    description: 'Optional support slot. Maximum 1.',
  },
  {
    role: 'sheriff',
    title: 'Sheriff',
    description: 'Optional intel slot. Maximum 1.',
  },
  {
    role: 'don',
    title: 'Don',
    description: 'Optional command slot. Maximum 1.',
  },
] as const;

const LANDING_BASE_WIDTH = 1720;
const LANDING_BASE_HEIGHT = 980;

const PhaseGlow = () => (
  <motion.div
    className="pointer-events-none absolute -top-24 right-0 h-56 w-56 rounded-full bg-rose-500/20 blur-3xl"
    animate={{ opacity: [0.3, 0.7, 0.3], scale: [1, 1.2, 1] }}
    transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
  />
);

function App() {
  const {
    bootstrapped,
    loading,
    displayName,
    roomCodeInput,
    joinError,
    roomDraft,
    screen,
    game,
    selfId,
    isHost,
    connectionStatus,
    audioSettings,
    showAudioSettings,
    roleRevealVisibleUntil,
    privateIntelText,
    voiceDiagnostics,
    bootstrap,
    unlockAudio,
    setDisplayName,
    setRoomCodeInput,
    setScreen,
    updateRoomDraft,
    createRoom,
    joinRoom,
    leaveRoom,
    dispatchAction,
    revealRole,
    updateAudioSettings,
    toggleAudioSettings,
    runTick,
  } = useGameStore();

  const selfRole = useSelfRole();
  const mafiaTeammates = useMafiaTeammates();
  const currentSpeaker = useCurrentSpeaker();
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [selectedVote, setSelectedVote] = useState<string | 'skip' | null>(null);
  const [mafiaNotes, setMafiaNotes] = useState('');
  const typingTimer = useRef<number | null>(null);
  const isLandingScreen = (screen === 'home' || screen === 'createRoom' || screen === 'joinRoom') && !game;
  const [landingScale, setLandingScale] = useState(1);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!bootstrapped) return;

    let timeoutId: number | null = null;
    let cancelled = false;
    let attempts = 0;

    const tryAutoUnlock = async () => {
      const unlocked = await unlockAudio({ withFeedback: false });
      if (cancelled || unlocked) return;
      attempts += 1;
      if (attempts < 10) {
        timeoutId = window.setTimeout(() => {
          void tryAutoUnlock();
        }, 1200);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void unlockAudio({ withFeedback: false });
      }
    };

    const onFocus = () => {
      void unlockAudio({ withFeedback: false });
    };

    void tryAutoUnlock();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [bootstrapped, unlockAudio]);

  useEffect(() => {
    const id = window.setInterval(() => {
      runTick();
    }, 500);
    return () => window.clearInterval(id);
  }, [runTick]);

  useEffect(() => {
    setSelectedTarget(null);
    setSelectedVote(null);
    setMafiaNotes('');
  }, [game?.phase]);

  useEffect(() => {
    if (!isLandingScreen) {
      setLandingScale(1);
      return;
    }

    const recalcScale = () => {
      const viewportWidth = Math.max(320, window.innerWidth - 8);
      const viewportHeight = Math.max(320, window.innerHeight - 8);
      const widthScale = viewportWidth / LANDING_BASE_WIDTH;
      const heightScale = viewportHeight / LANDING_BASE_HEIGHT;
      const next = Math.min(1, widthScale, heightScale);
      setLandingScale(Number(next.toFixed(3)));
    };

    recalcScale();
    window.addEventListener('resize', recalcScale);
    return () => window.removeEventListener('resize', recalcScale);
  }, [isLandingScreen]);

  const unlockAudioSafely = () => {
    void unlockAudio();
  };

  const countdownMs = useMemo(() => {
    if (!game) return null;
    const endsAt =
      game.phase === 'lobby'
        ? game.lobbyCountdownEndsAt
        : game.phaseEndsAt ?? game.discussion.turnEndsAt ?? game.voting.endsAt;
    if (!endsAt) return null;
    return Math.max(0, endsAt - Date.now());
  }, [game]);

  const alivePlayers = useMemo(
    () => game?.players.filter((player) => player.isAlive) ?? [],
    [game?.players],
  );

  const isDeadSpectator = Boolean(game && selfId && !game.players.find((entry) => entry.id === selfId)?.isAlive);

  const roleRevealActive = Boolean(game?.started && selfRole && (game.phase === 'roleReveal' || Date.now() < roleRevealVisibleUntil));

  const activeSpeakerId = game?.phase === 'discussion' ? currentSpeaker : null;
  const didVote = Boolean(game && selfId && game.voting.votes[selfId]);

  const targetCandidates = useMemo(() => {
    if (!game) return [];
    if (game.phase === 'mafiaTurn') {
      return game.players.filter(
        (player) => player.isAlive && game.assignments[player.id] !== 'mafia',
      );
    }
    if (['doctorTurn', 'sheriffTurn', 'donTurn'].includes(game.phase)) {
      return game.players.filter((player) => player.isAlive);
    }
    if (game.phase === 'runoff') {
      return game.players.filter((player) => game.voting.runoffCandidates.includes(player.id));
    }
    if (game.phase === 'voting') {
      return game.players.filter((player) => player.isAlive);
    }
    return [];
  }, [game]);

  const renderNightActionPanel = () => {
    if (!game || !selfRole) return null;

    const phase = game.phase;

    if (phase === 'mafiaTurn') {
      const isMafia = selfRole === 'mafia' && !isDeadSpectator;
      if (!isMafia) {
        return (
          <Card>
            <CardTitle>Citywide Silence Protocol</CardTitle>
            <CardDescription>Night channel is locked. Your microphone remains muted.</CardDescription>
          </Card>
        );
      }
      const mafiaAlive = alivePlayers.filter((player) => game.assignments[player.id] === 'mafia');
      const canCoordinate = mafiaAlive.length > 1;
      const votes = game.night.mafiaVotes;

      return (
        <Card className="space-y-4">
          <CardTitle className="flex items-center gap-2">
            <Skull className="h-5 w-5 text-rose-300" />
            Syndicate Strike Window
          </CardTitle>
          <CardDescription>
            Mark a target within {formatCountdown(countdownMs)}.{' '}
            {canCoordinate ? 'Coordinate with your cell before confirming.' : 'Solo strike authorization only.'}
          </CardDescription>

          {canCoordinate ? (
            <div className="rounded-xl border border-zinc-700/70 bg-zinc-900/65 p-3 text-xs text-zinc-300">
              <p className="mb-2 uppercase tracking-wider text-zinc-500">Real-time vote indicators</p>
              <div className="space-y-1">
                {mafiaAlive.map((member) => (
                  <p key={member.id}>
                    {member.displayName}: {votes[member.id] ? game.players.find((entry) => entry.id === votes[member.id])?.displayName : 'No vote'}
                  </p>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-2">
            {targetCandidates.map((player) => (
              <Button
                key={player.id}
                variant={selectedTarget === player.id ? 'default' : 'secondary'}
                className="justify-start"
                onClick={() => {
                  setSelectedTarget(player.id);
                  dispatchAction({ type: 'mafiaVote', targetId: player.id });
                }}
              >
                {player.displayName}
              </Button>
            ))}
          </div>

          {canCoordinate ? (
            <div className="space-y-2">
              <Input
                aria-label="Mafia coordination notes"
                value={mafiaNotes}
                onChange={(event) => {
                  setMafiaNotes(event.target.value);
                  dispatchAction({ type: 'mafiaTyping', isTyping: true });
                  if (typingTimer.current) window.clearTimeout(typingTimer.current);
                  typingTimer.current = window.setTimeout(() => {
                    dispatchAction({ type: 'mafiaTyping', isTyping: false });
                  }, 900);
                }}
                placeholder="Type while coordinating..."
              />
              <p className="text-xs text-zinc-500">
                Live typing: {game.night.typingIndicators.length ? game.night.typingIndicators.map((id) => game.players.find((p) => p.id === id)?.displayName).join(', ') : 'No activity'}
              </p>
            </div>
          ) : null}

          <Button
            className="w-full"
            onClick={() => dispatchAction({ type: 'mafiaConfirm' })}
          >
            Confirm Strike
          </Button>
        </Card>
      );
    }

    if (phase === 'doctorTurn' && selfRole === 'doctor' && !isDeadSpectator) {
      return (
        <Card className="space-y-4">
          <CardTitle>Medical Override</CardTitle>
          <CardDescription>Select one operative to shield this night cycle.</CardDescription>
          <div className="grid gap-2 sm:grid-cols-2">
            {targetCandidates.map((player) => (
              <Button
                key={player.id}
                variant={selectedTarget === player.id ? 'default' : 'secondary'}
                className="justify-start"
                onClick={() => setSelectedTarget(player.id)}
              >
                {player.displayName}
              </Button>
            ))}
          </div>
          <Button
            className="w-full"
            disabled={!selectedTarget}
            onClick={() => selectedTarget && dispatchAction({ type: 'doctorSelect', targetId: selectedTarget })}
          >
            Confirm Protection
          </Button>
        </Card>
      );
    }

    if (phase === 'sheriffTurn' && selfRole === 'sheriff' && !isDeadSpectator) {
      return (
        <Card className="space-y-4">
          <CardTitle>Sheriff Recon Sweep</CardTitle>
          <CardDescription>Investigate one operative and receive sealed intel.</CardDescription>
          <div className="grid gap-2 sm:grid-cols-2">
            {targetCandidates
              .filter((player) => player.id !== selfId)
              .map((player) => (
                <Button
                  key={player.id}
                  variant={selectedTarget === player.id ? 'default' : 'secondary'}
                  className="justify-start"
                  onClick={() => setSelectedTarget(player.id)}
                >
                  {player.displayName}
                </Button>
              ))}
          </div>
          <Button
            className="w-full"
            disabled={!selectedTarget}
            onClick={() => selectedTarget && dispatchAction({ type: 'sheriffSelect', targetId: selectedTarget })}
          >
            Confirm Recon
          </Button>
        </Card>
      );
    }

    if (phase === 'donTurn' && selfRole === 'don' && !isDeadSpectator) {
      return (
        <Card className="space-y-4">
          <CardTitle>Don Counter-Intel</CardTitle>
          <CardDescription>Trace one operative and verify Sheriff identity.</CardDescription>
          <div className="grid gap-2 sm:grid-cols-2">
            {targetCandidates
              .filter((player) => player.id !== selfId)
              .map((player) => (
                <Button
                  key={player.id}
                  variant={selectedTarget === player.id ? 'default' : 'secondary'}
                  className="justify-start"
                  onClick={() => setSelectedTarget(player.id)}
                >
                  {player.displayName}
                </Button>
              ))}
          </div>
          <Button
            className="w-full"
            disabled={!selectedTarget}
            onClick={() => selectedTarget && dispatchAction({ type: 'donSelect', targetId: selectedTarget })}
          >
            Confirm Trace
          </Button>
        </Card>
      );
    }

    return (
      <Card>
        <CardTitle>Night Operation Active</CardTitle>
        <CardDescription>
          Voice channels remain sealed while private role actions resolve automatically.
        </CardDescription>
      </Card>
    );
  };

  const renderVotingPanel = () => {
    if (!game) return null;
    if (isDeadSpectator) {
      return (
        <Card>
          <CardTitle>Observer Mode</CardTitle>
          <CardDescription>You are out of play and cannot submit a vote.</CardDescription>
        </Card>
      );
    }

    if (didVote) {
      return (
        <Card>
          <CardTitle>Ballot Locked</CardTitle>
          <CardDescription>
            Your vote is locked on{' '}
            <span className="font-semibold text-zinc-200">
              {game.voting.votes[selfId] === 'skip'
                ? 'Hold Fire'
                : game.players.find((player) => player.id === game.voting.votes[selfId])?.displayName}
            </span>
            . Waiting for remaining ballots.
          </CardDescription>
        </Card>
      );
    }

    return (
      <Card className="space-y-4">
        <CardTitle>{game.phase === 'runoff' ? 'Runoff Tribunal' : 'Cast Final Ballot'}</CardTitle>
        <CardDescription>
          {game.phase === 'runoff'
            ? 'Only tied candidates remain eligible in this tribunal.'
            : 'Select one operative for elimination, or hold fire for this cycle.'}
        </CardDescription>
        <div className="grid gap-2 sm:grid-cols-2">
          {targetCandidates.map((player) => (
            <Button
              key={player.id}
              variant={selectedVote === player.id ? 'default' : 'secondary'}
              className="justify-start"
              onClick={() => setSelectedVote(player.id)}
            >
              {player.displayName}
            </Button>
          ))}
          {game.phase === 'voting' ? (
            <Button
              variant={selectedVote === 'skip' ? 'default' : 'secondary'}
              className="justify-start"
              onClick={() => setSelectedVote('skip')}
            >
              Hold Fire
            </Button>
          ) : null}
        </div>
        <Button
          className="w-full"
          disabled={!selectedVote}
          onClick={() => selectedVote && dispatchAction({ type: 'castVote', target: selectedVote })}
        >
          Lock Ballot
        </Button>
      </Card>
    );
  };

  const renderPhasePanel = () => {
    if (!game) return null;
    if (['mafiaTurn', 'doctorTurn', 'sheriffTurn', 'donTurn', 'nightIntro'].includes(game.phase)) {
      return renderNightActionPanel();
    }
    if (game.phase === 'discussion') {
      const speakerId = game.discussion.queue[game.discussion.currentSpeakerIndex];
      const isSpeaker = speakerId === selfId;
      return (
        <Card className="space-y-4">
          <CardTitle>Speaking Order</CardTitle>
          <CardDescription>
            Only the active speaker is unmuted, with a hard 30-second window.
          </CardDescription>

          <ol className="space-y-2 text-sm">
            {game.discussion.queue.map((playerId, idx) => {
              const player = game.players.find((entry) => entry.id === playerId);
              if (!player) return null;
              const isCurrent = idx === game.discussion.currentSpeakerIndex;
              return (
                <li
                  key={playerId}
                  className={cn(
                    'rounded-xl border px-3 py-2',
                    isCurrent
                      ? 'border-emerald-300/60 bg-emerald-500/15 text-emerald-100'
                      : 'border-zinc-700/70 bg-zinc-900/60 text-zinc-300',
                  )}
                >
                  {player.displayName}
                </li>
              );
            })}
          </ol>

          {isSpeaker ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => dispatchAction({ type: 'discussionContinue' })}>
                Continue Floor
              </Button>
              <Button onClick={() => dispatchAction({ type: 'discussionEndTurn' })}>Yield Floor</Button>
            </div>
          ) : (
            <div className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-3 text-sm text-zinc-400">
              Awaiting active speaker...
            </div>
          )}
        </Card>
      );
    }
    if (game.phase === 'voting' || game.phase === 'runoff') return renderVotingPanel();
    if (game.phase === 'morning') {
      const victimName = game.night.resolvedVictim
        ? game.players.find((player) => player.id === game.night.resolvedVictim)?.displayName
        : null;
      return (
        <Card>
          <CardTitle>Dawn Situation Report</CardTitle>
          <CardDescription>
            {game.night.resolvedVictim && !game.night.doctorSaved
              ? `Fatal incident confirmed. ${victimName} did not survive the night.`
              : game.night.resolvedVictim && game.night.doctorSaved
                ? 'Kill attempt intercepted. Medical intervention was successful.'
                : 'No confirmed casualties in this cycle.'}
          </CardDescription>
        </Card>
      );
    }
    if (game.phase === 'elimination') {
      const eliminatedPlayer = game.elimination
        ? game.players.find((player) => player.id === game.elimination?.playerId)
        : null;
      return (
        <Card className="space-y-2">
          <CardTitle>Elimination Dossier</CardTitle>
          <CardDescription>
            {eliminatedPlayer
              ? `${eliminatedPlayer.displayName} was eliminated and revealed as ${game.elimination?.role.toUpperCase()}.`
              : 'No elimination dossier available.'}
          </CardDescription>
        </Card>
      );
    }

    return (
      <Card>
        <CardTitle>Phase Transition</CardTitle>
        <CardDescription>Preparing next operation sequence...</CardDescription>
      </Card>
    );
  };

  if (!bootstrapped) {
    return (
      <div className="relative min-h-screen overflow-hidden bg-zinc-950 text-zinc-100">
        <AmbientBackground />
        <div className="relative z-10 mx-auto grid min-h-screen max-w-3xl place-items-center p-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-2xl border border-zinc-700/70 bg-zinc-900/70 px-8 py-6 text-center"
          >
            <h1 className="text-2xl font-semibold tracking-wide">Initializing Command Grid...</h1>
            <p className="mt-2 text-sm text-zinc-400">Restoring your profile, room state, and audio calibration.</p>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100',
        isLandingScreen ? 'h-dvh overflow-hidden pb-0' : 'pb-16',
      )}
      onPointerDownCapture={unlockAudioSafely}
    >
      <AmbientBackground />
      <PhaseGlow />
      <LandingSideCharacters active={isLandingScreen} scale={landingScale} />

      <div
        className="relative z-10 mx-auto max-w-7xl p-4 sm:p-6 lg:p-10"
        style={
          isLandingScreen
            ? {
                transform: `scale(${landingScale})`,
                transformOrigin: 'top center',
              }
            : undefined
        }
      >
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-700/80 bg-zinc-900/60 px-4 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-rose-600 to-red-900 text-zinc-100">
              <MoonStar className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-wide">Syndicate Protocol</h1>
              <p className="text-xs uppercase tracking-widest text-zinc-400">Blackfile Command Network</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'rounded-full border px-3 py-1 text-xs uppercase tracking-widest',
                connectionStatus === 'connected'
                  ? 'border-emerald-300/50 bg-emerald-400/10 text-emerald-200'
                  : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
                    ? 'border-amber-300/40 bg-amber-400/10 text-amber-200'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400',
              )}
            >
              {connectionStatus}
            </span>
            {game?.started ? (
              <Button size="sm" variant="secondary" onClick={revealRole}>
                <ShieldCheck className="h-4 w-4" />
                Role Card
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={toggleAudioSettings}>
              <Settings2 className="h-4 w-4" />
              Audio Suite
            </Button>
            {game ? (
              <Button size="sm" variant="ghost" onClick={() => void leaveRoom()}>
                Exit
              </Button>
            ) : null}
          </div>
        </header>

        {showAudioSettings ? (
          <div className="mb-6">
            <AudioSettingsPanel
              settings={audioSettings}
              onChange={updateAudioSettings}
              onSpeakerTest={() => audioDirector.playSfx('confirm')}
              onMicrophoneTest={() => {
                const status = voiceDirector.diagnostics.streamReady
                  ? 'Comms channel is live.'
                  : 'Comms channel unavailable. Verify microphone permissions.';
                audioDirector.speak(status);
              }}
            />
          </div>
        ) : null}

        <AnimatePresence mode="wait">
          {isLandingScreen ? (
            <motion.main
              key="landing"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]"
            >
              <Card className="relative overflow-hidden p-8">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(244,63,94,0.2),_transparent_45%)]" />
                <motion.div
                  className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full bg-rose-500/20 blur-3xl"
                  animate={{ x: [0, -24, 12, 0], y: [0, 18, -12, 0], opacity: [0.25, 0.45, 0.25] }}
                  transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.div
                  className="pointer-events-none absolute -left-24 bottom-4 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl"
                  animate={{ x: [0, 20, -14, 0], y: [0, -18, 10, 0], opacity: [0.2, 0.38, 0.2] }}
                  transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.div
                  className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(120deg,rgba(255,255,255,0.05)_0px,rgba(255,255,255,0.02)_1px,transparent_2px,transparent_14px)]"
                  animate={{ x: ['0%', '8%', '0%'] }}
                  transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
                />
                <div className="relative">
                  <p className="text-xs uppercase tracking-[0.25em] text-zinc-400">Midnight Briefing</p>
                  <h2 className="mt-4 text-4xl font-semibold leading-tight text-zinc-100 md:text-5xl">
                    A high-stakes war of trust, deception, and precision.
                  </h2>
                  <p className="mt-4 max-w-2xl text-zinc-300">
                    Build your table, command the room, and survive cinematic rounds of private intel,
                    controlled speaking rights, and ruthless voting pressure.
                  </p>

                  <div className="mt-8 grid gap-3 sm:grid-cols-2">
                    <Button
                      className="w-full"
                      size="lg"
                      onClick={() => {
                        setScreen('createRoom');
                      }}
                    >
                      <Gamepad2 className="h-4 w-4" />
                      Open War Room
                    </Button>
                    <Button
                      className="w-full"
                      size="lg"
                      variant="secondary"
                      onClick={() => {
                        setScreen('joinRoom');
                      }}
                    >
                      <UserRoundPlus className="h-4 w-4" />
                      Enter War Room
                    </Button>
                  </div>
                  <LandingCharacterShowcase />
                </div>
              </Card>

              <Card className="space-y-4 p-6">
                <CardTitle>Agent Alias</CardTitle>
                <CardDescription>Choose the name that will represent you in the operation.</CardDescription>
                <Input
                  aria-label="Agent Alias"
                  value={displayName}
                  placeholder="Enter your alias"
                  onChange={(event) => setDisplayName(event.target.value)}
                />

                {screen === 'createRoom' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">War Room Configuration</CardTitle>
                      <Button size="sm" variant="ghost" onClick={() => setScreen('home')}>
                        <ArrowLeft className="h-4 w-4" />
                        Return
                      </Button>
                    </div>

                    <Input
                      aria-label="War Room Name"
                      value={roomDraft.roomName}
                      onChange={(event) => updateRoomDraft({ roomName: event.target.value })}
                      placeholder="War room name"
                    />

                    <label className="block text-xs uppercase tracking-widest text-zinc-400">
                      Agent Capacity ({roomDraft.maxPlayers})
                    </label>
                    <input
                      type="range"
                      min={4}
                      max={20}
                      value={roomDraft.maxPlayers}
                      onChange={(event) => updateRoomDraft({ maxPlayers: Number(event.target.value) })}
                      className="w-full accent-rose-500"
                    />

                    <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2 text-sm">
                      Private Channel
                      <Switch
                        checked={roomDraft.isPrivate}
                        onCheckedChange={(checked) => updateRoomDraft({ isPrivate: checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2 text-sm">
                      Voice Comms
                      <Switch
                        checked={roomDraft.voiceChatEnabled}
                        onCheckedChange={(checked) => updateRoomDraft({ voiceChatEnabled: checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2 text-sm">
                      Auto Launch Timer
                      <Switch
                        checked={roomDraft.autoStartCountdown}
                        onCheckedChange={(checked) => updateRoomDraft({ autoStartCountdown: checked })}
                      />
                    </label>

                    <div className="rounded-xl border border-zinc-700/70 bg-zinc-900/60 p-3">
                      <p className="mb-2 text-xs uppercase tracking-wider text-zinc-500">Faction Balance</p>
                      <div className="space-y-2 text-sm">
                        <label className="flex items-center justify-between">
                          Mafia Seats ({roomDraft.mafiaCount})
                          <input
                            type="range"
                            min={1}
                            max={3}
                            value={roomDraft.mafiaCount}
                            onChange={(event) =>
                              updateRoomDraft({ mafiaCount: Number(event.target.value) as 1 | 2 | 3 })
                            }
                            className="ml-3 w-28 accent-rose-500"
                          />
                        </label>
                        <label className="flex items-center justify-between">
                          Doctor Slot
                          <Switch
                            checked={roomDraft.doctorEnabled}
                            onCheckedChange={(checked) => updateRoomDraft({ doctorEnabled: checked })}
                          />
                        </label>
                        <label className="flex items-center justify-between">
                          Sheriff Slot
                          <Switch
                            checked={roomDraft.sheriffEnabled}
                            onCheckedChange={(checked) => updateRoomDraft({ sheriffEnabled: checked })}
                          />
                        </label>
                        <label className="flex items-center justify-between">
                          Don Slot
                          <Switch
                            checked={roomDraft.donEnabled}
                            onCheckedChange={(checked) => updateRoomDraft({ donEnabled: checked })}
                          />
                        </label>
                      </div>
                    </div>

                    <Button className="w-full" disabled={loading} onClick={() => void createRoom()}>
                      {loading ? 'Establishing Channel...' : 'Launch War Room'}
                    </Button>
                  </div>
                ) : null}

                {screen === 'joinRoom' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">War Room Access</CardTitle>
                      <Button size="sm" variant="ghost" onClick={() => setScreen('home')}>
                        <ArrowLeft className="h-4 w-4" />
                        Return
                      </Button>
                    </div>
                    <Input
                      aria-label="Access Code"
                      value={roomCodeInput}
                      onChange={(event) => setRoomCodeInput(event.target.value)}
                      placeholder="Access code (e.g. MK7Q92)"
                      maxLength={6}
                    />
                    <Button className="w-full" disabled={loading} onClick={() => void joinRoom()}>
                      {loading ? 'Securing Access...' : 'Enter Operation'}
                    </Button>
                  </div>
                ) : null}

                {joinError ? (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                    {joinError}
                  </div>
                ) : null}
              </Card>

              <Card className="lg:col-span-2">
                <CardTitle>Role Intelligence Board</CardTitle>
                <div className="mt-3 grid gap-2 md:grid-cols-2 lg:grid-cols-5">
                  {ROLE_SETUP_COPY.map((role) => (
                    <div key={role.role} className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-3">
                      <p className="text-sm font-semibold text-zinc-100">{role.title}</p>
                      <p className="mt-1 text-xs text-zinc-400">{role.description}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </motion.main>
          ) : null}

          {screen === 'lobby' && game ? (
            <motion.main
              key="lobby"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-5"
            >
              <PhaseBanner game={game} countdownMs={countdownMs} />
              <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>{game.settings.roomName}</CardTitle>
                      <CardDescription>
                        Access Code: <span className="font-mono text-zinc-200">{game.roomCode}</span>
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          await navigator.clipboard.writeText(game.roomCode);
                        }}
                      >
                        <Copy className="h-4 w-4" />
                        Copy Code
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          if (navigator.share) {
                            await navigator.share({
                              title: 'Syndicate Protocol Invitation',
                              text: `You are invited to a war room: ${game.roomCode}`,
                            });
                          }
                        }}
                      >
                        <Link2 className="h-4 w-4" />
                        Share Invite
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {game.players.map((player) => (
                      <PlayerCard key={player.id} player={player} />
                    ))}
                  </div>
                </Card>

                <Card className="space-y-4">
                  <CardTitle>Command Console</CardTitle>
                  <CardDescription>
                    {isHost
                      ? 'You hold command authority. Launch now or allow auto deployment.'
                      : 'Awaiting host authorization to begin.'}
                  </CardDescription>

                  <div className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-3 text-sm text-zinc-300">
                    <p>
                      Agents: {game.players.length}/{game.settings.maxPlayers}
                    </p>
                    <p>Voice Comms: {game.settings.voiceChatEnabled ? 'Online' : 'Offline'}</p>
                    <p>Auto Launch: {game.settings.autoStartCountdown ? 'Online' : 'Offline'}</p>
                    {game.lobbyCountdownEndsAt ? (
                      <p className="mt-2 text-rose-200">
                        Auto deployment in {formatCountdown(Math.max(0, game.lobbyCountdownEndsAt - Date.now()))}
                      </p>
                    ) : null}
                  </div>

                  {isHost ? (
                    <Button
                      className="w-full"
                      disabled={game.players.length < 4}
                      onClick={() => dispatchAction({ type: 'startGame' })}
                    >
                      <Play className="h-4 w-4" />
                      Commence Operation
                    </Button>
                  ) : (
                    <div className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-3 text-sm text-zinc-400">
                      Standing by for command...
                    </div>
                  )}
                </Card>
              </div>
            </motion.main>
          ) : null}

          {(screen === 'game' || screen === 'end') && game ? (
            <motion.main
              key="game"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-5"
            >
              <PhaseBanner game={game} countdownMs={countdownMs} />
              {roleRevealActive && selfRole ? (
                <motion.section
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-2xl border border-zinc-700/70 bg-zinc-900/80 p-6 text-center backdrop-blur-xl"
                >
                  <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Your Role</p>
                  <h2 className="mt-2 text-4xl font-semibold text-zinc-100">
                    {ROLE_DEFINITIONS[selfRole].title}
                  </h2>
                  <p className="mt-2 text-zinc-300">{ROLE_DEFINITIONS[selfRole].description}</p>
                  <p className="mt-1 text-sm text-zinc-400">{ROLE_DEFINITIONS[selfRole].winCondition}</p>
                  {isHost && game.phase === 'roleReveal' ? (
                    <Button className="mt-4" variant="secondary" onClick={() => dispatchAction({ type: 'skipRoleReveal' })}>
                      Skip Reveal Sequence
                    </Button>
                  ) : null}
                </motion.section>
              ) : null}

              <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr_0.75fr]">
                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Operatives
                    </CardTitle>
                    <p className="text-xs uppercase tracking-widest text-zinc-500">
                      {alivePlayers.length} Active
                    </p>
                  </div>

                  <div className="grid gap-2">
                    {game.players.map((player) => (
                      <PlayerCard
                        key={player.id}
                        player={player}
                        isCurrentSpeaker={activeSpeakerId === player.id}
                        isMafiaTeammate={mafiaTeammates.includes(player.id)}
                        canHear={activeSpeakerId ? activeSpeakerId === player.id : false}
                      />
                    ))}
                  </div>
                </Card>

                <div className="space-y-4">
                  {renderPhasePanel()}
                  {isDeadSpectator ? (
                    <Card className="border-red-500/40 bg-red-500/10">
                      <CardTitle className="flex items-center gap-2 text-red-100">
                        <AlertTriangle className="h-4 w-4" />
                        You were eliminated.
                      </CardTitle>
                      <CardDescription className="text-red-200/80">
                        Observer mode active. Comms and voting privileges are revoked.
                      </CardDescription>
                    </Card>
                  ) : null}
                </div>

                <div className="space-y-4">
                  <Card className="space-y-3">
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-4 w-4" />
                      Narrator Log
                    </CardTitle>
                    <div className="max-h-64 space-y-2 overflow-auto pr-1 text-sm">
                      {[...game.announcements].reverse().map((announcement) => (
                        <div key={announcement.id} className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-2">
                          <p className="text-zinc-200">{announcement.text}</p>
                          <p className="mt-1 text-[10px] uppercase tracking-wider text-zinc-500">{announcement.tone}</p>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="space-y-2">
                    <CardTitle>Private Intel Feed</CardTitle>
                    <CardDescription>
                      {privateIntelText ?? 'No active private intel at this time.'}
                    </CardDescription>
                  </Card>

                  <Card className="space-y-2">
                    <CardTitle className="flex items-center gap-2">
                      <Mic className="h-4 w-4" />
                      Comms Diagnostics
                    </CardTitle>
                    <div className="space-y-1 text-xs text-zinc-300">
                      <p>Mic ready: {voiceDiagnostics.streamReady ? 'Online' : 'Offline'}</p>
                      <p>Connected channels: {voiceDiagnostics.peersConnected}</p>
                      <p>Transmit authority: {voiceDiagnostics.canSpeak ? 'Granted' : 'Muted'}</p>
                      <p>Voice system: {voiceDiagnostics.microphoneEnabled ? 'Enabled' : 'Disabled'}</p>
                    </div>
                  </Card>
                </div>
              </div>

              {game.phase === 'ended' || screen === 'end' ? (
                <Card
                  className={cn(
                    'space-y-4',
                    game.winner === 'citizens'
                      ? 'border-emerald-400/40 bg-emerald-500/10'
                      : 'border-red-500/40 bg-red-500/10',
                  )}
                >
                  <CardTitle className="text-2xl">
                    {game.winner === 'citizens' ? 'Citizens Victory' : 'Syndicate Victory'}
                  </CardTitle>
                  <CardDescription>
                    {game.winner === 'citizens'
                      ? 'All Mafia operatives were neutralized.'
                      : 'The Syndicate has seized control of the city.'}
                  </CardDescription>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {game.players.map((player) => (
                      <div
                        key={player.id}
                        className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-3 text-sm"
                      >
                        <p className="font-semibold text-zinc-100">{player.displayName}</p>
                        <p className="text-zinc-400">{game.assignments[player.id]?.toUpperCase()}</p>
                        <p className={cn(player.isAlive ? 'text-emerald-300' : 'text-rose-300')}>
                          {player.isAlive ? 'Active' : 'Eliminated'}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isHost ? (
                      <Button onClick={() => dispatchAction({ type: 'playAgain' })}>
                        <Crown className="h-4 w-4" />
                        Run It Back
                      </Button>
                    ) : null}
                    <Button variant="secondary" onClick={() => void leaveRoom()}>
                      Return to Main Menu
                    </Button>
                  </div>
                </Card>
              ) : null}
            </motion.main>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default App;
