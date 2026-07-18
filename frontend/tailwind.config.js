/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        /* ── Civic Blue (primary) ──────────────────── */
        civic: {
          50:  '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
        /* ── Civic Green (success / resolved) ─────── */
        leaf: {
          50:  '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        /* ── Authority Navy (official / auth) ─────── */
        navy: {
          50:  '#f0f4ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#1e1b4b',
          900: '#0f0d2e',
        },
      },
      borderRadius: {
        '2xl':  '1rem',
        '3xl':  '1.5rem',
        '4xl':  '2rem',
      },
      boxShadow: {
        'glass':  '0 8px 32px 0 rgba(31, 38, 135, 0.10)',
        'glass-lg': '0 16px 48px 0 rgba(31, 38, 135, 0.15)',
        'card':   '0 4px 24px 0 rgba(37, 99, 235, 0.08)',
        'card-lg':'0 8px 40px 0 rgba(37, 99, 235, 0.12)',
      },
      backgroundImage: {
        'auth-gradient':
          'linear-gradient(135deg, #eff6ff 0%, #e0e7ff 40%, #ecfdf5 100%)',
        'authority-gradient':
          'linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #1e40af 100%)',
        'card-shine':
          'linear-gradient(135deg, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0.4) 100%)',
      },
      backdropBlur: {
        xs: '2px',
        '2xl': '40px',
      },
      animation: {
        'blob':       'blob 8s infinite',
        'fade-up':    'fade-up 0.5s ease forwards',
        'spin-slow':  'spin 2s linear infinite',
        'pulse-dot':  'pulse-dot 1.4s infinite',
      },
      keyframes: {
        blob: {
          '0%, 100%': { transform: 'translate(0,0) scale(1)' },
          '33%':      { transform: 'translate(30px,-30px) scale(1.1)' },
          '66%':      { transform: 'translate(-20px,20px) scale(0.95)' },
        },
        'fade-up': {
          '0%':   { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-dot': {
          '0%,80%,100%': { transform: 'scale(0)', opacity: '0.3' },
          '40%':         { transform: 'scale(1)',   opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
