import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import tailwindConfig from '../../tailwind.config'
import { palette, tokens } from '../styles/tokens'
import tokensJson from '../styles/tokens.json'
import { IRIX_LOGOS, IRIX_LOGO_ASSETS, type IrixLogoVariant } from '../assets/logos'

const FRONTEND_ROOT = path.resolve(__dirname, '../..')

const EXPECTED_LIGHT_COLORS = {
  'bg-canvas': '#F6F8FA',
  'bg-surface': '#FFFFFF',
  'bg-raised': '#EEF2F6',
  'text-primary': '#111827',
  'text-secondary': '#4B5563',
  'border-subtle': '#E2E8F0',
  'border-control': '#94A3B8',
  'primary-fill': '#0B64DD',
  'on-primary': '#FFFFFF',
  'primary-text': '#0B64DD',
  'primary-fill-hover': '#2374E0',
  'primary-fill-pressed': '#0A5AC7',
  agent: '#0D7A67',
  highlight: '#A16207',
  critical: '#C8372D',
  warning: '#B45309',
  success: '#3F7D18',
  'chart-1': '#0B64DD',
  'chart-2': '#0D7A67',
  'chart-3': '#DB2777',
  'chart-4': '#B45309',
  'chart-5': '#4B5563',
}

const EXPECTED_DARK_COLORS = {
  'bg-canvas': '#000000',
  'bg-surface': '#1C1E23',
  'bg-raised': '#343741',
  'text-primary': '#F8F8F8',
  'text-secondary': '#A7A9AC',
  'border-subtle': '#343741',
  'border-control': '#A7A9AC',
  'primary-fill': '#0B64DD',
  'on-primary': '#FFFFFF',
  'primary-text': '#508DFF',
  'primary-fill-hover': '#2374E0',
  'primary-fill-pressed': '#0A5AC7',
  agent: '#48EFCF',
  highlight: '#EFF35F',
  critical: '#DC4E41',
  warning: '#F9B110',
  success: '#7EB538',
  'chart-1': '#508DFF',
  'chart-2': '#48EFCF',
  'chart-3': '#EF5098',
  'chart-4': '#F9B110',
  'chart-5': '#A7A9AC',
}

const EXPECTED_TAILWIND_COLORS: Record<string, string> = {
  transparent: 'transparent',
  current: 'currentColor',
  inherit: 'inherit',
  canvas: 'rgb(var(--irix-rgb-canvas) / <alpha-value>)',
  surface: 'rgb(var(--irix-rgb-surface) / <alpha-value>)',
  raised: 'rgb(var(--irix-rgb-raised) / <alpha-value>)',
  primary: 'rgb(var(--irix-rgb-text-primary) / <alpha-value>)',
  secondary: 'rgb(var(--irix-rgb-text-secondary) / <alpha-value>)',
  subtle: 'rgb(var(--irix-rgb-border-subtle) / <alpha-value>)',
  control: 'rgb(var(--irix-rgb-border-control) / <alpha-value>)',
  'primary-fill': 'rgb(var(--irix-rgb-primary-fill) / <alpha-value>)',
  'on-primary': 'rgb(var(--irix-rgb-on-primary) / <alpha-value>)',
  'primary-text': 'rgb(var(--irix-rgb-primary-text) / <alpha-value>)',
  'primary-fill-hover': 'rgb(var(--irix-rgb-primary-fill-hover) / <alpha-value>)',
  'primary-fill-pressed': 'rgb(var(--irix-rgb-primary-fill-pressed) / <alpha-value>)',
  agent: 'rgb(var(--irix-rgb-agent) / <alpha-value>)',
  highlight: 'rgb(var(--irix-rgb-highlight) / <alpha-value>)',
  critical: 'rgb(var(--irix-rgb-critical) / <alpha-value>)',
  warning: 'rgb(var(--irix-rgb-warning) / <alpha-value>)',
  success: 'rgb(var(--irix-rgb-success) / <alpha-value>)',
  'chart-1': 'rgb(var(--irix-rgb-chart-1) / <alpha-value>)',
  'chart-2': 'rgb(var(--irix-rgb-chart-2) / <alpha-value>)',
  'chart-3': 'rgb(var(--irix-rgb-chart-3) / <alpha-value>)',
  'chart-4': 'rgb(var(--irix-rgb-chart-4) / <alpha-value>)',
  'chart-5': 'rgb(var(--irix-rgb-chart-5) / <alpha-value>)',
  ink: 'rgb(var(--irix-rgb-canvas) / <alpha-value>)',
  deep: 'rgb(var(--irix-rgb-surface) / <alpha-value>)',
  teal: 'rgb(var(--irix-rgb-text-secondary) / <alpha-value>)',
  cyan: 'rgb(var(--irix-rgb-primary-text) / <alpha-value>)',
  mist: 'rgb(var(--irix-rgb-text-primary) / <alpha-value>)',
}

