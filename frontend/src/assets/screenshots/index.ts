import dashboardCases from './iryx-dashboard-cases.png'
import evidenceSealing from './iryx-evidence-sealing.png'
import planGateH1 from './iryx-plan-gate-h1.png'
import agentsOrchestration from './iryx-agents-orchestration.png'
import resultsTimeline from './iryx-results-timeline.png'
import reviewPresidio from './iryx-review-presidio.png'
import reportAudit from './iryx-report-audit.png'

export type IrixScreenshotKey =
  | 'dashboardCases'
  | 'evidenceSealing'
  | 'planGateH1'
  | 'agentsOrchestration'
  | 'resultsTimeline'
  | 'reviewPresidio'
  | 'reportAudit'

export interface IrixScreenshotAsset {
  readonly key: IrixScreenshotKey
  readonly src: string
  readonly title: string
  readonly routeLabel: string
  readonly alt: string
  readonly caption: string
}

/**
 * Registre des captures d'écran de l'application IRYX.
 * Chaque entrée pointe vers un fichier dédié dans `src/assets/screenshots/`
 * afin de permettre le remplacement unitaire des captures sans modifier le code.
 */
export const IRIX_SCREENSHOTS: Record<IrixScreenshotKey, IrixScreenshotAsset> = {
  dashboardCases: {
    key: 'dashboardCases',
    src: dashboardCases,
    title: 'Tableau de bord des enquêtes',
    routeLabel: '/cases',
    alt: 'Capture du tableau de bord des enquêtes IRYX pour Banque Atlantique DFIR',
    caption:
      'Vue consolidée des dossiers ouverts, en cours, en revue et clôturés par organisation.',
  },
  evidenceSealing: {
    key: 'evidenceSealing',
    src: evidenceSealing,
    title: 'Registre et scellement des preuves',
    routeLabel: '/cases/:caseId/evidence',
    alt: 'Capture du registre des preuves et du scellement cryptographique SHA-256 dans IRYX',
    caption:
      'Acquisition en flux continu, empreinte SHA-256 vérifiée et stockage en lecture seule.',
  },
  planGateH1: {
    key: 'planGateH1',
    src: planGateH1,
    title: "Plan d'investigation et porte H1",
    routeLabel: '/cases/:caseId/plan',
    alt: "Capture de la validation humaine H1 du plan d'investigation proposé par l'agent Planner",
    caption:
      "Arbitrage humain obligatoire sur la séquence d'outils proposée avant toute exécution.",
  },
  agentsOrchestration: {
    key: 'agentsOrchestration',
    src: agentsOrchestration,
    title: "Console d'orchestration des agents",
    routeLabel: '/cases/:caseId/run',
    alt: "Capture de la console d'exécution des agents forensiques dans IRYX",
    caption: "Suivi en direct de l'exécution isolée des parseurs et de la progression par rôle.",
  },
  resultsTimeline: {
    key: 'resultsTimeline',
    src: resultsTimeline,
    title: 'Chronologie UTC et corrélations',
    routeLabel: '/cases/:caseId/results',
    alt: 'Capture de la chronologie UTC unifiée et des artefacts corrélés dans IRYX',
    caption: 'Frise chronologique multi-sources normalisée en UTC avec lien vers la preuve brute.',
  },
  reviewPresidio: {
    key: 'reviewPresidio',
    src: reviewPresidio,
    title: 'Revue H2 et pseudonymisation H3',
    routeLabel: '/cases/:caseId/review',
    alt: 'Capture de la revue des constats H2 et de la prévisualisation Presidio H3',
    caption:
      'Validation des constats certifiés et contrôle de la synthèse anonymisée avant rapport.',
  },
  reportAudit: {
    key: 'reportAudit',
    src: reportAudit,
    title: "Rapports scellés et piste d'audit",
    routeLabel: '/cases/:caseId/report',
    alt: "Capture de la génération de rapport scellé et du journal d'audit immuable",
    caption: 'Restitution opposable en Markdown ou JSON et journalisation en ajout seul.',
  },
} as const
