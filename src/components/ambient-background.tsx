import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import cityLeft from '../assets/weather/city-left.jpg';
import cityMain from '../assets/weather/city-main.jpg';
import cityRight from '../assets/weather/city-right.jpg';

interface RainDrop {
  id: string;
  left: number;
  top: number;
  duration: number;
  delay: number;
  length: number;
  opacity: number;
  drift: number;
  angle: number;
}

const seededRandom = (index: number, salt: number) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

const buildRainLayer = (
  count: number,
  salt: number,
  config: { minDuration: number; maxDuration: number; minLength: number; maxLength: number; opacity: number },
): RainDrop[] =>
  Array.from({ length: count }).map((_, index) => {
    const spread = seededRandom(index, salt + 2);
    const speed = seededRandom(index, salt + 7);
    const size = seededRandom(index, salt + 11);
    const phase = seededRandom(index, salt + 17);
    const offset = seededRandom(index, salt + 23);

    return {
      id: `rain-${salt}-${index}`,
      left: spread * 102 - 1,
      top: offset * 100,
      duration: config.minDuration + speed * (config.maxDuration - config.minDuration),
      delay: -phase * (config.maxDuration + 1.8),
      length: config.minLength + size * (config.maxLength - config.minLength),
      opacity: config.opacity * (0.65 + seededRandom(index, salt + 31) * 0.35),
      drift: -34 - seededRandom(index, salt + 37) * 28,
      angle: 14 + seededRandom(index, salt + 41) * 8,
    };
  });

const RAIN_BACK = buildRainLayer(120, 19, {
  minDuration: 1.8,
  maxDuration: 2.7,
  minLength: 42,
  maxLength: 84,
  opacity: 0.2,
});

const RAIN_FRONT = buildRainLayer(150, 41, {
  minDuration: 1.25,
  maxDuration: 2.05,
  minLength: 60,
  maxLength: 112,
  opacity: 0.34,
});

