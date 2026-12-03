import { IRIX_LOGO_ASSETS, type IrixLogoAsset } from '../../assets/logos'
import { useTheme } from './ThemeContext'

export type ThemeLogoRole =
  | 'brand'
  | 'sidebarExpanded'
  | 'sidebarCollapsed'
  | 'footer'
  | 'symbolEmpty'

/**
 * Retourne la déclinaison officielle du logo IRYX adaptée au thème actif (clair ou sombre).
 */
export function useThemeLogo(role: ThemeLogoRole): IrixLogoAsset {
  const { resolvedTheme } = useTheme()
  const isLight = resolvedTheme === 'light'

  switch (role) {
    case 'brand':
      return isLight ? IRIX_LOGO_ASSETS.signatureScienceBlue : IRIX_LOGO_ASSETS.signaturePeriwinkle
    case 'sidebarExpanded':
      return isLight ? IRIX_LOGO_ASSETS.signatureScienceBlue : IRIX_LOGO_ASSETS.signatureCloud
    case 'sidebarCollapsed':
      return isLight ? IRIX_LOGO_ASSETS.symbolScienceBlue : IRIX_LOGO_ASSETS.symbolPeriwinkle
    case 'footer':
      return isLight ? IRIX_LOGO_ASSETS.signatureScienceBlue : IRIX_LOGO_ASSETS.signatureStorm
    case 'symbolEmpty':
      return isLight ? IRIX_LOGO_ASSETS.symbolScienceBlue : IRIX_LOGO_ASSETS.symbolStorm
  }
}
