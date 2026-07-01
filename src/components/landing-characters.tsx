import { motion } from 'framer-motion';
import { HeartPulse, Search, Skull } from 'lucide-react';

const OPERATIVES = [
  {
    id: 'don',
    title: 'The Don',
    subtitle: 'Syndicate Command',
    detail: 'Moves quietly, votes quickly, and controls the night.',
    Icon: Skull,
    ring: 'from-rose-500/40 to-red-900/50',
  },
  {
    id: 'sheriff',
    title: 'The Sheriff',
    subtitle: 'Counter-Intel Lead',
    detail: 'Reads deception patterns and pressures the table at dawn.',
    Icon: Search,
    ring: 'from-amber-400/35 to-yellow-700/45',
  },
  {
    id: 'doctor',
    title: 'The Doctor',
    subtitle: 'Medical Override',
    detail: 'Prevents silent eliminations and shifts momentum overnight.',
    Icon: HeartPulse,
    ring: 'from-emerald-400/35 to-teal-700/45',
  },
] as const;

export const LandingCharacterShowcase = () => (
  <section className="relative mt-8 rounded-2xl border border-zinc-700/70 bg-zinc-950/55 p-4 backdrop-blur-xl">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(244,63,94,0.14),_transparent_45%)]" />
    <div className="relative mb-3 flex items-center justify-between">
      <p className="text-xs uppercase tracking-[0.25em] text-zinc-500">Key Operatives</p>
      <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-600">Live Briefing</p>
    </div>

    <div className="relative grid gap-3 md:grid-cols-3">
      {OPERATIVES.map((operative, index) => (
        <motion.article
          key={operative.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 * index, ease: 'easeOut' }}
          whileHover={{ y: -4, scale: 1.01 }}
          className="group relative overflow-hidden rounded-xl border border-zinc-700/70 bg-zinc-900/70 p-4"
        >
          <motion.div
            className={`absolute -right-10 -top-10 h-24 w-24 rounded-full bg-gradient-to-br ${operative.ring} blur-2xl`}
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.55, 0.3] }}
            transition={{ duration: 4.8 + index, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="relative">
            <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-600 bg-zinc-900">
              <operative.Icon className="h-5 w-5 text-zinc-100" />
            </div>
            <h3 className="text-base font-semibold text-zinc-100">{operative.title}</h3>
            <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-zinc-400">
              {operative.subtitle}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">{operative.detail}</p>
          </div>
        </motion.article>
      ))}
    </div>
  </section>
);

