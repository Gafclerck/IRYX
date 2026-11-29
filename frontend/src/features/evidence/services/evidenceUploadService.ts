import { getAccessToken, isAccessTokenExpiringSoon } from '../../../api/auth-memory'
import {
  ensureFreshAccessToken,
  executeSilentRefresh,
  isSilentRefreshEnabled,
} from '../../../api/auth-session'
import { emitAuthSignal } from '../../../api/auth-signal'
import { extractApiErrorMessage } from '../../../api/errors'
import type { EvidenceUploadResponse } from '../types'

/**
 * Erreur survenue lors du téléversement XHR.
 */
export class UploadError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'UploadError'
    this.status = status
  }
}

/**
 * Erreur spécifique lors de l'annulation manuelle du téléversement.
 */
export class UploadAbortError extends Error {
  constructor(message = 'Téléversement interrompu par l’opérateur.') {
    super(message)
    this.name = 'UploadAbortError'
  }
}

export interface UploadXHROptions {
  readonly caseId: string
  readonly file: File
  readonly onProgress?: (percent: number, loaded: number, total: number) => void
}

export interface UploadXHRHandle {
  readonly promise: Promise<EvidenceUploadResponse>
  readonly abort: () => void
}

/**
 * Module d'encapsulation XMLHttpRequest pour le téléversement de preuves avec suivi de progression (D-38).
 *
 * RÈGLES DE CONCEPTION (D-38, Story F3.1, openapi.json) :
 * 1. Envoi par XMLHttpRequest multipart vers POST /api/v1/cases/:caseId/evidences.
 * 2. En-tête HTTP Authorization: Bearer <token> à partir du jeton actif en mémoire vive.
 * 3. En l'absence de jeton, requête sans en-tête pour déclencher le signal 401 côté serveur.
 * 4. Mesure en temps réel de la progression par xhr.upload.onprogress.
 * 5. Possibilité d'interruption immédiate via la méthode abort() de l'instance XHR.
 * 6. Code HTTP 202 Accepted attendu au succès, retournant { evidence_id, ingestion_run_id }.
 * 7. Aucune limite de taille n'est imposée côté client (« à caler C3 »). Le serveur retourne 413 au-delà de sa limite.
 */
export function uploadEvidenceFileXHR({
  caseId,
  file,
  onProgress,
}: UploadXHROptions): UploadXHRHandle {
  const xhr = new XMLHttpRequest()
  let activeXhr: XMLHttpRequest = xhr
  let aborted = false
  let rejectFn: ((reason?: unknown) => void) | null = null

  const promise = new Promise<EvidenceUploadResponse>((resolve, reject) => {
    rejectFn = reject
    const targetUrl = `/api/v1/cases/${encodeURIComponent(caseId)}/evidences`

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event: ProgressEvent) => {
        if (event.lengthComputable && event.total > 0) {
          const percent = Math.min(100, Math.round((event.loaded / event.total) * 100))
          onProgress(percent, event.loaded, event.total)
        }
      }
    }

    xhr.onload = async () => {
      if (aborted) return

      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as EvidenceUploadResponse
          if (onProgress) {
            onProgress(100, file.size, file.size)
          }
          resolve(data)
        } catch {
          resolve({ evidence_id: '', ingestion_run_id: '' })
        }
      } else {
        if (xhr.status === 401) {
          emitAuthSignal({ url: targetUrl })
          if (isSilentRefreshEnabled()) {
            try {
              const refreshedToken = await executeSilentRefresh()
              if (aborted) return
              const retryXhr = new XMLHttpRequest()
              activeXhr = retryXhr
              retryXhr.open('POST', targetUrl, true)
              retryXhr.setRequestHeader('Authorization', `Bearer ${refreshedToken}`)
              if (retryXhr.upload && onProgress) {
                retryXhr.upload.onprogress = xhr.upload.onprogress
              }
              retryXhr.onload = () => {
                if (aborted) return
                if (retryXhr.status >= 200 && retryXhr.status < 300) {
                  try {
                    const data = JSON.parse(retryXhr.responseText) as EvidenceUploadResponse
                    if (onProgress) onProgress(100, file.size, file.size)
                    resolve(data)
                  } catch {
                    resolve({ evidence_id: '', ingestion_run_id: '' })
                  }
                } else {
                  reject(
                    new UploadError(
                      retryXhr.status === 401
                        ? 'Session expirée lors du téléversement.'
                        : `Erreur lors du téléversement (HTTP ${retryXhr.status}).`,
                      retryXhr.status,
                    ),
                  )
                }
              }
              retryXhr.onerror = () => {
                if (!aborted) {
                  reject(
                    new UploadError(
                      'Connexion réseau interrompue pendant le transfert. Veuillez réessayer.',
                      0,
                    ),
                  )
                }
              }
              retryXhr.onabort = () => {
                aborted = true
                reject(new UploadAbortError())
              }
              const retryFormData = new FormData()
              retryFormData.append('file', file, file.name)
              retryXhr.send(retryFormData)
              return
            } catch {
              // Échec du refresh : laisse remonter l'erreur 401 initiale
            }
          }
        }

        let detail = ''
        try {
          const parsed = JSON.parse(xhr.responseText)
          detail = extractApiErrorMessage(parsed, '')
        } catch {
          // Utilisation du message HTTP par défaut
        }

        if (!detail) {
          if (xhr.status === 413) {
            detail = 'Fichier volumineux : dépassement du plafond configuré par le serveur.'
          } else if (xhr.status === 403) {
            detail = "Vous n'avez pas accès à ce dossier."
          } else if (xhr.status === 404) {
            detail = 'Dossier introuvable.'
          } else if (xhr.status === 400) {
            detail = 'Le fichier de preuve est vide ou non valide.'
          } else if (xhr.status >= 500) {
            detail = 'Erreur interne du serveur lors du téléversement.'
          } else {
            detail = `Échec de téléversement (HTTP ${xhr.status}).`
          }
        }

        reject(new UploadError(detail, xhr.status))
      }
    }

    xhr.onerror = () => {
      if (aborted) return
      reject(new UploadError('Erreur réseau lors du téléversement.', 0))
    }

    xhr.onabort = () => {
      aborted = true
      reject(new UploadAbortError())
    }

    const sendWithToken = (tokenToUse: string | null) => {
      if (aborted) return
      xhr.open('POST', targetUrl, true)

      // Injection du jeton d'accès Bearer en mémoire vive volatile (Story F1.3)
      if (tokenToUse) {
        xhr.setRequestHeader('Authorization', `Bearer ${tokenToUse}`)
      }

      const formData = new FormData()
      formData.append('file', file)
      xhr.send(formData)
    }

    // Rafraîchissement proactif uniquement si un JWT réel est sur le point d'expirer
    if (isAccessTokenExpiringSoon(60) && isSilentRefreshEnabled()) {
      void ensureFreshAccessToken(60).then((freshToken) => {
        sendWithToken(freshToken ?? getAccessToken())
      })
    } else {
      sendWithToken(getAccessToken())
    }
  })

  return {
    promise,
    abort: () => {
      if (!aborted) {
        aborted = true
        try {
          activeXhr.abort()
        } catch {
          // Ignoré
        }
        if (rejectFn) {
          rejectFn(new UploadAbortError())
        }
      }
    },
  }
}
