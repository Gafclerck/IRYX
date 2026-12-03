import type { Config } from 'tailwindcss'

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    colors: {
      // Mots-clés CSS standards (primitives Radix/shadcn et SVG fill-current)
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',

      // Surfaces et texte (Clair & Sombre)
      canvas: 'rgb(var(--irix-rgb-canvas) / <alpha-value>)',
      surface: 'rgb(var(--irix-rgb-surface) / <alpha-value>)',
      raised: 'rgb(var(--irix-rgb-raised) / <alpha-value>)',
      primary: 'rgb(var(--irix-rgb-text-primary) / <alpha-value>)',
      secondary: 'rgb(var(--irix-rgb-text-secondary) / <alpha-value>)',
      subtle: 'rgb(var(--irix-rgb-border-subtle) / <alpha-value>)',
      control: 'rgb(var(--irix-rgb-border-control) / <alpha-value>)',

      // Couleur principale (accent)
      'primary-fill': 'rgb(var(--irix-rgb-primary-fill) / <alpha-value>)',
      'on-primary': 'rgb(var(--irix-rgb-on-primary) / <alpha-value>)',
      'primary-text': 'rgb(var(--irix-rgb-primary-text) / <alpha-value>)',
      'primary-fill-hover': 'rgb(var(--irix-rgb-primary-fill-hover) / <alpha-value>)',
      'primary-fill-pressed': 'rgb(var(--irix-rgb-primary-fill-pressed) / <alpha-value>)',

      // Rôles et états
      agent: 'rgb(var(--irix-rgb-agent) / <alpha-value>)',
      highlight: 'rgb(var(--irix-rgb-highlight) / <alpha-value>)',
      critical: 'rgb(var(--irix-rgb-critical) / <alpha-value>)',
      warning: 'rgb(var(--irix-rgb-warning) / <alpha-value>)',
      success: 'rgb(var(--irix-rgb-success) / <alpha-value>)',

      // Données (graphiques, 5 séries maximum)
      'chart-1': 'rgb(var(--irix-rgb-chart-1) / <alpha-value>)',
      'chart-2': 'rgb(var(--irix-rgb-chart-2) / <alpha-value>)',
      'chart-3': 'rgb(var(--irix-rgb-chart-3) / <alpha-value>)',
      'chart-4': 'rgb(var(--irix-rgb-chart-4) / <alpha-value>)',
      'chart-5': 'rgb(var(--irix-rgb-chart-5) / <alpha-value>)',

      // Alias transitoires
      /** @deprecated Utiliser `canvas` */
      ink: 'rgb(var(--irix-rgb-canvas) / <alpha-value>)',
      /** @deprecated Utiliser `surface` */
      deep: 'rgb(var(--irix-rgb-surface) / <alpha-value>)',
      /** @deprecated Utiliser `secondary` */
      teal: 'rgb(var(--irix-rgb-text-secondary) / <alpha-value>)',
      /** @deprecated Utiliser `primary-text` */
      cyan: 'rgb(var(--irix-rgb-primary-text) / <alpha-value>)',
      /** @deprecated Utiliser `primary` */
      mist: 'rgb(var(--irix-rgb-text-primary) / <alpha-value>)',
    },
    boxShadow: {
      none: 'none',
      DEFAULT: 'none',
      sm: 'none',
      md: 'none',
      lg: 'none',
      xl: 'none',
      '2xl': 'none',
      inner: 'none',
    },
    dropShadow: {
      none: 'none',
      DEFAULT: 'none',
      sm: 'none',
      md: 'none',
      lg: 'none',
      xl: 'none',
      '2xl': 'none',
    },
    extend: {
      fontFamily: {
        display: ['Plus Jakarta Sans', 'Arial', 'sans-serif'],
        body: ['Nunito Sans', 'Arial', 'sans-serif'],
        sans: ['Nunito Sans', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        display: ['32px', { lineHeight: '40px', fontWeight: '700' }],
        h1: ['24px', { lineHeight: '32px', fontWeight: '700' }],
        h2: ['20px', { lineHeight: '28px', fontWeight: '600' }],
        h3: ['16px', { lineHeight: '24px', fontWeight: '600' }],
        body: ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-strong': ['14px', { lineHeight: '20px', fontWeight: '700' }],
        small: ['12px', { lineHeight: '16px', fontWeight: '400' }],
        mono: ['13px', { lineHeight: '20px', fontWeight: '400' }],
      },
      spacing: {
        'space-1': 'var(--irix-space-1)',
        'space-2': 'var(--irix-space-2)',
        'space-3': 'var(--irix-space-3)',
        'space-4': 'var(--irix-space-4)',
        'space-5': 'var(--irix-space-5)',
        'space-6': 'var(--irix-space-6)',
        'space-7': 'var(--irix-space-7)',
        'space-8': 'var(--irix-space-8)',
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '0px',
        sm: 'var(--irix-radius-sm)',
        md: 'var(--irix-radius-md)',
        lg: 'var(--irix-radius-lg)',
        xl: '0px',
        '2xl': '0px',
        '3xl': '0px',
        full: '0px',
      },
      transitionDuration: {
        DEFAULT: 'var(--irix-motion-base)',
        fast: 'var(--irix-motion-fast)',
        base: 'var(--irix-motion-base)',
      },
    },
  },
  plugins: [],
} satisfies Config
