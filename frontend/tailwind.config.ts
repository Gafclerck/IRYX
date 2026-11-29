import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    colors: {
      // Mots-clés CSS standards (primitives Radix/shadcn et SVG fill-current)
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',

      // Surfaces et texte (V1)
      canvas: 'rgb(var(--irix-rgb-black) / <alpha-value>)',
      surface: 'rgb(var(--irix-rgb-shark) / <alpha-value>)',
      raised: 'rgb(var(--irix-rgb-midnight) / <alpha-value>)',
      primary: 'rgb(var(--irix-rgb-cloud) / <alpha-value>)',
      secondary: 'rgb(var(--irix-rgb-storm) / <alpha-value>)',
      subtle: 'rgb(var(--irix-rgb-midnight) / <alpha-value>)',
      control: 'rgb(var(--irix-rgb-storm) / <alpha-value>)',

      // Couleur principale (accent)
      'primary-fill': 'rgb(var(--irix-rgb-science-blue) / <alpha-value>)',
      'on-primary': 'rgb(var(--irix-rgb-white) / <alpha-value>)',
      'primary-text': 'rgb(var(--irix-rgb-periwinkle) / <alpha-value>)',
      'primary-fill-hover': 'rgb(var(--irix-rgb-primary-fill-hover) / <alpha-value>)',
      'primary-fill-pressed': 'rgb(var(--irix-rgb-primary-fill-pressed) / <alpha-value>)',

      // Rôles et états
      agent: 'rgb(var(--irix-rgb-turquoise) / <alpha-value>)',
      highlight: 'rgb(var(--irix-rgb-acid-lime) / <alpha-value>)',
      critical: 'rgb(var(--irix-rgb-signal-red) / <alpha-value>)',
      warning: 'rgb(var(--irix-rgb-amber) / <alpha-value>)',
      success: 'rgb(var(--irix-rgb-leaf) / <alpha-value>)',

      // Données (graphiques, 5 séries maximum)
      'chart-1': 'rgb(var(--irix-rgb-periwinkle) / <alpha-value>)',
      'chart-2': 'rgb(var(--irix-rgb-turquoise) / <alpha-value>)',
      'chart-3': 'rgb(var(--irix-rgb-hot-pink) / <alpha-value>)',
      'chart-4': 'rgb(var(--irix-rgb-amber) / <alpha-value>)',
      'chart-5': 'rgb(var(--irix-rgb-storm) / <alpha-value>)',

      // Alias transitoires jusqu'aux Épics 11–15
      /** @deprecated Utiliser `canvas` (`--irix-color-bg-canvas`) */
      ink: 'rgb(var(--irix-rgb-black) / <alpha-value>)',
      /** @deprecated Utiliser `surface` (`--irix-color-bg-surface`) */
      deep: 'rgb(var(--irix-rgb-shark) / <alpha-value>)',
      /** @deprecated Utiliser `secondary` (`--irix-color-text-secondary`) */
      teal: 'rgb(var(--irix-rgb-storm) / <alpha-value>)',
      /** @deprecated Utiliser `primary-text` (`--irix-color-primary-text`) */
      cyan: 'rgb(var(--irix-rgb-periwinkle) / <alpha-value>)',
      /** @deprecated Utiliser `primary` (`--irix-color-text-primary`) */
      mist: 'rgb(var(--irix-rgb-cloud) / <alpha-value>)',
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
        sm: 'var(--irix-radius-sm)',
        md: 'var(--irix-radius-md)',
        lg: 'var(--irix-radius-lg)',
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
