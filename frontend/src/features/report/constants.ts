/**
 * Constantes textuelles de la consultation et du téléchargement des rapports scellés (Story 14.3).
 */
export const REPORT_EMPTY_MESSAGE =
  'Aucun rapport scellé disponible pour ce dossier. Validez les constats en porte H2 puis arbitrez la porte H3 pour déclencher la rédaction.'
export const REPORT_GENERATING_MESSAGE = 'Compilation et scellement du rapport en cours...'
export const REPORT_RETRY_LABEL = 'Réessayer'
export const REPORT_RETRY_CONNECTION_LABEL = 'Réessayer la connexion'
export const REPORT_FORBIDDEN_MESSAGE = "Vous n'avez pas accès aux rapports de ce dossier."
export const REPORT_ERROR_FALLBACK_MESSAGE =
  'Les rapports sont momentanément indisponibles. Veuillez réessayer.'
export const REPORT_NETWORK_CUTOFF_MESSAGE =
  'Connexion interrompue. La scrutation a été arrêtée (DP-05).'

export const REPORT_READ_ONLY_NOTE =
  'Document scellé en lecture seule, affiché exactement tel que persisté côté serveur (DP-03).'
export const REPORT_FORMATS_NOTE =
  'Formats scellés disponibles : Markdown (.md) et JSON structuré (.json).'

export const REPORT_UNKNOWN_LABEL_PREFIX = 'État inconnu'
export const REPORT_UNKNOWN_DISABLED_NOTE =
  'État non répertorié : les actions dépendantes du rapport sont désactivées par mesure de sécurité.'

export const REPORT_DOWNLOAD_LABEL = 'Télécharger le rapport scellé'
export const REPORT_DOWNLOAD_IN_PROGRESS_LABEL = 'Téléchargement en cours...'
export const REPORT_DOWNLOAD_DISABLED_NOTE =
  'Sélectionnez une version validée ou exportée pour télécharger les octets scellés.'
export const REPORT_DOWNLOAD_READY_NOTE =
  'Téléchargement direct des octets exactement persistés avec vérification d’en-tête X-Report-SHA256.'
export const REPORT_DOWNLOAD_ERROR_MESSAGE =
  'Le téléchargement du rapport a échoué. Veuillez réessayer.'

export const REPORT_FINGERPRINT_LABEL = 'Empreinte SHA-256 du livrable'

export const REPORT_STATUS_LABELS: Record<string, string> = {
  draft: 'EN COURS',
  validated: 'VALIDÉ',
  exported: 'EXPORTÉ',
}

export function isKnownReportStatus(status: string | null | undefined): boolean {
  return status === 'draft' || status === 'validated' || status === 'exported'
}

export function formatReportStatus(status: string | null | undefined): {
  readonly label: string
  readonly isKnown: boolean
} {
  if (!status) return { label: `${REPORT_UNKNOWN_LABEL_PREFIX} (non fourni)`, isKnown: false }
  const label = REPORT_STATUS_LABELS[status]
  if (!label) return { label: `${REPORT_UNKNOWN_LABEL_PREFIX} (${status})`, isKnown: false }
  return { label, isKnown: true }
}
