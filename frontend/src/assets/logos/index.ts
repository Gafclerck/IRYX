import signatureCloud from './irix-signature-cloud.png'
import signaturePeriwinkle from './irix-signature-periwinkle.png'
import signatureScienceBlue from './irix-signature-science-blue.png'
import signatureStorm from './irix-signature-storm.png'
import symbolCloud from './irix-symbol-cloud.png'
import symbolPeriwinkle from './irix-symbol-periwinkle.png'
import symbolScienceBlue from './irix-symbol-science-blue.png'
import symbolStorm from './irix-symbol-storm.png'

export type IrixLogoKind = 'signature' | 'symbol'
export type IrixLogoTone = 'cloud' | 'periwinkle' | 'science-blue' | 'storm'

export type IrixLogoVariant =
  | 'signatureCloud'
  | 'signaturePeriwinkle'
  | 'signatureScienceBlue'
  | 'signatureStorm'
  | 'symbolCloud'
  | 'symbolPeriwinkle'
  | 'symbolScienceBlue'
  | 'symbolStorm'

export interface IrixLogoAsset {
  readonly variant: IrixLogoVariant
  readonly kind: IrixLogoKind
  readonly tone: IrixLogoTone
  readonly src: string
  readonly width: number
  readonly height: number
  readonly alt: string
  readonly usage: string
}

export const IRIX_LOGOS: Record<IrixLogoVariant, string> = {
  signatureCloud,
  signaturePeriwinkle,
  signatureScienceBlue,
  signatureStorm,
  symbolCloud,
  symbolPeriwinkle,
  symbolScienceBlue,
  symbolStorm,
} as const

export const IRIX_LOGO_ASSETS: Record<IrixLogoVariant, IrixLogoAsset> = {
  signatureCloud: {
    variant: 'signatureCloud',
    kind: 'signature',
    tone: 'cloud',
    src: signatureCloud,
    width: 4601,
    height: 1657,
    alt: 'Logo IRYX',
    usage: 'En-tête de la barre latérale globale étendue sur fond sombre',
  },
  signaturePeriwinkle: {
    variant: 'signaturePeriwinkle',
    kind: 'signature',
    tone: 'periwinkle',
    src: signaturePeriwinkle,
    width: 4601,
    height: 1657,
    alt: 'Logo IRYX',
    usage: "Écran de connexion et écrans d'accueil sur fond sombre",
  },
  signatureScienceBlue: {
    variant: 'signatureScienceBlue',
    kind: 'signature',
    tone: 'science-blue',
    src: signatureScienceBlue,
    width: 4601,
    height: 1657,
    alt: 'Logo IRYX',
    usage: 'En-tête de documents et rapports sur surface claire uniquement',
  },
  signatureStorm: {
    variant: 'signatureStorm',
    kind: 'signature',
    tone: 'storm',
    src: signatureStorm,
    width: 4601,
    height: 1657,
    alt: 'Logo IRYX',
    usage: 'Pieds de page et mentions institutionnelles discrètes',
  },
  symbolCloud: {
    variant: 'symbolCloud',
    kind: 'symbol',
    tone: 'cloud',
    src: symbolCloud,
    width: 1657,
    height: 1657,
    alt: 'Symbole IRYX',
    usage: 'Déclinaison monochrome claire du symbole',
  },
  symbolPeriwinkle: {
    variant: 'symbolPeriwinkle',
    kind: 'symbol',
    tone: 'periwinkle',
    src: symbolPeriwinkle,
    width: 1657,
    height: 1657,
    alt: 'Symbole IRYX',
    usage: 'Barre latérale repliée (64 px) et indicateur de chargement',
  },
  symbolScienceBlue: {
    variant: 'symbolScienceBlue',
    kind: 'symbol',
    tone: 'science-blue',
    src: symbolScienceBlue,
    width: 1657,
    height: 1657,
    alt: 'Symbole IRYX',
    usage: 'Favicon navigateur et icône applicative sur fond clair',
  },
  symbolStorm: {
    variant: 'symbolStorm',
    kind: 'symbol',
    tone: 'storm',
    src: symbolStorm,
    width: 1657,
    height: 1657,
    alt: 'Symbole IRYX',
    usage: 'États vides neutres',
  },
} as const
