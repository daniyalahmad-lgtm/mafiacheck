import { motion } from 'framer-motion';
import type { GameState } from '../types/game';
import { formatCountdown } from '../lib/utils';

const PHASE_COPY: Record<GameState['phase'], { title: string; subtitle: string }> = {
  home: { title: 'Operational Setup', subtitle: 'Choose your alias and lock your entry.' },
  lobby: { title: 'War Room Lobby', subtitle: 'Operatives are assembling before deployment.' },
  roleReveal: { title: 'Role Intelligence', subtitle: 'Memorize your directive before first contact.' },
  nightIntro: { title: 'Nightfall Protocol', subtitle: 'The city goes dark and the operation begins.' },
  mafiaTurn: { title: 'Mafia Directive', subtitle: 'Syndicate operatives align on a target.' },
  doctorTurn: { title: 'Medical Override', subtitle: 'The Doctor selects one life to protect.' },
  sheriffTurn: { title: 'Sheriff Investigation', subtitle: 'One suspect is scanned for Mafia alignment.' },
  donTurn: { title: 'Don Recon', subtitle: 'The Don hunts for the Sheriff.' },
  morning: { title: 'Dawn Briefing', subtitle: 'The city receives the overnight report.' },
  discussion: { title: 'Open Floor', subtitle: 'Living players speak in controlled sequence.' },
  voting: { title: 'Sentencing Vote', subtitle: 'Cast one final vote or hold fire.' },
  runoff: { title: 'Runoff Tribunal', subtitle: 'Only tied candidates remain on the ballot.' },
  elimination: { title: 'Execution Report', subtitle: 'The table receives the final verdict.' },
  ended: { title: 'Operation Closed', subtitle: 'Control of the city has been decided.' },
};

interface PhaseBannerProps {
  game: GameState;
  countdownMs: number | null;
}

export const PhaseBanner = ({ game, countdownMs }: PhaseBannerProps) => {
  const copy = PHASE_COPY[game.phase];
  return (
    <motion.section
      key={game.phase}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="relative overflow-hidden rounded-2xl border border-zinc-700/70 bg-zinc-900/70 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.35)] backdrop-blur-2xl"
    >
      <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(244,63,94,0.14),transparent_45%,rgba(56,189,248,0.08)_90%)]" />
      <div className="relative flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Cycle {Math.max(1, game.dayNumber)}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100">{copy.title}</h2>
          <p className="mt-1 text-sm text-zinc-400">{copy.subtitle}</p>
        </div>
        {countdownMs !== null ? (
          <div className="rounded-xl border border-zinc-600/70 bg-zinc-950/80 px-4 py-2 text-right">
            <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">Time Remaining</p>
            <p className="font-mono text-2xl text-rose-200">{formatCountdown(countdownMs)}</p>
          </div>
        ) : null}
      </div>
    </motion.section>
  );
};

