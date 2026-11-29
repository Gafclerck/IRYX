/**
 * Utilitaires de formatage forensique purs (SHA-256 et horodatages UTC).
 */

export function formatTruncatedSha256(hash: string): string {
  if (hash.length <= 16) return hash
  return `${hash.slice(0, 8)}...${hash.slice(-8)}`
}

export function formatUtcTimestampDisplay(
  value: string | null | undefined,
  showSeconds = false,
  fallback = '—',
): string {
  if (!value) return fallback
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value

  const yyyy = parsed.getUTCFullYear()
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(parsed.getUTCDate()).padStart(2, '0')
  const hh = String(parsed.getUTCHours()).padStart(2, '0')
  const min = String(parsed.getUTCMinutes()).padStart(2, '0')
  if (!showSeconds) {
    return `${yyyy}-${mm}-${dd} ${hh}:${min} UTC`
  }
  const ss = String(parsed.getUTCSeconds()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss} UTC`
}
