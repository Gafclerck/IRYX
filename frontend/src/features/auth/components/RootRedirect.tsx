import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { hasAuthSession } from '../../../api/auth-memory'
import {
  enableSilentRefresh,
  executeSilentRefresh,
  hasAttemptedInitialRefresh,
  isRefreshInFlight,
  setAttemptedInitialRefresh,
} from '../../../api/auth-session'
import { LoadingFallback } from '../../../components/feedback/LoadingFallback'

/**
 * Redirection intelligente depuis la racine `/` (Story 11.1 / DP-06).
 *
 * - Si un jeton actif est déjà présent en mémoire vive : redirige vers `/cases`.
 * - Sinon, si la tentative initiale DP-06 n'a pas encore eu lieu (ou est en vol
 *   sous React.StrictMode) : attend le renouvellement silencieux unique avant
 *   de décider entre `/cases` et `/login`.
 * - Aucun stockage persistant (`localStorage` / `sessionStorage`).
 */
export function RootRedirect() {
  const [status, setStatus] = useState<'checking' | 'authenticated' | 'unauthenticated'>(() => {
    if (hasAuthSession()) return 'authenticated'
    if (!hasAttemptedInitialRefresh() || isRefreshInFlight()) return 'checking'
    return 'unauthenticated'
  })

  useEffect(() => {
    enableSilentRefresh()

    if (hasAuthSession()) {
      setStatus('authenticated')
      return
    }

    if (hasAttemptedInitialRefresh() && !isRefreshInFlight()) {
      setStatus('unauthenticated')
      return
    }

    let cancelled = false
    setAttemptedInitialRefresh(true)

    executeSilentRefresh()
      .then(() => {
        if (!cancelled) setStatus('authenticated')
      })
      .catch(() => {
        if (!cancelled) setStatus('unauthenticated')
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (status === 'checking') {
    return <LoadingFallback message="Vérification de la session en cours..." />
  }

  if (status === 'authenticated') {
    return <Navigate to="/cases" replace />
  }

  return <Navigate to="/login" replace />
}
