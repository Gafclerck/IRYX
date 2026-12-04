export interface CompanyActivityItem {
  readonly index: string
  readonly title: string
  readonly description: string
}

export interface CommercialPillarItem {
  readonly id: string
  readonly label: string
  readonly title: string
  readonly target: string
  readonly billing: string
  readonly summary: string
  readonly highlights: readonly string[]
}

export interface OpenCoreComponentItem {
  readonly id: string
  readonly name: string
  readonly license: string
  readonly purpose: string
  readonly scope: readonly string[]
}

export interface DeploymentComparisonRow {
  readonly criterion: string
  readonly cloud: string
  readonly privateOffer: string
  readonly payPerUse: string
}

export interface ProfessionalServiceItem {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly deliverables: readonly string[]
  readonly billing: string
}

export interface ResourceDimensionItem {
  readonly title: string
  readonly description: string
}

export const COMPANY_ACTIVITIES: readonly CompanyActivityItem[] = [
  {
    index: '01',
    title: 'Développement logiciel',
    description:
      'Conception, maintenance et commercialisation de la plateforme IRYX Optima en modèle Open Core et SaaS.',
  },
  {
    index: '02',
    title: 'Services cybersécurité',
    description:
      'Missions de forensique numérique, réponse à incident, investigation de fraude et conseil.',
  },
  {
    index: '03',
    title: 'Formation & support',
    description:
      'Formation SOC/CSIRT et investigation forensique, accompagnement au déploiement et support client.',
  },
]

export const COMMERCIAL_PILLARS: readonly CommercialPillarItem[] = [
  {
    id: 'cloud',
    label: 'IRYX Cloud',
    title: 'Abonnement SaaS géré sur AWS',
    target: 'Analystes indépendants, consultants, petites équipes DFIR, MSSP et PME',
    billing: 'Abonnement mensuel ou annuel en FCFA',
    summary:
      'Version hébergée et opérée par IRYX, accessible via navigateur sans infrastructure à gérer.',
    highlights: [
      'Aucune infrastructure gérée par le client',
      'Gestion centralisée des investigations',
      'Analyse et génération de rapports assistées par IA',
      'Mises à jour continues de la plateforme',
    ],
  },
  {
    id: 'private',
    label: 'IRYX Private',
    title: 'Déploiement dédié ou On-Premise',
    target: 'Banques, assurances, fintechs, institutions publiques, CERT/CSIRT et grandes entreprises',
    billing: 'Licence annuelle, installation initiale et contrat de maintenance',
    summary:
      'Instance dédiée pour les organisations exigeant une maîtrise complète de leur infrastructure et des données sensibles.',
    highlights: [
      'Hébergement souverain ou On-Premise',
      'Isolation stricte des preuves et journaux',
      'Quotas IA et ressources définis par contrat',
      'Accompagnement et maintenance dédiés',
    ],
  },
  {
    id: 'services',
    label: 'Services DFIR',
    title: 'Prestations d’expertise cybersécurité',
    target: 'Organisations confrontées à un incident, une fraude ou un besoin de montée en compétence',
    billing: 'Forfait, tarif journalier ou devis projet',
    summary:
      'Interventions techniques indépendantes des abonnements logiciels pour résoudre des cas critiques.',
    highlights: [
      'Forensique mémoire, disque, logs et malwares',
      'Réponse à incident et assistance à la remédiation',
      'Investigation de fraude et traces Mobile Money',
      'Formation SOC/CSIRT et conseil opérationnel',
    ],
  },
  {
    id: 'api',
    label: 'API & Pay-Per-Use',
    title: 'Intégration API et crédits à l’enquête',
    target: 'Éditeurs, intégrateurs et utilisateurs ponctuels sans abonnement permanent',
    billing: 'Crédits prépayés, forfaits à l’enquête ou accès API',
    summary:
      'Connectez IRYX Optima à vos outils existants ou consommez la plateforme uniquement sur besoin ponctuel.',
    highlights: [
      'Intégration dans des plateformes de sécurité tierces',
      'Crédits prépayés sans engagement mensuel',
      'Forfaits fixes par investigation',
      'Facturation adaptée aux missions ponctuelles',
    ],
  },
]

