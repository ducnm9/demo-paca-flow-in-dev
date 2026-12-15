import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(15,23,42,0.04), 0 12px 32px -16px rgba(15,23,42,0.18)',
        pop: '0 2px 8px rgba(15,23,42,0.06), 0 24px 48px -24px rgba(15,23,42,0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
