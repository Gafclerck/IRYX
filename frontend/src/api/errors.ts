/**
 * Helpers partagés d'extraction des erreurs API REST.
 * Supporte à la fois l'enveloppe normalisée du backend FastAPI
 * (`{"error": {"code": "...", "message": "..."}}`) et le format plat
 * utilisé par certains scénarios simulés (`{"detail": "...", "code": "..."}`).
 */

interface RawErrorEnvelope {
  readonly error?: {
    readonly code?: unknown
    readonly message?: unknown
    readonly [key: string]: unknown
  }
  readonly detail?: unknown
  readonly message?: unknown
  readonly code?: unknown
  readonly [key: string]: unknown
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** Lit un champ texte soit à la racine du payload, soit dans `payload.error`. */
export function readErrorTextField(error: unknown, field: string): string | null {
  const root = asRecord(error) as RawErrorEnvelope
  const nested = asRecord(root.error)
  return nonEmptyString(nested[field]) ?? nonEmptyString(root[field])
}

/** Extrait le message utilisateur lisible depuis une erreur API ou retourne le fallback. */
export function extractApiErrorMessage(error: unknown, fallback: string): string {
  const root = asRecord(error) as RawErrorEnvelope
  const nested = asRecord(root.error)
  const nestedMsg = nonEmptyString(nested.message)
  if (nestedMsg) return nestedMsg

  const rootDetail = nonEmptyString(root.detail)
  if (rootDetail) return rootDetail

  if (Array.isArray(root.detail) && root.detail.length > 0) {
    const first = asRecord(root.detail[0])
    const firstMsg = nonEmptyString(first.msg)
    if (firstMsg) return firstMsg
  }

  return nonEmptyString(root.message) ?? fallback
}

/** Extrait le code métier depuis une erreur API (enveloppe `error.code` ou `code` à plat). */
export function extractApiErrorCode(error: unknown): string | null {
  return readErrorTextField(error, 'code')
}
