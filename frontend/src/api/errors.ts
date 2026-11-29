/**
 * Utilitaire d'extraction des messages d'erreur API (FastAPI IRYX + compatibilité MSW).
 * Supporte l'enveloppe standardisée `{"error": {"code", "message"}}` et `{"detail": ...}`.
 */
export function extractApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') {
    return fallback
  }

  const record = payload as Record<string, unknown>

  const errorObj = record.error
  if (errorObj && typeof errorObj === 'object') {
    const errRecord = errorObj as Record<string, unknown>
    if (typeof errRecord.message === 'string' && errRecord.message.trim()) {
      return errRecord.message.trim()
    }
  }

  if (typeof record.detail === 'string' && record.detail.trim()) {
    return record.detail.trim()
  }

  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const first = record.detail[0] as Record<string, unknown> | undefined
    if (first && typeof first.msg === 'string' && first.msg.trim()) {
      return first.msg.trim()
    }
  }

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message.trim()
  }

  return fallback
}
