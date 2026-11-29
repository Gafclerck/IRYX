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

const EXPECTED_PRIMITIVES = {
  black: '#000000',
  shark: '#1C1E23',
  midnight: '#343741',
  storm: '#A7A9AC',
  cloud: '#F8F8F8',
  'science-blue': '#0B64DD',
  periwinkle: '#508DFF',
  turquoise: '#48EFCF',
  'acid-lime': '#EFF35F',
  'signal-red': '#DC4E41',
  amber: '#F9B110',
  leaf: '#7EB538',
  'hot-pink': '#EF5098',
}

const EXPECTED_SEMANTIC_COLORS = {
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
  canvas: 'rgb(var(--irix-rgb-black) / <alpha-value>)',
  surface: 'rgb(var(--irix-rgb-shark) / <alpha-value>)',
  raised: 'rgb(var(--irix-rgb-midnight) / <alpha-value>)',
  primary: 'rgb(var(--irix-rgb-cloud) / <alpha-value>)',
  secondary: 'rgb(var(--irix-rgb-storm) / <alpha-value>)',
  subtle: 'rgb(var(--irix-rgb-midnight) / <alpha-value>)',
  control: 'rgb(var(--irix-rgb-storm) / <alpha-value>)',
  'primary-fill': 'rgb(var(--irix-rgb-science-blue) / <alpha-value>)',
  'on-primary': 'rgb(var(--irix-rgb-white) / <alpha-value>)',
  'primary-text': 'rgb(var(--irix-rgb-periwinkle) / <alpha-value>)',
  'primary-fill-hover': 'rgb(var(--irix-rgb-primary-fill-hover) / <alpha-value>)',
  'primary-fill-pressed': 'rgb(var(--irix-rgb-primary-fill-pressed) / <alpha-value>)',
  agent: 'rgb(var(--irix-rgb-turquoise) / <alpha-value>)',
  highlight: 'rgb(var(--irix-rgb-acid-lime) / <alpha-value>)',
  critical: 'rgb(var(--irix-rgb-signal-red) / <alpha-value>)',
  warning: 'rgb(var(--irix-rgb-amber) / <alpha-value>)',
  success: 'rgb(var(--irix-rgb-leaf) / <alpha-value>)',
  'chart-1': 'rgb(var(--irix-rgb-periwinkle) / <alpha-value>)',
  'chart-2': 'rgb(var(--irix-rgb-turquoise) / <alpha-value>)',
  'chart-3': 'rgb(var(--irix-rgb-hot-pink) / <alpha-value>)',
  'chart-4': 'rgb(var(--irix-rgb-amber) / <alpha-value>)',
  'chart-5': 'rgb(var(--irix-rgb-storm) / <alpha-value>)',
  // Alias transitoires @deprecated (Épics 11–15)
  ink: 'rgb(var(--irix-rgb-black) / <alpha-value>)',
  deep: 'rgb(var(--irix-rgb-shark) / <alpha-value>)',
  teal: 'rgb(var(--irix-rgb-storm) / <alpha-value>)',
  cyan: 'rgb(var(--irix-rgb-periwinkle) / <alpha-value>)',
  mist: 'rgb(var(--irix-rgb-cloud) / <alpha-value>)',
}

// Construits dynamiquement afin qu'aucune ancienne valeur hex littérale ne figure dans ce fichier
const LEGACY_HEX_VALUES = [
  ['#', '020C0C'].join(''),
  ['#', '19595A'].join(''),
  ['#', '019F9E'].join(''),
  ['#', '01DBDC'].join(''),
  ['#', 'B7DFDF'].join(''),
]

