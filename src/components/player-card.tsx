import { Crown, Mic, MicOff, Signal } from 'lucide-react';
import type { Player } from '../types/game';
import { cn } from '../lib/utils';

interface PlayerCardProps {
  player: Player;
  isCurrentSpeaker?: boolean;
  isMafiaTeammate?: boolean;
  showRoleHint?: string | null;
  canHear?: boolean;
}

export const PlayerCard = ({
  player,
  isCurrentSpeaker = false,
  isMafiaTeammate = false,
  showRoleHint,
  canHear = false,
}: PlayerCardProps) => (
  <article
    className={cn(
      'group relative overflow-hidden rounded-2xl border border-zinc-700/70 bg-zinc-900/65 p-4 backdrop-blur-xl transition-all duration-300',
      isCurrentSpeaker && 'border-emerald-400/80 shadow-[0_0_30px_rgba(16,185,129,0.25)]',
      !player.isAlive && 'grayscale',
    )}
  >
    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 transition group-hover:opacity-100" />
    <div className="relative flex items-center gap-3">
      <div
        className={cn(
          'grid h-11 w-11 place-items-center rounded-xl border text-sm font-semibold tracking-wider',
          player.isAlive
            ? 'border-zinc-500/60 bg-zinc-800 text-zinc-100'
            : 'border-zinc-700 bg-zinc-900 text-zinc-500',
        )}
        aria-hidden="true"
      >
        {player.avatar}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h4 className="truncate text-sm font-semibold text-zinc-100">{player.displayName}</h4>
          {player.isHost && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-amber-200">
              <Crown className="h-3 w-3" />
              Command
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[11px] uppercase tracking-widest text-zinc-400">
          <Signal className={cn('h-3 w-3', player.connected ? 'text-emerald-300' : 'text-zinc-500')} />
          {player.connected ? 'Online' : 'Offline'}
          {!player.isAlive ? <span className="text-rose-300">Down</span> : null}
          {showRoleHint ? <span className="text-fuchsia-300">{showRoleHint}</span> : null}
        </div>
      </div>

      <div
        className={cn(
          'rounded-full border px-2 py-1 text-[10px] uppercase tracking-wider',
          canHear
            ? 'border-emerald-300/50 bg-emerald-400/10 text-emerald-200'
            : 'border-zinc-700 bg-zinc-900 text-zinc-400',
        )}
      >
        {isCurrentSpeaker ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
      </div>
    </div>

    {isMafiaTeammate && player.isAlive ? (
      <div className="relative mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
        Syndicate ally
      </div>
    ) : null}
  </article>
);

