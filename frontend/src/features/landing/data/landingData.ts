import type { IrixScreenshotKey } from '../../../assets/screenshots'

export interface NavItem {
  readonly label: string
  readonly href: string
}

export interface WorkflowStepItem {
  readonly stepNumber: string
  readonly title: string
  readonly description: string
}

export interface ProductShowcaseTab {
  readonly id: string
  readonly tabLabel: string
  readonly title: string
  readonly summary: string
  readonly screenshotKey: IrixScreenshotKey
}

export interface SecurityPillarItem {
  readonly title: string
  readonly description: string
}

export const LANDING_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Fonctionnement', href: '#fonctionnement' },
  { label: 'Aperçu', href: '#apercu' },
  { label: 'Sécurité', href: '#securite' },
]

export const WORKFLOW_STEPS: readonly WorkflowStepItem[] = [
  {
    stepNumber: '01',
    title: 'Preuves scellées',
    description:
      'Importez EVTX, logs, registre, Prefetch ou RAM avec empreinte SHA-256 en lecture seule.',
  },
  {
    stepNumber: '02',
    title: 'Analyse IA supervisée',
    description:
      'Des agents proposent le plan, exécutent les parseurs en sandbox et vérifient chaque constat.',
  },
  {
    stepNumber: '03',
    title: 'Validation & rapport',
    description:
      'Validez les constats, contrôlez la confidentialité et exportez un rapport scellé.',
  },
]

export const PRODUCT_SHOWCASE_TABS: readonly ProductShowcaseTab[] = [
  {
    id: 'cases',
    tabLabel: 'Dossiers',
    title: 'Pilotage des dossiers par organisation',
    summary: 'Centralisez vos enquêtes et isolez les accès par rôle métier.',
    screenshotKey: 'dashboardCases',
  },
  {
    id: 'evidence',
    tabLabel: 'Preuves SHA-256',
    title: 'Chaîne de possession et scellement cryptographique',
    summary: 'Chaque artefact est vérifié et monté en lecture seule dès son import.',
    screenshotKey: 'evidenceSealing',
  },
  {
    id: 'plan',
    tabLabel: 'Plan H1',
    title: 'Arbitrage humain avant exécution',
    summary: 'Validez ou ajustez la séquence d’outils proposée avant tout lancement.',
    screenshotKey: 'planGateH1',
  },
  {
    id: 'results',
    tabLabel: 'Chronologie',
    title: 'Frise UTC et corrélations multi-sources',
    summary: 'Croisez EVTX, registre, Prefetch et RAM avec lien direct vers la source brute.',
    screenshotKey: 'resultsTimeline',
  },
  {
    id: 'report',
    tabLabel: 'Revue & rapport',
    title: 'Pseudonymisation et livrables scellés',
    summary: 'Contrôlez les données via Presidio et exportez en Markdown ou JSON.',
    screenshotKey: 'reviewPresidio',
  },
]

export const SECURITY_PILLARS: readonly SecurityPillarItem[] = [
  {
    title: 'Lecture seule SHA-256',
    description: 'Aucune modification ni écrasement possible des preuves importées.',
  },
  {
    title: 'Sandbox sans réseau',
    description: 'Exécution des outils forensiques dans des conteneurs isolés et sans shell.',
  },
  {
    title: 'Zéro hallucination',
    description: 'Chaque constat est vérifié algorithmiquement face aux observations en base.',
  },
  {
    title: 'Audit immuable',
    description: 'Traçabilité complète en ajout seul de chaque action et arbitrage humain.',
  },
]