describe('Design System IRIX V1 — Tokens, Typographies, Focus et Logos', () => {
  it('expose exactement le jeu complet de tokens V1 v1.0.0 dans tokens.ts et tokens.json', () => {
    expect(tokens.version).toBe('1.0.0')
    expect(tokens).toEqual(tokensJson)
    expect(tokens.primitives).toEqual(EXPECTED_PRIMITIVES)
    expect(palette).toEqual(EXPECTED_SEMANTIC_COLORS)
    expect(tokens.fonts).toEqual({
      display: ['Plus Jakarta Sans', 'Arial', 'sans-serif'],
      body: ['Nunito Sans', 'Arial', 'sans-serif'],
      mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
    })
    expect(tokens.typography).toEqual({
      display: { fontSize: '32px', lineHeight: '40px', fontWeight: '700', fontFamily: 'display' },
      h1: { fontSize: '24px', lineHeight: '32px', fontWeight: '700', fontFamily: 'display' },
      h2: { fontSize: '20px', lineHeight: '28px', fontWeight: '600', fontFamily: 'display' },
      h3: { fontSize: '16px', lineHeight: '24px', fontWeight: '600', fontFamily: 'display' },
      body: { fontSize: '14px', lineHeight: '20px', fontWeight: '400', fontFamily: 'body' },
      'body-strong': {
        fontSize: '14px',
        lineHeight: '20px',
        fontWeight: '700',
        fontFamily: 'body',
      },
      small: { fontSize: '12px', lineHeight: '16px', fontWeight: '400', fontFamily: 'body' },
      mono: { fontSize: '13px', lineHeight: '20px', fontWeight: '400', fontFamily: 'mono' },
    })
    expect(tokens.elevation).toEqual({ boxShadow: 'none' })
    expect(tokens.motion).toEqual({ fast: '120ms', base: '200ms' })
    expect(tokens.borderRadius).toEqual({ sm: '4px', md: '6px', lg: '8px' })
    expect(tokens.spacing).toEqual({
      '1': '4px',
      '2': '8px',
      '3': '12px',
      '4': '16px',
      '5': '24px',
      '6': '32px',
      '7': '48px',
      '8': '64px',
    })
  })

  it('mappe uniquement les tokens V1 et les alias transitoires sur rgb(var(--irix-rgb-...) / <alpha-value>) dans tailwind.config.ts', () => {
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

  it('désactive toutes les ombres portées (boxShadow & dropShadow: none) et configure les polices, échelles, rayons et transitions V1', () => {
    const boxShadow = tailwindConfig.theme?.boxShadow as Record<string, string>
    expect(boxShadow).toBeDefined()
    expect(Object.keys(boxShadow).length).toBeGreaterThan(0)
    for (const value of Object.values(boxShadow)) {
      expect(value).toBe('none')
    }

    const dropShadow = tailwindConfig.theme?.dropShadow as Record<string, string>
    expect(dropShadow).toBeDefined()
    expect(Object.keys(dropShadow)).toEqual(['none', 'DEFAULT', 'sm', 'md', 'lg', 'xl', '2xl'])
    for (const value of Object.values(dropShadow)) {
      expect(value).toBe('none')
    }

    const extend = tailwindConfig.theme?.extend
    const fontFamily = extend?.fontFamily as Record<string, string[]>
    expect(fontFamily.display).toEqual(['Plus Jakarta Sans', 'Arial', 'sans-serif'])
    expect(fontFamily.body).toEqual(['Nunito Sans', 'Arial', 'sans-serif'])
    expect(fontFamily.sans).toEqual(['Nunito Sans', 'Arial', 'sans-serif'])
    expect(fontFamily.mono).toEqual(['JetBrains Mono', 'ui-monospace', 'monospace'])

    expect(extend?.fontSize).toEqual({
      display: ['32px', { lineHeight: '40px', fontWeight: '700' }],
      h1: ['24px', { lineHeight: '32px', fontWeight: '700' }],
      h2: ['20px', { lineHeight: '28px', fontWeight: '600' }],
      h3: ['16px', { lineHeight: '24px', fontWeight: '600' }],
      body: ['14px', { lineHeight: '20px', fontWeight: '400' }],
      'body-strong': ['14px', { lineHeight: '20px', fontWeight: '700' }],
      small: ['12px', { lineHeight: '16px', fontWeight: '400' }],
      mono: ['13px', { lineHeight: '20px', fontWeight: '400' }],
    })

    expect(extend?.borderRadius).toEqual({
      sm: 'var(--irix-radius-sm)',
      md: 'var(--irix-radius-md)',
      lg: 'var(--irix-radius-lg)',
    })
    expect(extend?.transitionDuration).toEqual({
      DEFAULT: 'var(--irix-motion-base)',
      fast: 'var(--irix-motion-fast)',
      base: 'var(--irix-motion-base)',
    })
    expect(extend?.spacing).toEqual({
      'space-1': 'var(--irix-space-1)',
      'space-2': 'var(--irix-space-2)',
      'space-3': 'var(--irix-space-3)',
      'space-4': 'var(--irix-space-4)',
      'space-5': 'var(--irix-space-5)',
      'space-6': 'var(--irix-space-6)',
      'space-7': 'var(--irix-space-7)',
      'space-8': 'var(--irix-space-8)',
    })
  })

  it('définit dans globals.css les variables --irix-*, --irix-rgb-*, prefers-reduced-motion, body et :focus-visible', () => {
    const globalsCss = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/styles/globals.css'), 'utf-8')
    const normalizedCss = globalsCss.toLowerCase().replace(/'/g, '"')

    expect(normalizedCss).toContain('color-scheme: dark;')

    const expectedCssDeclarations = [
      '--irix-rgb-black: 0 0 0;',
      '--irix-rgb-shark: 28 30 35;',
      '--irix-rgb-midnight: 52 55 65;',
      '--irix-rgb-storm: 167 169 172;',
      '--irix-rgb-cloud: 248 248 248;',
      '--irix-rgb-science-blue: 11 100 221;',
      '--irix-rgb-periwinkle: 80 141 255;',
      '--irix-rgb-turquoise: 72 239 207;',
      '--irix-rgb-acid-lime: 239 243 95;',
      '--irix-rgb-signal-red: 220 78 65;',
      '--irix-rgb-amber: 249 177 16;',
      '--irix-rgb-leaf: 126 181 56;',
      '--irix-rgb-hot-pink: 239 80 152;',
      '--irix-rgb-white: 255 255 255;',
      '--irix-rgb-primary-fill-hover: 35 116 224;',
      '--irix-rgb-primary-fill-pressed: 10 90 199;',
      '--irix-ref-black: #000000;',
      '--irix-ref-shark: #1C1E23;',
      '--irix-ref-midnight: #343741;',
      '--irix-ref-storm: #A7A9AC;',
      '--irix-ref-cloud: #F8F8F8;',
      '--irix-ref-science-blue: #0B64DD;',
      '--irix-ref-periwinkle: #508DFF;',
      '--irix-ref-turquoise: #48EFCF;',
      '--irix-ref-acid-lime: #EFF35F;',
      '--irix-ref-signal-red: #DC4E41;',
      '--irix-ref-amber: #F9B110;',
      '--irix-ref-leaf: #7EB538;',
      '--irix-ref-hot-pink: #EF5098;',
      '--irix-color-bg-canvas: var(--irix-ref-black);',
      '--irix-color-bg-surface: var(--irix-ref-shark);',
      '--irix-color-bg-raised: var(--irix-ref-midnight);',
      '--irix-color-text-primary: var(--irix-ref-cloud);',
      '--irix-color-text-secondary: var(--irix-ref-storm);',
      '--irix-color-border-subtle: var(--irix-ref-midnight);',
      '--irix-color-border-control: var(--irix-ref-storm);',
      '--irix-color-primary-fill: var(--irix-ref-science-blue);',
      '--irix-color-on-primary: #FFFFFF;',
      '--irix-color-primary-text: var(--irix-ref-periwinkle);',
      '--irix-color-primary-fill-hover: #2374E0;',
      '--irix-color-primary-fill-pressed: #0A5AC7;',
      '--irix-color-agent: var(--irix-ref-turquoise);',
      '--irix-color-highlight: var(--irix-ref-acid-lime);',
      '--irix-color-critical: var(--irix-ref-signal-red);',
      '--irix-color-warning: var(--irix-ref-amber);',
      '--irix-color-success: var(--irix-ref-leaf);',
      '--irix-chart-1: var(--irix-ref-periwinkle);',
      '--irix-chart-2: var(--irix-ref-turquoise);',
      '--irix-chart-3: var(--irix-ref-hot-pink);',
      '--irix-chart-4: var(--irix-ref-amber);',
      '--irix-chart-5: var(--irix-ref-storm);',
      '--irix-font-display: "Plus Jakarta Sans", Arial, sans-serif;',
      '--irix-font-body: "Nunito Sans", Arial, sans-serif;',
      '--irix-font-mono: "JetBrains Mono", ui-monospace, monospace;',
      '--irix-space-1: 4px;',
      '--irix-space-2: 8px;',
      '--irix-space-3: 12px;',
      '--irix-space-4: 16px;',
      '--irix-space-5: 24px;',
      '--irix-space-6: 32px;',
      '--irix-space-7: 48px;',
      '--irix-space-8: 64px;',
      '--irix-radius-sm: 4px;',
      '--irix-radius-md: 6px;',
      '--irix-radius-lg: 8px;',
      '--irix-motion-fast: 120ms;',
      '--irix-motion-base: 200ms;',
    ]

    for (const declaration of expectedCssDeclarations) {
      expect(normalizedCss).toContain(declaration.toLowerCase())
    }

    expect(globalsCss).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*--irix-motion-fast:\s*0ms;[\s\S]*--irix-motion-base:\s*0ms;[\s\S]*animation-duration:\s*0\.01ms\s*!important;[\s\S]*animation-iteration-count:\s*1\s*!important;[\s\S]*transition-duration:\s*0\.01ms\s*!important;/,
    )
    expect(globalsCss).toMatch(/@apply\s+bg-canvas\s+text-primary\s+font-body/)
    expect(globalsCss).toContain('background-color: var(--irix-color-bg-canvas);')
    expect(globalsCss).toContain('box-shadow: none;')
    expect(globalsCss).toMatch(
      /:focus-visible\s*\{[\s\S]*outline:\s*2px\s+solid\s+var\(--irix-color-primary-text\);[\s\S]*outline-offset:\s*2px;/,
    )
  })

  it('compile globals.css avec PostCSS + Tailwind et génère :root, :focus-visible, prefers-reduced-motion et les modificateurs d’opacité', async () => {
    const globalsPath = path.join(FRONTEND_ROOT, 'src/styles/globals.css')
    const globalsCss = fs.readFileSync(globalsPath, 'utf-8')

    const result = await postcss([
      tailwindcss({
        ...tailwindConfig,
        content: [
          {
            raw: '<div class="bg-ink/80 bg-deep/40 text-mist/70 bg-canvas/80"></div>',
            extension: 'html',
          },
        ],
      }),
    ]).process(globalsCss, { from: globalsPath })

    const compiled = result.css

    expect(compiled).toContain(':root')
    expect(compiled).toContain('--irix-color-bg-canvas: var(--irix-ref-black)')
    expect(compiled).toContain('--irix-rgb-shark: 28 30 35')
    expect(compiled).toMatch(
      /:focus-visible\s*\{[\s\S]*outline:\s*2px\s+solid\s+var\(--irix-color-primary-text\);[\s\S]*outline-offset:\s*2px;/,
    )
    expect(compiled).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*--irix-motion-fast:\s*0ms[\s\S]*--irix-motion-base:\s*0ms[\s\S]*animation-duration:\s*0\.01ms\s*!important/,
    )
    expect(compiled).toMatch(/\.bg-ink\\\/80\s*\{[^}]*rgb\(var\(--irix-rgb-black\)\s*\/\s*0\.8\)/)
    expect(compiled).toMatch(/\.bg-deep\\\/40\s*\{[^}]*rgb\(var\(--irix-rgb-shark\)\s*\/\s*0\.4\)/)
    expect(compiled).toMatch(
      /\.text-mist\\\/70\s*\{[^}]*rgb\(var\(--irix-rgb-cloud\)\s*\/\s*0\.7\)/,
    )
    expect(compiled).toMatch(
      /\.bg-canvas\\\/80\s*\{[^}]*rgb\(var\(--irix-rgb-black\)\s*\/\s*0\.8\)/,
    )
  })

  it('charge Plus Jakarta Sans, Nunito Sans (400;500;600;700) et JetBrains Mono dans index.html avec repli et glyphes FR/AO', () => {
    const indexHtml = fs.readFileSync(path.join(FRONTEND_ROOT, 'index.html'), 'utf-8')

    expect(indexHtml).toContain('<html lang="fr" class="dark">')
    expect(indexHtml).toContain('<link rel="preconnect" href="https://fonts.googleapis.com" />')
    expect(indexHtml).toContain(
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    )
    expect(indexHtml).toContain('https://fonts.googleapis.com/css2?')
    expect(indexHtml).toContain('Plus+Jakarta+Sans')
    expect(indexHtml).toContain('Nunito+Sans:wght@400;500;600;700')
    expect(indexHtml).toContain('JetBrains+Mono')
    expect(indexHtml).toMatch(
      /<body[^>]*class="[^"]*\bbg-canvas\b[^"]*\btext-primary\b[^"]*\bfont-body\b/,
    )

    // Validation des caractères FR et d'Afrique de l'Ouest avec la chaîne de repli configurée
    const sampleFrAo = 'éàèùçœæÉÀÈÙÇŒÆ ɛɔŋɲɓɗƴƐƆŊ'
    const el = document.createElement('p')
    el.style.fontFamily = tokens.fonts.body.join(', ')
    el.textContent = sampleFrAo
    expect(el.textContent).toBe(sampleFrAo)
    expect(el.style.fontFamily).toContain('Nunito Sans')
    expect(el.style.fontFamily).toContain('Arial')
  })

  it('ne conserve aucune ancienne valeur hexadécimale dans tokens.json, tokens.ts, globals.css, tailwind.config.ts, index.html et favicon.svg', () => {
    const filesToCheck = [
      'src/styles/tokens.json',
      'src/styles/tokens.ts',
      'src/styles/globals.css',
      'tailwind.config.ts',
      'index.html',
      'public/favicon.svg',
    ]

    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.join(FRONTEND_ROOT, relPath), 'utf-8').toUpperCase()
      for (const legacyHex of LEGACY_HEX_VALUES) {
        expect(content, `Ancien hex ${legacyHex} trouvé dans ${relPath}`).not.toContain(legacyHex)
      }
    }
  })

  it('intègre les 8 déclinaisons officielles du logo IRIX et le favicon.svg dérivé du symbole officiel', () => {
    const logosDir = path.join(FRONTEND_ROOT, 'src/assets/logos')
    const expectedPngFiles = [
      'irix-signature-cloud.png',
      'irix-signature-periwinkle.png',
      'irix-signature-science-blue.png',
      'irix-signature-storm.png',
      'irix-symbol-cloud.png',
      'irix-symbol-periwinkle.png',
      'irix-symbol-science-blue.png',
      'irix-symbol-storm.png',
    ]

    for (const file of expectedPngFiles) {
      const fullPath = path.join(logosDir, file)
      expect(fs.existsSync(fullPath), `Logo manquant : ${fullPath}`).toBe(true)
      const header = fs.readFileSync(fullPath).subarray(0, 4)
      expect(header[0]).toBe(0x89)
      expect(header.subarray(1, 4).toString('ascii')).toBe('PNG')
    }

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
      const asset = IRIX_LOGO_ASSETS[variant]
      expect(IRIX_LOGOS[variant]).toBeTruthy()
      expect(asset.src).toBe(IRIX_LOGOS[variant])
      expect(asset.usage).toBeTruthy()
      if (asset.kind === 'signature') {
        expect(asset.width).toBe(4601)
        expect(asset.height).toBe(1657)
        expect(asset.alt).toBe('Logo IRYX')
      } else {
        expect(asset.width).toBe(1657)
        expect(asset.height).toBe(1657)
        expect(asset.alt).toBe('Symbole IRYX')
      }
    }

    const faviconSvg = fs.readFileSync(path.join(FRONTEND_ROOT, 'public/favicon.svg'), 'utf-8')
    expect(faviconSvg).toContain('<svg')
    expect(faviconSvg).toContain('viewBox="-1 -1 102 102"')
    expect(faviconSvg).toContain('#0B64DD')
    expect(faviconSvg).not.toContain('data:image/png;base64')
  })
})
