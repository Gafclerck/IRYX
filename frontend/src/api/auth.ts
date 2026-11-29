import { apiClient } from './client'
import type {
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  TokenResponse,
  LogoutResponse,
  LogoutAllResponse,
} from './auth-types'
import type { components } from './schema'
import { setAccessToken, clearAccessToken, setSessionUser } from './auth-memory'
import { extractApiErrorMessage } from './errors'

export type CurrentUserResponse = components['schemas']['UserMeResponse']

/**
 * Erreur spécifique liée à l'authentification.
 */
export class AuthError extends Error {
  readonly status: number

  constructor(message: string, status: number = 0) {
    super(message)
    this.name = 'AuthError'
    this.status = status
  }
}

/**
 * Endpoint de création de compte utilisateur (analyste seul ou organisation).
 * Route : POST /api/v1/auth/register
 */
export async function registerApi(payload: RegisterRequest): Promise<RegisterResponse> {
  try {
    const body = {
      email: payload.email.trim(),
      password: payload.password,
      full_name: payload.full_name.trim(),
      ...(payload.organization_name?.trim()
        ? { organization_name: payload.organization_name.trim() }
        : {}),
    }

    const response = await fetch('/api/v1/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      let errData: unknown = null
      try {
        errData = await response.json()
      } catch {
        // ignore parsing error
      }

      if (response.status === 409) {
        throw new AuthError(
          extractApiErrorMessage(errData, 'Un compte existe déjà avec cette adresse électronique.'),
          409,
        )
      }
      if (response.status === 403) {
        throw new AuthError(
          extractApiErrorMessage(
            errData,
            'La création autonome de compte est désactivée. Contactez un administrateur.',
          ),
          403,
        )
      }
      if (response.status === 429) {
        throw new AuthError(
          extractApiErrorMessage(
            errData,
            'Trop de tentatives. Veuillez réessayer dans quelques instants.',
          ),
          429,
        )
      }
      if (response.status === 422 || response.status === 400) {
        throw new AuthError(
          extractApiErrorMessage(errData, 'Veuillez vérifier les informations saisies.'),
          response.status,
        )
      }
      throw new AuthError(
        extractApiErrorMessage(errData, 'Impossible de créer le compte pour le moment.'),
        response.status,
      )
    }

    const data = (await response.json()) as RegisterResponse

    setAccessToken(data.access_token)
    const primaryMembership = data.user.memberships?.[0]
    setSessionUser({
      userName: data.user.full_name || data.user.email,
      organizationName: primaryMembership?.organization_name,
      role: primaryMembership?.role,
    })

    return data
  } catch (error) {
    if (error instanceof AuthError) {
      throw error
    }
    throw new AuthError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}

/**
 * Endpoint de connexion utilisateur.
 * Route cible : POST /api/v1/auth/login
 */
export async function loginApi(credentials: LoginRequest): Promise<TokenResponse> {
  try {
    const response = await fetch('/api/v1/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    })

    if (!response.ok) {
      let errData: unknown = null
      try {
        errData = await response.json()
      } catch {
        // ignore parsing error
      }

      if (response.status === 403) {
        throw new AuthError(
          extractApiErrorMessage(
            errData,
            'Compte inactif ou accès révoqué. Contactez votre administrateur.',
          ),
          403,
        )
      }

      if (response.status === 429) {
        throw new AuthError(
          extractApiErrorMessage(
            errData,
            'Trop de tentatives de connexion. Veuillez réessayer dans quelques instants.',
          ),
          429,
        )
      }

      if (response.status === 401 || response.status >= 500) {
        throw new AuthError('Identifiants incorrects.', response.status)
      }

      throw new AuthError(extractApiErrorMessage(errData, 'Identifiants incorrects.'), response.status)
    }

    const data = (await response.json()) as TokenResponse

    // Enregistrement exclusivement en mémoire vive volatile (ADR-0011)
    setAccessToken(data.access_token)
    setSessionUser({ userName: credentials.email })

    return data
  } catch (error) {
    if (error instanceof AuthError) {
      throw error
    }
    // Erreur réseau ou serveur injoignable
    throw new AuthError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}

/**
 * Endpoint de renouvellement silencieux de la session.
 * Route cible : POST /api/v1/auth/refresh
 */
export async function refreshApi(): Promise<TokenResponse> {
  try {
    const response = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      clearAccessToken()
      throw new AuthError('Session expirée. Veuillez vous reconnecter.', response.status)
    }

    const data = (await response.json()) as TokenResponse
    setAccessToken(data.access_token)
    return data
  } catch (error) {
    clearAccessToken()
    if (error instanceof AuthError) {
      throw error
    }
    throw new AuthError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}

/**
 * Endpoint de déconnexion explicite.
 * Route cible : POST /api/v1/auth/logout
 */
export async function logoutApi(): Promise<LogoutResponse> {
  try {
    const response = await fetch('/api/v1/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    clearAccessToken()

    if (!response.ok) {
      return { message: 'Déconnexion effectuée.' }
    }

    return (await response.json()) as LogoutResponse
  } catch {
    clearAccessToken()
    return { message: 'Déconnexion effectuée.' }
  }
}

/**
 * Endpoint de révocation globale de toutes les sessions actives de l'utilisateur.
 * Route : POST /api/v1/auth/logout-all
 */
export async function logoutAllApi(): Promise<LogoutAllResponse> {
  try {
    const { data, response } = await apiClient.POST('/api/v1/auth/logout-all', {
      credentials: 'include',
    })
    clearAccessToken()
    if (!response.ok || !data) {
      return { revoked_count: 0, message: 'Toutes les sessions ont été révoquées.' }
    }
    return data
  } catch {
    clearAccessToken()
    return { revoked_count: 0, message: 'Toutes les sessions ont été révoquées.' }
  }
}

/**
 * Récupère l'identité et les adhésions de l'utilisateur authentifié courant.
 * Route réelle OpenAPI : GET /api/v1/auth/me
 */
export async function getCurrentUser(): Promise<CurrentUserResponse | null> {
  try {
    const { data, response } = await apiClient.GET('/api/v1/auth/me')
    if (!response.ok || !data) return null
    return data
  } catch {
    return null
  }
}
