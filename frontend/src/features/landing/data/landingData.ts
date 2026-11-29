import type { IrixScreenshotKey } from '../../../assets/screenshots'

export interface NavItem {
  readonly label: string
  readonly href: string
}

export interface StatHighlight {
  readonly value: string
  readonly label: string
  readonly source: string
}

export interface PersonaCardItem {
  readonly roleTitle: string
  readonly badge: string
  readonly need: string
  readonly constraint: string
}

export interface PipelineStepItem {
  readonly stepNumber: string
  readonly title: string
  readonly kind: 'deterministic' | 'agent' | 'gate'
  readonly kindLabel: string
  readonly description: string
}

export interface FeatureShowcaseTab {
  readonly id: string
  readonly tabLabel: string
  readonly title: string
  readonly summary: string
  readonly bullets: readonly string[]
  readonly screenshotKey: IrixScreenshotKey
  readonly badgeLabel: string
  readonly badgeVariant: 'primary' | 'agent' | 'warning' | 'success'
}

export interface ForensicToolItem {
  readonly name: string
  readonly library: string
  readonly timeout: string
  readonly scope: string
}

export interface DemoWalkthroughStep {
  readonly id: string
  readonly stepLabel: string
  readonly title: string
  readonly actorLabel: string
  readonly actorKind: 'deterministic' | 'agent' | 'gate'
  readonly summary: string
  readonly technicalPreviewTitle: string
  readonly technicalLines: readonly string[]
  readonly screenshotKey: IrixScreenshotKey
}

export interface SecurityPillarItem {
  readonly title: string
  readonly tag: string
  readonly description: string
}

export interface PricingTierItem {
  readonly id: string
  readonly name: string
  readonly audience: string
  readonly deployment: string
  readonly availabilityLabel: string
  readonly availabilityVariant: 'success' | 'warning'
  readonly isAvailable: boolean
  readonly monthlyLabel: string
  readonly annualLabel: string
  readonly priceNote: string
  readonly highlighted?: boolean
  readonly features: readonly string[]
  readonly ctaLabel: string
  readonly ctaAction: 'register' | 'demo'
}

export interface BusinessModelSummaryItem {
  readonly id: string
  readonly title: string
  readonly description: string
}

export interface ComplementaryOfferItem {
  readonly id: string
  readonly name: string
  readonly availabilityLabel: string
  readonly description: string
}

export interface RoadmapHorizonItem {
  readonly phase: string
  readonly statusLabel: string
  readonly statusVariant: 'success' | 'primary' | 'outline'
  readonly title: string
  readonly items: readonly string[]
}

export const LANDING_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Enjeux', href: '#enjeux' },
  { label: 'IA Agentique', href: '#fonctionnement' },
  { label: 'Fonctionnalités', href: '#fonctionnalites' },
  { label: 'Démonstration', href: '#demonstration' },
  { label: 'Offres', href: '#offres' },
  { label: 'Perspectives', href: '#perspectives' },
]

export const HERO_REASSURANCE_TAGS: readonly string[] = [
  'Scellement SHA-256',
  'Verifier Zéro LLM',
  'Portes Humaines H1 / H2 / H3',
  'Pseudonymisation Presidio',
]

export const PROBLEM_METRICS: readonly StatHighlight[] = [
  {
    value: '277 jours',
    label:
      'Délai moyen pour identifier et contenir une violation de données, pour un coût moyen de 4,45 M$.',
    source: 'IBM Cost of a Data Breach Report 2023',
  },
  {
    value: '+30 % / an',
    label:
      "Hausse des attaques par rançongiciel et fraudes au virement (BEC) en Afrique de l'Ouest, avec plus de 100 000 spécialistes manquants.",
    source: 'Interpol African Cyberthreat 2023 & WEF',
  },
  {
    value: '74 %',
    label:
      'Des praticiens forensiques identifient le volume brut et la fragmentation des outils comme le principal frein aux enquêtes.',
    source: 'SANS DFIR Survey 2023',
  },
]

