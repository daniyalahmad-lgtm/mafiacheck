import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      boxShadow: {
        cinematic: '0 20px 60px rgba(0, 0, 0, 0.45)',
      },
      backgroundImage: {
        glass: 'linear-gradient(120deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))',
      },
      keyframes: {
        pulseNeon: {
          '0%, 100%': { opacity: '0.25' },
          '50%': { opacity: '0.75' },
        },
      },
      animation: {
        pulseNeon: 'pulseNeon 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;

