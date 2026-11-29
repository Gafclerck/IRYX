import { useCallback, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { REPORT_DOWNLOAD_ERROR_MESSAGE } from '../constants'
import { downloadReportBytes } from '../services/reportService'
import type { ReportFormat, ReportOut } from '../types'

const FILE_EXTENSIONS: Record<ReportFormat, string> = {
  markdown: 'md',
  json: 'json',
}

async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer()
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.onerror = () => reject(reader.error ?? new Error('Lecture du rapport impossible.'))
      reader.readAsArrayBuffer(blob)
    })
  }
  return new Response(blob).arrayBuffer()
}

async function computeBlobSha256Hex(blob: Blob): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return null
  const rawBuffer = await readBlobAsArrayBuffer(blob)
  // Copie dans un Uint8Array du realm courant pour compatibilité stricte Web Crypto (VM/jsdom).
  const bytes = Uint8Array.from(new Uint8Array(rawBuffer))
  const digest = await subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  let link: HTMLAnchorElement | null = null

  try {
    link = globalThis.document.createElement('a')
    link.href = url
    link.download = filename
    link.rel = 'noopener'
    globalThis.document.body.appendChild(link)
    link.click()
  } finally {
    link?.remove()
    URL.revokeObjectURL(url)
  }
}

export interface UseReportDownloadReturn {
  readonly isDownloading: boolean
  readonly errorMessage: string | null
  readonly lastVerifiedSha256: string | null
  readonly download: (report: ReportOut) => Promise<void>
  readonly retry: (report: ReportOut) => Promise<void>
}

/**
 * Téléchargement vérifié d'un rapport scellé sous TanStack Query (Story 14.3, DP-03).
 * Appelle GET /api/v1/cases/{case_id}/reports/{report_id}/download, vérifie X-Report-SHA256
 * et recalcule l'empreinte SHA-256 des octets reçus via Web Crypto avant sauvegarde.
 */
export function useReportDownload(caseId: string): UseReportDownloadReturn {
  const [lastVerifiedSha256, setLastVerifiedSha256] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async (report: ReportOut) => {
      const payload = await downloadReportBytes(caseId, report)
      const headerSha = payload.sha256Header?.trim().toLowerCase() || null
      const expectedSha = report.sha256?.trim().toLowerCase() || null

      if (headerSha && expectedSha && headerSha !== expectedSha) {
        throw new Error(
          "Intégrité SHA-256 invalide : l'en-tête X-Report-SHA256 ne correspond pas au rapport scellé.",
        )
      }

      const targetSha = headerSha ?? expectedSha
      if (targetSha) {
        const computedSha = await computeBlobSha256Hex(payload.blob)
        if (computedSha && computedSha !== targetSha) {
          throw new Error(
            "Intégrité SHA-256 invalide : les octets téléchargés ne correspondent pas à l'empreinte scellée.",
          )
        }
      }

      const ext = FILE_EXTENSIONS[report.format] ?? 'txt'
      const filename = `rapport-${caseId}-v${report.version}.${ext}`
      triggerBrowserDownload(payload.blob, filename)
      return payload
    },
    onSuccess: (payload, report) => {
      setLastVerifiedSha256(payload.sha256Header ?? report.sha256 ?? null)
      setLocalError(null)
    },
    onError: (err) => {
      setLocalError(err instanceof Error ? err.message : REPORT_DOWNLOAD_ERROR_MESSAGE)
    },
  })

  const { mutateAsync, isPending, reset } = mutation

  const download = useCallback(
    async (report: ReportOut) => {
      setLocalError(null)
      try {
        await mutateAsync(report)
      } catch {
        // L'erreur est exposée via localError pour affichage et réessai.
      }
    },
    [mutateAsync],
  )

  const retry = useCallback(
    async (report: ReportOut) => {
      reset()
      setLocalError(null)
      await download(report)
    },
    [download, reset],
  )

  return {
    isDownloading: isPending,
    errorMessage: localError,
    lastVerifiedSha256,
    download,
    retry,
  }
}