export const TARGET_PERSONAS: readonly PersonaCardItem[] = [
  {
    roleTitle: 'Analyste SOC (N1 / N2)',
    badge: 'Triage rapide',
    need: 'Corréler rapidement des journaux volumineux et hétérogènes sans saturation cognitive.',
    constraint: 'Respecter des SLA stricts malgré la complexité du parsing binaire bas niveau.',
  },
  {
    roleTitle: 'Enquêteur numérique DFIR',
    badge: 'Rigueur forensique',
    need: 'Préserver la chaîne de possession et éliminer toute hallucination par validation déterministe.',
    constraint:
      "Interdiction d'exfiltrer des preuves brutes vers des services tiers non maîtrisés.",
  },
  {
    roleTitle: 'Responsable Sécurité (CISO / RSSI)',
    badge: 'Souveraineté & Audit',
    need: 'Disposer de chronologies claires pour la direction et les régulateurs (CDP, ARTCI).',
    constraint: 'Maîtriser les coûts externes et pallier la pénurie de profils seniors DFIR.',
  },
]

export const AGENTIC_PIPELINE_STEPS: readonly PipelineStepItem[] = [
  {
    stepNumber: '01',
    title: 'Ingestion & Scellement',
    kind: 'deterministic',
    kindLabel: 'Déterministe',
    description:
      'Téléversement en flux continu, détection binaire réelle, empreinte SHA-256 et stockage en lecture seule.',
  },
  {
    stepNumber: '02',
    title: 'Agent Planner',
    kind: 'agent',
    kindLabel: 'Agent IA',
    description:
      "Analyse l'inventaire des preuves sans lire les octets bruts et propose un plan borné de 4 à 8 étapes.",
  },
  {
    stepNumber: '03',
    title: 'Porte Humaine H1',
    kind: 'gate',
    kindLabel: 'Contrôle H1',
    description:
      "L'analyste valide, ajuste ou rejette la stratégie technique avant le lancement du moindre parseur.",
  },
  {
    stepNumber: '04',
    title: 'Executor & Gateway',
    kind: 'deterministic',
    kindLabel: 'Sandbox isolée',
    description:
      'Exécution séquentielle des outils autorisés dans un conteneur sans réseau, sans shell et non privilégié.',
  },
  {
    stepNumber: '05',
    title: 'Analyst & Verifier',
    kind: 'agent',
    kindLabel: 'IA + Zéro LLM',
    description:
      "L'Analyst formule des hypothèses sourcées ; le Verifier algorithmique rejette toute référence absente en base.",
  },
  {
    stepNumber: '06',
    title: 'Corrélateur & Portes H2 / H3',
    kind: 'gate',
    kindLabel: 'Contrôle H2 / H3',
    description:
      "Chronologie UTC unifiée, validation des constats (H2), pseudonymisation Presidio et autorisation d'export (H3).",
  },
]

export const AI_BOUNDARIES = {
  does: [
    'Proposer un plan structuré à partir des types de preuves disponibles',
    'Corréler des milliers d’observations normalisées en UTC',
    'Formuler des hypothèses d’attaque accompagnées de leurs preuves sources',
    'Rédiger une synthèse structurée à partir de données pseudonymisées',
  ],
  neverDoes: [
    'Exécuter un outil technique sans validation humaine H1',
    'Accéder à un interpréteur shell (bash, PowerShell, cmd)',
    'Inventer ou modifier un identifiant d’observation (bloqué par le Verifier)',
    'Transmettre des entités sensibles brutes vers un LLM externe sans porte H3',
  ],
} as const

