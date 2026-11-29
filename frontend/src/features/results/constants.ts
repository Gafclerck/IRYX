/**
 * Constantes d'exploration des résultats (Story 14.1, DP-01, DP-04).
 */
export const TIMELINE_PAGE_SIZE = 100

export const EMPTY_TIMELINE_MESSAGE = 'Aucun événement chronologique.'
export const EMPTY_TIMELINE_DETAIL =
  'Aucun événement chronologique ne correspond aux critères sélectionnés.'

export const SOURCE_PANEL_TITLE = 'Inspection de la source forensique'
export const SOURCE_PANEL_OPEN_NOTE =
  'Cliquez sur un événement ou sur sa source pour inspecter l’extrait brut dans le tiroir latéral.'
export const SOURCE_CONFIDENTIALITY_NOTE =
  'Original conservé en local. Aucun contenu original transmis.'
export const SOURCE_EMPTY_MESSAGE = 'Aucun détail textuel supplémentaire pour cette observation'
export const SOURCE_UNAVAILABLE_MESSAGE = 'Données de source indisponibles'
export const SOURCE_FORBIDDEN_MESSAGE = 'Consultation de la source interdite.'
export const SOURCE_NOT_FOUND_MESSAGE = 'Source introuvable.'
export const SOURCE_TRUNCATION_MESSAGE = 'Extrait tronqué à 500 lignes / 64 Ko'
export const SOURCE_UNKNOWN_STATUS_PREFIX = 'État inconnu'
export const SOURCE_UNAVAILABLE_FIELD_LABEL = 'Non communiqué'

export const CORRELATIONS_EMPTY_TITLE = 'Aucune corrélation multi-sources détectée'
export const CORRELATIONS_EMPTY_DESCRIPTION =
  'Aucun groupe de corrélation ni exécution d’outil n’est encore associé à ce dossier.'

export const HYPOTHESES_EMPTY_TITLE = 'Aucune hypothèse ou constat formulé'
export const HYPOTHESES_EMPTY_DESCRIPTION =
  'L’agent Analyste n’a encore enregistré aucun constat pour cette enquête.'

export const TOOL_STATUS_LABELS: Record<string, string> = {
  success: 'SUCCÈS',
  error: 'ERREUR',
  timeout: 'EXPIRÉ',
}
