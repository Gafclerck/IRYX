import { useCallback, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { REPORT_DOWNLOAD_ERROR_MESSAGE } from '../constants'
import { downloadReportBytes } from '../services/reportService'
import type { ReportFormat, ReportOut } from '../types'

const FILE_EXTENSIONS: Record<ReportFormat, string> = {
  markdown: 'md',
  json: 'json',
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
 * Appelle GET /api/v1/cases/{case_id}/reports/{report_id}/download et lit X-Report-SHA256.
 */
export function useReportDownload(caseId: string): UseReportDownloadReturn {
  const [lastVerifiedSha256, setLastVerifiedSha256] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async (report: ReportOut) => {
      const payload = await downloadReportBytes(caseId, report)
      const ext = FILE_EXTENSIONS[report.format] ?? 'txt'
      const filename = `rapport-${caseId}-v${report.version}.${ext}`
      triggerBrowserDownload(payload.blob, filename)
      return payload
    },
    onSuccess: (payload) => {
      setLastVerifiedSha256(payload.sha256Header)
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