export const FEATURE_SHOWCASE_TABS: readonly FeatureShowcaseTab[] = [
  {
    id: 'cases',
    tabLabel: 'Dossiers & RBAC',
    title: 'Pilotage multi-organisations et isolation par dossier',
    summary:
      'Organisez vos incidents par entité cliente avec un contrôle d’accès strict à chaque route et quatre rôles métier distincts.',
    bullets: [
      'Cloisonnement strict entre organisations via vérification systématique des accès dossier',
      'Rôles dédiés : admin, investigator, analyst et viewer en lecture seule',
      'Suivi d’avancement clair sur les jalons de l’enquête et statut du dossier',
    ],
    screenshotKey: 'dashboardCases',
    badgeLabel: 'Gouvernance',
    badgeVariant: 'primary',
  },
  {
    id: 'evidence',
    tabLabel: 'Preuves SHA-256',
    title: 'Chaîne de possession et scellement cryptographique',
    summary:
      'Chaque artefact importé est vérifié, empreinté en SHA-256 dès son ingestion et monté exclusivement en lecture seule.',
    bullets: [
      'Streaming sécurisé par blocs et calcul immédiat de l’empreinte SHA-256',
      'Interdiction formelle de l’écrasement silencieux d’une preuve existante',
      'Tiroir technique dédié avec historique d’ingestion et métadonnées binaires',
    ],
    screenshotKey: 'evidenceSealing',
    badgeLabel: 'Intégrité',
    badgeVariant: 'success',
  },
  {
    id: 'plan',
    tabLabel: 'Plan & Porte H1',
    title: 'Arbitrage humain avant toute exécution technique',
    summary:
      'L’agent Planner recommande la séquence d’analyse adaptée aux artefacts présents. L’analyste garde le dernier mot.',
    bullets: [
      'Plan borné entre 4 et 8 étapes d’outils forensiques autorisés',
      'Validation complète, retrait unitaire d’étape ou rejet argumenté',
      'Traçabilité de la décision H1 avec identité de l’analyste et horodatage UTC',
    ],
    screenshotKey: 'planGateH1',
    badgeLabel: 'Porte H1',
    badgeVariant: 'warning',
  },
  {
    id: 'agents',
    tabLabel: 'Agents & Console',
    title: 'Supervision des agents et reprise sur incident',
    summary:
      'Suivez l’avancement de chaque rôle en temps réel maîtrisé et reprenez une enquête interrompue sans réexécuter les étapes réussies.',
    bullets: [
      'Persistance transactionnelle de l’état LangGraph dans PostgreSQL',
      'Isolation stricte de chaque outil via la Gateway forensique',
      'Possibilité de mise en pause, reprise ou relance ciblée en cas de timeout',
    ],
    screenshotKey: 'agentsOrchestration',
    badgeLabel: 'Orchestration IA',
    badgeVariant: 'agent',
  },
  {
    id: 'results',
    tabLabel: 'Chronologie UTC',
    title: 'Corrélation multi-sources sur une frise unifiée',
    summary:
      'Croisez instantanément journaux Windows EVTX, ruches de registre, Prefetch et mémoire RAM sur une chronologie normalisée en UTC.',
    bullets: [
      'Trois vues dédiées : Chronologie UTC, Artefacts extraits et Hypothèses',
      'Filtrage rapide par source technique, outil d’extraction et fenêtre temporelle',
      'Accès direct au panneau de la preuve brute d’origine depuis chaque événement',
    ],
    screenshotKey: 'resultsTimeline',
    badgeLabel: 'Corrélation',
    badgeVariant: 'primary',
  },
  {
    id: 'review',
    tabLabel: 'Revue & Rapports',
    title: 'Validation H2/H3, Presidio et rapports scellés',
    summary:
      'Contrôlez la synthèse anonymisée avant tout appel externe, validez chaque constat et exportez des rapports opposables et auditables.',
    bullets: [
      'Masquage déterministe des IP, comptes et noms d’hôtes via Microsoft Presidio',
      'Exports Markdown et JSON scellés par empreinte SHA-256 et historique de versions',
      'Journal d’audit immuable en ajout seul consignant chaque action critique',
    ],
    screenshotKey: 'reviewPresidio',
    badgeLabel: 'Portes H2 / H3',
    badgeVariant: 'warning',
  },
]

export const FORENSIC_TOOLS: readonly ForensicToolItem[] = [
  {
    name: 'hash_sha256',
    library: 'hashlib',
    timeout: '30 s',
    scope: 'Calcul cryptographique intégral ou segmenté pour prouver l’intégrité des artefacts.',
  },
  {
    name: 'parse_text_logs',
    library: 'Python / Regex',
    timeout: '60 s',
    scope: 'Extraction structurée de journaux texte et CSV avec normalisation ISO-8601 UTC.',
  },
  {
    name: 'parse_evtx',
    library: 'python-evtx',
    timeout: '180 s',
    scope: 'Analyse des canaux Windows Security, System et PowerShell (dont Event ID 4104).',
  },
  {
    name: 'parse_registry',
    library: 'regipy',
    timeout: '120 s',
    scope: 'Inspection des ruches SYSTEM, SOFTWARE et NTUSER.DAT (persistance Run/RunOnce).',
  },
  {
    name: 'parse_execution',
    library: 'dissect',
    timeout: '120 s',
    scope: 'Extraction des métadonnées d’exécution récente Windows depuis les fichiers Prefetch.',
  },
  {
    name: 'analyze_memory',
    library: 'volatility3',
    timeout: '300 s',
    scope: 'Analyse RAM hors ligne avec symboles ISF (pslist, pstree, cmdline, netscan, malfind).',
  },
]