describe('Design System IRIX — Double mode Clair/Sombre, Tokens, Typographies et Logos', () => {
  it('expose les palettes clair et sombre v2.0.0 dans tokens.ts et tokens.json', () => {
    expect(tokens.version).toBe('2.0.0')
    expect(tokens).toEqual(tokensJson)
    expect(palette.light).toEqual(EXPECTED_LIGHT_COLORS)
    expect(palette.dark).toEqual(EXPECTED_DARK_COLORS)
    expect(tokens.fonts).toEqual({
      display: ['Plus Jakarta Sans', 'Arial', 'sans-serif'],
      body: ['Nunito Sans', 'Arial', 'sans-serif'],
      mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
    })
    expect(tokens.elevation).toEqual({ boxShadow: 'none' })
    expect(tokens.motion).toEqual({ fast: '120ms', base: '200ms' })
    expect(tokens.borderRadius).toEqual({ sm: '0px', md: '0px', lg: '0px' })
  })

  it('mappe uniquement les tokens sémantiques et active darkMode: class dans tailwind.config.ts', () => {
    expect(tailwindConfig.darkMode).toBe('class')
    const themeColors = tailwindConfig.theme?.colors as Record<string, string>
    expect(themeColors).toBeDefined()
    expect(Object.keys(themeColors).sort()).toEqual(Object.keys(EXPECTED_TAILWIND_COLORS).sort())
    expect(themeColors).toEqual(EXPECTED_TAILWIND_COLORS)
  })

  it('interdit explicitement les couleurs Tailwind génériques (white, black, red, blue, etc.)', () => {
    const themeColors = tailwindConfig.theme?.colors as Record<string, string>
    const forbiddenKeys = [
      'white',
      'black',
      'red',
      'green',
      'blue',
      'yellow',
      'orange',
      'gray',
      'slate',
      'zinc',
      'neutral',
      'stone',
      'amber',
      'emerald',
      'violet',
      'purple',
      'fuchsia',
      'pink',
      'rose',
    ]

    for (const forbidden of forbiddenKeys) {
      expect(themeColors[forbidden]).toBeUndefined()
    }
  })

  it('désactive toutes les ombres portées (boxShadow & dropShadow: none)', () => {
    const boxShadow = tailwindConfig.theme?.boxShadow as Record<string, string>
    for (const value of Object.values(boxShadow)) {
      expect(value).toBe('none')
    }
    const dropShadow = tailwindConfig.theme?.dropShadow as Record<string, string>
    for (const value of Object.values(dropShadow)) {
      expect(value).toBe('none')
    }
  })

  it('définit dans globals.css les variables clair (:root/.light) et sombre (.dark), prefers-reduced-motion, body et :focus-visible', () => {
    const globalsCss = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/styles/globals.css'), 'utf-8')
    const normalizedCss = globalsCss.toLowerCase().replace(/'/g, '"')

    expect(normalizedCss).toContain('color-scheme: light;')
    expect(normalizedCss).toContain('color-scheme: dark;')
    expect(normalizedCss).toContain('.dark {')
    expect(normalizedCss).toContain('--irix-rgb-canvas: 246 248 250;')
    expect(normalizedCss).toContain('--irix-rgb-canvas: 0 0 0;')
    expect(normalizedCss).toContain('--irix-color-bg-canvas: rgb(var(--irix-rgb-canvas));')

    expect(globalsCss).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*--irix-motion-fast:\s*0ms;[\s\S]*--irix-motion-base:\s*0ms;/,
    )
    expect(globalsCss).toMatch(/@apply\s+bg-canvas\s+text-primary\s+font-body/)
    expect(globalsCss).toMatch(/:focus-visible\s*\{[\s\S]*outline:\s*2px\s+solid\s+var\(--irix-color-primary-text\);/)
  })

  it('compile globals.css avec PostCSS + Tailwind et génère les modificateurs d’opacité', async () => {
    const globalsPath = path.join(FRONTEND_ROOT, 'src/styles/globals.css')
    const globalsCss = fs.readFileSync(globalsPath, 'utf-8')

    const result = await postcss([
      tailwindcss({
        ...tailwindConfig,
        content: [
          {
            raw: '<div class="bg-canvas/80 bg-surface/50 text-primary/70"></div>',
            extension: 'html',
          },
        ],
      }),
    ]).process(globalsCss, { from: globalsPath })

    const compiled = result.css
    expect(compiled).toContain(':root')
    expect(compiled).toContain('.dark')
    expect(compiled).toMatch(/\.bg-canvas\\\/80\s*\{[^}]*rgb\(var\(--irix-rgb-canvas\)\s*\/\s*0\.8\)/)
    expect(compiled).toMatch(/\.bg-surface\\\/50\s*\{[^}]*rgb\(var\(--irix-rgb-surface\)\s*\/\s*0\.5\)/)
  })

  it('charge les polices et le script anti-FOUC de détection de thème dans index.html', () => {
    const indexHtml = fs.readFileSync(path.join(FRONTEND_ROOT, 'index.html'), 'utf-8')

    expect(indexHtml).toContain('<html lang="fr">')
    expect(indexHtml).toContain('iryx-ui-theme')
    expect(indexHtml).toContain('prefers-color-scheme: dark')
    expect(indexHtml).toContain('Plus+Jakarta+Sans')
    expect(indexHtml).toContain('Nunito+Sans:wght@400;500;600;700')
    expect(indexHtml).toContain('JetBrains+Mono')
    expect(indexHtml).toMatch(
      /<body[^>]*class="[^"]*\bbg-canvas\b[^"]*\btext-primary\b[^"]*\bfont-body\b/,
    )
  })

  it('intègre les 8 déclinaisons officielles du logo IRIX et le favicon.svg', () => {
    const expectedVariants: IrixLogoVariant[] = [
      'signatureCloud',
      'signaturePeriwinkle',
      'signatureScienceBlue',
      'signatureStorm',
      'symbolCloud',
      'symbolPeriwinkle',
      'symbolScienceBlue',
      'symbolStorm',
    ]

    expect(Object.keys(IRIX_LOGOS).sort()).toEqual([...expectedVariants].sort())
    expect(Object.keys(IRIX_LOGO_ASSETS).sort()).toEqual([...expectedVariants].sort())
    for (const variant of expectedVariants) {
      expect(IRIX_LOGO_ASSETS[variant].src).toBeTruthy()
    }

    const faviconSvg = fs.readFileSync(path.join(FRONTEND_ROOT, 'public/favicon.svg'), 'utf-8')
    expect(faviconSvg).toContain('<svg')
    expect(faviconSvg).toContain('#0B64DD')
  })
})