export const AmbientBackground = () => (
  <div className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(120,22,32,0.18),_rgba(8,8,10,0.96)_44%,_rgba(1,1,2,1)_100%)]" />

    <motion.div
      className="absolute inset-0 bg-[radial-gradient(circle_at_30%_18%,_rgba(244,63,94,0.14),_transparent_44%)]"
      animate={{ opacity: [0.34, 0.54, 0.38, 0.34] }}
      transition={{ duration: 13.5, repeat: Infinity, ease: 'easeInOut' }}
    />
    <motion.div
      className="absolute inset-0 bg-[radial-gradient(circle_at_74%_24%,_rgba(255,255,255,0.06),_transparent_46%)]"
      animate={{ opacity: [0.12, 0.3, 0.16] }}
      transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
    />

    {/* Real city photo layers (faded + animated + raised above bottom) */}
    <motion.div
      className="absolute inset-[-6%] bg-cover bg-center"
      style={{
        backgroundImage: `url(${cityMain})`,
        opacity: 0.32,
        filter: 'grayscale(0.28) saturate(0.58) brightness(0.46) contrast(1.06)',
        maskImage:
          'linear-gradient(to top, black 0%, black 82%, rgba(0,0,0,0.7) 92%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to top, black 0%, black 82%, rgba(0,0,0,0.7) 92%, transparent 100%)',
      }}
      animate={{ x: [0, -22, 14, 0], y: [0, 8, 0] }}
      transition={{ duration: 42, repeat: Infinity, ease: 'easeInOut' }}
    />

    <motion.div
      className="absolute inset-y-[-8%] -left-[14%] w-[58%] bg-cover bg-center"
      style={{
        backgroundImage: `url(${cityLeft})`,
        opacity: 0.26,
        filter: 'grayscale(0.3) saturate(0.56) brightness(0.44) contrast(1.08)',
        maskImage:
          'linear-gradient(to right, black 0%, black 66%, rgba(0,0,0,0.65) 82%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to right, black 0%, black 66%, rgba(0,0,0,0.65) 82%, transparent 100%)',
      }}
      animate={{ x: [0, 14, -8, 0], y: [0, -6, 0] }}
      transition={{ duration: 31, repeat: Infinity, ease: 'easeInOut' }}
    />

    <motion.div
      className="absolute inset-y-[-8%] -right-[14%] w-[58%] bg-cover bg-center"
      style={{
        backgroundImage: `url(${cityRight})`,
        opacity: 0.24,
        filter: 'grayscale(0.32) saturate(0.54) brightness(0.42) contrast(1.08)',
        maskImage:
          'linear-gradient(to left, black 0%, black 66%, rgba(0,0,0,0.65) 82%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to left, black 0%, black 66%, rgba(0,0,0,0.65) 82%, transparent 100%)',
      }}
      animate={{ x: [0, -16, 8, 0], y: [0, -4, 0] }}
      transition={{ duration: 34, repeat: Infinity, ease: 'easeInOut' }}
    />

    <motion.div
      className="absolute inset-x-[-12%] bottom-[-8%] h-[56%] bg-cover bg-center"
      style={{
        backgroundImage: `url(${cityLeft})`,
        opacity: 0.16,
        filter: 'grayscale(0.35) saturate(0.5) brightness(0.36) contrast(1.05)',
        maskImage: 'linear-gradient(to top, black 0%, black 64%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to top, black 0%, black 64%, transparent 100%)',
      }}
      animate={{ x: [0, 24, -16, 0] }}
      transition={{ duration: 47, repeat: Infinity, ease: 'easeInOut' }}
    />

    <div className="absolute inset-x-0 bottom-0 h-[36%] bg-[linear-gradient(to_top,rgba(1,1,2,0.9),rgba(5,5,7,0.42),transparent)]" />

    <div className="absolute inset-0 overflow-hidden">
      {RAIN_BACK.map((drop) => {
        const style = {
          left: `${drop.left}%`,
          top: `${drop.top}%`,
          height: `${drop.length}px`,
          opacity: drop.opacity,
          animationDuration: `${drop.duration}s`,
          animationDelay: `${drop.delay}s`,
          '--rain-drift': `${drop.drift}px`,
          '--rain-angle': `${drop.angle}deg`,
        } as CSSProperties;

        return (
          <span
            key={drop.id}
            className="rain-drop absolute w-px bg-gradient-to-b from-white/0 via-zinc-200/35 to-white/0"
            style={style}
          />
        );
      })}

      {RAIN_FRONT.map((drop) => {
        const style = {
          left: `${drop.left}%`,
          top: `${drop.top}%`,
          height: `${drop.length}px`,
          opacity: drop.opacity,
          animationDuration: `${drop.duration}s`,
          animationDelay: `${drop.delay}s`,
          '--rain-drift': `${drop.drift}px`,
          '--rain-angle': `${drop.angle}deg`,
        } as CSSProperties;

        return (
          <span
            key={drop.id}
            className="rain-drop absolute w-[1.1px] bg-gradient-to-b from-white/0 via-zinc-100/58 to-white/0"
            style={style}
          />
        );
      })}
    </div>

    <motion.div
      className="absolute inset-0 bg-[radial-gradient(circle,_rgba(255,255,255,0.85)_0%,_rgba(255,255,255,0.18)_25%,_transparent_62%)] mix-blend-screen"
      animate={{ opacity: [0, 0, 0.48, 0.08, 0, 0.56, 0.12, 0, 0] }}
      transition={{ duration: 6.4, repeat: Infinity, times: [0, 0.59, 0.62, 0.64, 0.7, 0.73, 0.75, 0.78, 1] }}
    />
    <motion.div
      className="absolute inset-0 bg-[radial-gradient(circle_at_16%_14%,_rgba(255,255,255,0.7)_0%,_transparent_52%)] mix-blend-screen"
      animate={{ opacity: [0, 0, 0.18, 0.04, 0, 0.24, 0.05, 0] }}
      transition={{ duration: 9.8, repeat: Infinity, delay: 1.2, times: [0, 0.73, 0.76, 0.78, 0.84, 0.87, 0.89, 1] }}
    />
    <motion.div
      className="absolute -top-16 left-[18%] h-[130%] w-[2px] bg-gradient-to-b from-white/0 via-white/85 to-white/0 blur-[1px] mix-blend-screen"
      style={{ transform: 'rotate(18deg)' }}
      animate={{ opacity: [0, 0, 0.82, 0.14, 0, 0] }}
      transition={{ duration: 8.6, repeat: Infinity, delay: 2.1, times: [0, 0.78, 0.8, 0.82, 0.85, 1] }}
    />
    <motion.div
      className="absolute -top-20 right-[24%] h-[136%] w-[2px] bg-gradient-to-b from-white/0 via-white/75 to-white/0 blur-[1px] mix-blend-screen"
      style={{ transform: 'rotate(-12deg)' }}
      animate={{ opacity: [0, 0, 0.72, 0.12, 0, 0] }}
      transition={{ duration: 10.2, repeat: Infinity, delay: 3.4, times: [0, 0.81, 0.83, 0.85, 0.88, 1] }}
    />
  </div>
);