export const DEMO_WALKTHROUGH_STEPS: readonly DemoWalkthroughStep[] = [
  {
    id: 'demo-case',
    stepLabel: 'Étape 1',
    title: 'Ouverture du dossier : Attaque Ransomware Serveur AD',
    actorLabel: 'Organisation : Banque Atlantique DFIR',
    actorKind: 'deterministic',
    summary:
      'L’analyste crée le dossier d’incident et importe 3 artefacts collectés sur le contrôleur de domaine compromis.',
    technicalPreviewTitle: 'Preuves scellées dans le dossier',
    technicalLines: [
      'Security.evtx               | EVTX   | SHA-256: 9f4c...a81e | READ-ONLY',
      'POWERSHELL.EXE-DEMO1234.pf  | PREFETCH | SHA-256: 4b21...c309 | READ-ONLY',
      'MEMORY.DMP                  | RAM    | SHA-256: e70a...19f4 | READ-ONLY',
    ],
    screenshotKey: 'evidenceSealing',
  },
  {
    id: 'demo-h1',
    stepLabel: 'Étape 2',
    title: 'Proposition du Planner et arbitrage Porte H1',
    actorLabel: 'Agent Planner + Validation H1',
    actorKind: 'gate',
    summary:
      'Le Planner propose un plan de 5 appels ciblés. L’enquêteur vérifie les paramètres et approuve l’exécution.',
    technicalPreviewTitle: 'Plan validé à la porte H1',
    technicalLines: [
      '[1] parse_evtx       -> canaux Security (4624, 4688) sur Security.evtx',
      '[2] parse_execution  -> horodatages Prefetch sur POWERSHELL.EXE-DEMO1234.pf',
      '[3] analyze_memory   -> windows.pstree, netscan, malware.malfind sur MEMORY.DMP',
      'STATUS: APPROVED_BY_HUMAN_H1 (investigator@iryx.local)',
    ],
    screenshotKey: 'planGateH1',
  },
  {
    id: 'demo-exec',
    stepLabel: 'Étape 3',
    title: 'Exécution isolée via la Forensic Gateway',
    actorLabel: 'Executor + Conteneur Air-Gapped',
    actorKind: 'deterministic',
    summary:
      'Les parseurs tournent sans accès réseau ni shell, et produisent des observations normalisées en UTC dans PostgreSQL.',
    technicalPreviewTitle: 'Observations extraites et normalisées',
    technicalLines: [
      '2026-11-29T12:18:04Z | EVTX 4688   | powershell.exe -enc ... parent: winword.exe',
      '2026-11-29T12:19:11Z | PREFETCH    | POWERSHELL.EXE run_count=3',
      '2026-11-29T12:20:02Z | VOL_MALFIND | PID 4128 zone mémoire RWX suspecte',
    ],
    screenshotKey: 'agentsOrchestration',
  },
  {
    id: 'demo-verify',
    stepLabel: 'Étape 4',
    title: 'Hypothèses de l’Analyst certifiées par le Verifier',
    actorLabel: 'Agent Analyst + Verifier Zéro LLM',
    actorKind: 'agent',
    summary:
      'L’Analyst relie l’exécution PowerShell à l’injection mémoire. Le Verifier contrôle chaque ID d’observation avant affichage.',
    technicalPreviewTitle: 'Contrôle d’intégrité des constats',
    technicalLines: [
      'Finding #F-01 : Exécution script encodé et injection mémoire (Confiance: 0.94)',
      'Verifier SQL  : 3/3 observations vérifiées, 2/2 ToolExecutions valides',
      'Verdict       : ADMISSIBLE POUR REVUE H2',
    ],
    screenshotKey: 'resultsTimeline',
  },
  {
    id: 'demo-h3',
    stepLabel: 'Étape 5',
    title: 'Revue H2, pseudonymisation Presidio et Porte H3',
    actorLabel: 'Analyste + Microsoft Presidio',
    actorKind: 'gate',
    summary:
      'Avant de solliciter le Rapporteur, Presidio remplace les identifiants sensibles et affiche l’aperçu exact à valider.',
    technicalPreviewTitle: 'Dictionnaire de pseudonymisation (Porte H3)',
    technicalLines: [
      '10.24.18.42            -> IP_INTERNAL_1',
      'DC01.atlantique.local  -> HOST_SERVER_01',
      'svc_backup_adm         -> USER_ACCOUNT_A',
    ],
    screenshotKey: 'reviewPresidio',
  },
  {
    id: 'demo-report',
    stepLabel: 'Étape 6',
    title: 'Rapport scellé et piste d’audit immuable',
    actorLabel: 'Agent Rapporteur + AuditEvent',
    actorKind: 'deterministic',
    summary:
      'Le rapport Markdown et JSON est généré avec son empreinte SHA-256, tandis que chaque décision reste consignée en ajout seul.',
    technicalPreviewTitle: 'Livrable et traçabilité finale',
    technicalLines: [
      'Report SHA-256 : 7d18b4...902c (Format Markdown + JSON)',
      'AuditEvent #42 : REPORT_GENERATED | actor=investigator@iryx.local',
      'Immutabilité   : UPDATE / DELETE verrouillés au niveau SQL',
    ],
    screenshotKey: 'reportAudit',
  },
]

