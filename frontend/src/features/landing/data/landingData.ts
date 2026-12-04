import type { IrixScreenshotKey } from '../../../assets/screenshots'

export interface NavItem {
  readonly label: string
  readonly href: string
  readonly isRoute?: boolean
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

export interface SubscriptionPlanItem {
  readonly id: string
  readonly name: string
  readonly target: string
  readonly monthlyPrice: string
  readonly annualPrice: string
  readonly reportQuota: string
  readonly features: readonly string[]
  readonly featured?: boolean
  readonly isCustom?: boolean
}

export const LANDING_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Fonctionnement', href: '/#fonctionnement' },
  { label: 'Aperçu', href: '/#apercu' },
  { label: 'Sécurité', href: '/#securite' },
  { label: 'Abonnements', href: '/#abonnements' },
  { label: 'Company', href: '/company', isRoute: true },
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

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlanItem[] = [
  {
    id: 'starter',
    name: 'Starter',
    target: 'Analystes indépendants et consultants',
    monthlyPrice: '25 000 FCFA',
    annualPrice: '250 000 FCFA',
    reportQuota: '2 enquêtes avec rapport IA / mois',
    features: [
      '2 enquêtes avec rapport IA incluses par mois',
      'Interface web centralisée sur AWS',
      'Stockage et traitement standard',
      'Crédits de rapports supplémentaires en option',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    target: 'Équipes DFIR et MSSP',
    monthlyPrice: '65 000 FCFA',
    annualPrice: '650 000 FCFA',
    reportQuota: '10 enquêtes avec rapport IA / mois',
    featured: true,
    features: [
      '10 enquêtes avec rapport IA incluses par mois',
      'Rapports détaillés via Claude Sonnet',
      'Synthèses exécutives via Claude Haiku',
      'Collaboration et gestion multi-dossiers',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    target: 'PME et équipes sécurité structurées',
    monthlyPrice: '150 000 FCFA',
    annualPrice: '1 500 000 FCFA',
    reportQuota: '30 enquêtes avec rapport IA / mois',
    features: [
      '30 enquêtes avec rapport IA incluses par mois',
      'Quotas de stockage et de calcul étendus',
      'Tableaux de bord et administration avancés',
      'Intégrations et support prioritaire',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    target: 'Banques, fintechs, CERT/CSIRT et État',
    monthlyPrice: 'Sur devis',
    annualPrice: 'Sur devis',
    reportQuota: 'Quota défini par contrat',
    isCustom: true,
    features: [
      'Déploiement dédié ou On-Premise IRYX Private',
      'Licence annuelle et contrat de maintenance',
      'Quotas IA et ressources sur mesure',
      'Installation et intégration dédiées',
    ],
  },
]