export const OPEN_CORE_COMPONENTS: readonly OpenCoreComponentItem[] = [
  {
    id: 'core',
    name: 'iryx-core',
    license: 'Open Source · Apache 2.0',
    purpose:
      'Socle ouvert favorisant l’adoption communautaire, l’auditabilité et l’intégration commerciale.',
    scope: [
      'Ingestion de preuves numériques',
      'Hachage SHA-256 et vérification d’intégrité',
      'Parseurs forensiques et normalisation',
      'Orchestration de base et API',
    ],
  },
  {
    id: 'pro',
    name: 'iryx-professional',
    license: 'Propriétaire',
    purpose:
      'Couche entreprise dédiée au pilotage multi-équipes et aux intégrations avancées.',
    scope: [
      'Tableaux de bord analytiques avancés',
      'Gestion multi-organisations et rôles',
      'Collaboration entre analystes',
      'Administration et intégrations premium',
    ],
  },
  {
    id: 'deploy',
    name: 'iryx-deployment',
    license: 'Public / Privé',
    purpose:
      'Outillage d’industrialisation pour déployer la plateforme de façon reproductible et isolée.',
    scope: [
      'Scripts d’installation automatisés',
      'Images Docker durcies',
      'Automatisation du déploiement',
      'Support des environnements Cloud et On-Premise',
    ],
  },
  {
    id: 'docs',
    name: 'iryx-docs',
    license: 'Open Source',
    purpose:
      'Base documentaire complète pour les analystes, administrateurs et contributeurs.',
    scope: [
      'Documentation utilisateur',
      'Guides développeur et API',
      'Procédures d’installation',
      'Documentation sécurité et exploitation',
    ],
  },
]

export const DEPLOYMENT_COMPARISON: readonly DeploymentComparisonRow[] = [
  {
    criterion: 'Infrastructure',
    cloud: 'Hébergée sur AWS et gérée par IRYX',
    privateOffer: 'Dédiée ou On-Premise chez le client',
    payPerUse: 'Hébergée à la demande ou via API',
  },
  {
    criterion: 'Cible principale',
    cloud: 'Consultants, équipes DFIR, MSSP, PME',
    privateOffer: 'Banques, fintechs, État, CERT/CSIRT',
    payPerUse: 'Besoins ponctuels et partenaires techniques',
  },
  {
    criterion: 'Modèle tarifaire',
    cloud: 'Mensuel ou annuel en FCFA',
    privateOffer: 'Licence annuelle + installation + maintenance',
    payPerUse: 'Crédits prépayés ou forfait à l’enquête',
  },
  {
    criterion: 'Quotas IA',
    cloud: '2, 10 ou 30 enquêtes avec rapport IA / mois',
    privateOffer: 'Définis par contrat selon le volume',
    payPerUse: 'Consommation à l’acte ou par pack',
  },
]

export const PROFESSIONAL_SERVICES: readonly ProfessionalServiceItem[] = [
  {
    id: 'deploy',
    title: 'Déploiement et intégration',
    description:
      'Installation, configuration et intégration d’IRYX Optima avec votre infrastructure de sécurité existante.',
    deliverables: [
      'Architecture et dimensionnement',
      'Déploiement Docker ou On-Premise',
      'Connexion aux sources de logs et outils internes',
    ],
    billing: 'Forfait ou devis projet',
  },
  {
    id: 'forensics',
    title: 'Forensique numérique',
    description:
      'Analyse approfondie des artefacts systèmes pour établir la chronologie technique d’une compromission.',
    deliverables: [
      'Analyse mémoire et disque',
      'Investigation de journaux et registres',
      'Analyse de malwares et rapport technique',
    ],
    billing: 'Forfait ou tarif journalier',
  },
  {
    id: 'ir',
    title: 'Réponse à incident',
    description:
      'Investigation technique rapide, qualification de l’incident et assistance opérationnelle à la remédiation.',
    deliverables: [
      'Triage et confinement initial',
      'Analyse des vecteurs d’intrusion',
      'Recommandations de durcissement',
    ],
    billing: 'Tarif journalier ou devis projet',
  },
  {
    id: 'fraud',
    title: 'Investigation de fraude',
    description:
      'Enquête sur les fraudes numériques et financières, incluant l’analyse des traces de transactions Mobile Money.',
    deliverables: [
      'Corrélation d’événements et traces financières',
      'Préservation de preuves SHA-256',
      'Rapport exploitable pour arbitrage ou procédure',
    ],
    billing: 'Forfait ou devis projet',
  },
  {
    id: 'training',
    title: 'Formation et conseil',
    description:
      'Montée en compétence des équipes SOC/CSIRT, formation à l’investigation forensique et conseil en cybersécurité.',
    deliverables: [
      'Ateliers pratiques DFIR et SOC/CSIRT',
      'Prise en main d’IRYX Optima',
      'Accompagnement méthodologique',
    ],
    billing: 'Forfait par session ou tarif journalier',
  },
]

export const RESOURCE_DIMENSIONS: readonly ResourceDimensionItem[] = [
  {
    title: 'Stockage',
    description: 'Volume des preuves conservées, durée de rétention et sauvegardes.',
  },
  {
    title: 'Traitement',
    description: 'Capacité CPU, mémoire vive, temps d’exécution et outils forensiques mobilisés.',
  },
  {
    title: 'Consommation IA',
    description: 'Nombre de rapports générés et consommation de tokens API.',
  },
]