export const SECURITY_PILLARS: readonly SecurityPillarItem[] = [
  {
    title: 'Preuves en lecture seule',
    tag: 'Read-Only & SHA-256',
    description:
      'Les volumes de preuves sont montés en lecture seule et scellés dès l’ingestion, sans aucun écrasement possible.',
  },
  {
    title: 'Exécution hermétique',
    tag: 'Air-Gapped Sandbox',
    description:
      'Conteneurs dédiés sans accès réseau, sans privilèges root et sans aucun interpréteur de commandes exposé.',
  },
  {
    title: 'Souveraineté & LLM libre',
    tag: 'OpenAI Compatible',
    description:
      'Déployable sur serveur privé via Docker Compose avec modèles locaux ou fournisseurs cloud compatibles OpenAI.',
  },
  {
    title: 'Audit en ajout seul',
    tag: 'Anti-Injection & Audit',
    description:
      'Données forensiques isolées comme entrées passives et traçabilité SQL immuable de chaque arbitrage humain.',
  },
]

export const BUSINESS_MODEL_SUMMARIES: readonly BusinessModelSummaryItem[] = [
  {
    id: 'open-core-cloud',
    title: 'Édition Open Core : Cloud & Private',
    description:
      'Un socle open source exploitable (IRYX Core) complété par des modules avancés (IRYX Professional), proposé en SaaS managé avec quotas stockage/traitement distincts ou en licence dédiée chez le client.',
  },
  {
    id: 'services-expertise',
    title: 'Services professionnels & Expertise',
    description:
      'En complément du logiciel, IRYX Services accompagnera vos équipes pour le déploiement, l’intégration, la formation SOC/CSIRT et la conduite d’investigations numériques encadrées.',
  },
]

