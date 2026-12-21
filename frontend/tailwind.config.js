/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--c-paper) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        elevated: 'rgb(var(--c-elevated) / <alpha-value>)',
        sand: 'rgb(var(--c-sand) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        borderWarm: 'rgb(var(--c-border) / <alpha-value>)',
        teal: {
          DEFAULT: 'rgb(var(--c-teal) / <alpha-value>)',
          dark: 'rgb(var(--c-teal-dark) / <alpha-value>)',
          soft: 'rgb(var(--c-teal) / var(--a-soft))',
        },
        lavender: {
          DEFAULT: 'rgb(var(--c-lavender) / <alpha-value>)',
          soft: 'rgb(var(--c-lavender) / var(--a-soft))',
        },
        amberFlag: {
          DEFAULT: 'rgb(var(--c-amber) / <alpha-value>)',
          soft: 'rgb(var(--c-amber) / var(--a-soft))',
        },
        crimsonGuard: {
          DEFAULT: 'rgb(var(--c-rose) / <alpha-value>)',
          soft: 'rgb(var(--c-rose) / var(--a-soft))',
        },
        sageOk: {
          DEFAULT: 'rgb(var(--c-sage) / <alpha-value>)',
          soft: 'rgb(var(--c-sage) / var(--a-soft))',
        },
      },
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        editorial: 'var(--shadow-editorial)',
        glow: 'var(--shadow-glow)',
      },
    },
  },
  plugins: [],
};
