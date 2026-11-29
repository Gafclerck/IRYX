/**
 * Types du module d'authentification IRYX.
 * Alignés sur le backend FastAPI (/api/v1/auth/*) et docs/contrat/openapi.json.
 */

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  full_name: string
  organization_name?: string | null
}

export interface TokenResponse {
  access_token: string
  token_type: 'bearer'
  expires_in: number
}

export interface UserMembershipOut {
  organization_id: string
  organization_name: string
  role: 'admin' | 'analyst' | 'investigator' | 'viewer'
}

export interface UserMeResponse {
  id: string
  email: string
  full_name?: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  memberships?: UserMembershipOut[]
}

export interface RegisterResponse extends TokenResponse {
  user: UserMeResponse
}

export interface LogoutResponse {
  message: string
}

export interface LogoutAllResponse {
  revoked_count: number
  message: string
}

export interface ErrorResponse {
  detail?: string
  error?: {
    code: string
    message: string
  }
}