export const PRICING_TIERS: readonly PricingTierItem[] = [
  {
    id: 'pilot',
    name: 'Évaluation & Pilotes',
    audience: 'Découvrez IRYX sur données de test ou lors d’un pilote encadré.',
    deployment: 'Cloud d’évaluation · IRYX Core',
    availabilityLabel: 'Disponible',
    availabilityVariant: 'success',
    isAvailable: true,
    monthlyLabel: 'Accès pilote gratuit',
    annualLabel: 'Accès pilote gratuit',
    priceNote: 'Démarrage immédiat sans engagement',
    highlighted: true,
    features: [
      'Espace organisation et dossiers isolés (RBAC)',
      'Ingestion SHA-256 et preuves en lecture seule',
      'Parseurs EVTX, Registre, Prefetch, Logs et RAM',
      'Portes humaines H1/H2/H3 et rapports scellés',
    ],
    ctaLabel: 'Tester la plateforme',
    ctaAction: 'register',
  },
  {
    id: 'cloud',
    name: 'IRYX Cloud',
    audience: 'Pour consultants, petites équipes et organisations en mode SaaS managé.',
    deployment: 'SaaS managé · Stockage & traitement dissociés',
    availabilityLabel: 'Non encore disponible',
    availabilityVariant: 'warning',
    isAvailable: false,
    monthlyLabel: 'Abonnement mensuel',
    annualLabel: 'Abonnement annuel',
    priceNote: 'Non encore disponible · Tarifs finalisés après pilotes',
    features: [
      'Quotas distincts stockage et traitement (CPU, RAM, IA)',
      'Estimation du coût avant et après chaque analyse',
      'Packs complémentaires en cas de dépassement',
      'Collaboration avancée et reporting IRYX Professional',
    ],
    ctaLabel: 'Rejoindre la liste pilote',
    ctaAction: 'demo',
  },
  {
    id: 'private',
    name: 'IRYX Private',
    audience: 'Pour banques, CERT/CSIRT, administrations et grandes entreprises.',
    deployment: 'Déploiement On-Premise ou environnement dédié',
    availabilityLabel: 'Non encore disponible',
    availabilityVariant: 'warning',
    isAvailable: false,
    monthlyLabel: 'Licence annuelle',
    annualLabel: 'Licence annuelle',
    priceNote: 'Non encore disponible · Licence, installation et maintenance',
    features: [
      'Hébergement souverain dans votre infrastructure',
      'Installation, paramétrage et tests de recette',
      'Mises à jour, support et engagements SLA dédiés',
      'Options haute disponibilité, hors ligne et BYOK',
    ],
    ctaLabel: 'Être informé du lancement',
    ctaAction: 'demo',
  },
]

export const COMPLEMENTARY_OFFERS: readonly ComplementaryOfferItem[] = [
  {
    id: 'pay-per-case',
    name: 'Paiement à l’investigation',
    availabilityLabel: 'Non encore disponible',
    description:
      'Crédits prépayés ou forfait ponctuel dans IRYX Cloud pour les besoins occasionnels.',
  },
  {
    id: 'services',
    name: 'IRYX Services',
    availabilityLabel: 'Non encore disponible',
    description:
      'Déploiement, intégration, formation SOC/CSIRT et missions d’investigation sur devis.',
  },
  {
    id: 'api-integrations',
    name: 'API & Intégrations',
    availabilityLabel: 'Non encore disponible',
    description:
      'Abonnement API et connecteurs pour intégrer IRYX à vos outils SIEM, SOAR ou internes.',
  },
]

export const ROADMAP_HORIZONS: readonly RoadmapHorizonItem[] = [
  {
    phase: 'V1 Actuelle',
    statusLabel: 'Disponible',
    statusVariant: 'success',
    title: 'Socle Core & Pilotes Cloud',
    items: [
      'Gestion multi-organisations, dossiers et RBAC',
      'Scellement SHA-256 et parseurs EVTX, Registre, Prefetch, Logs, RAM',
      'Orchestration LangGraph, Verifier zéro LLM, Presidio et Audit',
      'Première version Cloud d’évaluation et cadrage Open Core',
    ],
  },
  {
    phase: 'Horizon Court Terme',
    statusLabel: 'Non encore disponible',
    statusVariant: 'primary',
    title: 'Offre Cloud & Arsenal forensique',
    items: [
      'Ouverture d’IRYX Cloud avec quotas stockage / traitement',
      'Option Paiement à l’investigation pour besoins ponctuels',
      'Extraction de systèmes de fichiers (pytsk3) et détection YARA',
      'Extracteur automatique d’indicateurs de compromission (IOC)',
    ],
  },
  {
    phase: 'Horizon Moyen Terme',
    statusLabel: 'Non encore disponible',
    statusVariant: 'outline',
    title: 'IRYX Private, Services & Échelle',
    items: [
      'Lancement d’IRYX Private On-Premise avec SLA dédié',
      'Offres IRYX Services (formation, intégration, investigations) et API',
      'Application de bureau hors ligne (Tauri) et moteurs Plaso, Zeek, Suricata',
      'Orchestration distribuée Kubernetes / Helm',
    ],
  },
]
