import { useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  FolderKanban,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCw,
  User,
} from 'lucide-react'
import { performLogout } from '../../api/auth-session'
import { ThemeToggle, useThemeLogo } from '../../features/theme'
import { useSessionUser } from '../../features/auth/hooks/useSessionUser'
import { cn } from '../../lib/cn'
import { Badge, Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui'
import { OrganizationProvider } from './OrganizationContext'
import { useActiveOrganization } from './organization-context'

export interface AppShellLayoutProps {
  readonly children?: ReactNode
  readonly initialCollapsed?: boolean
}

function AppShellInner({ children, initialCollapsed = false }: AppShellLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(initialCollapsed)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const sessionUser = useSessionUser()
  const {
    organizations,
    activeOrganization,
    activeOrgId,
    setActiveOrgId,
    isLoading: isOrgLoading,
    isError: isOrgError,
    isForbidden: isOrgForbidden,
    refetch: refetchOrganizations,
  } = useActiveOrganization()

  const userName = sessionUser?.userName?.trim() || 'Utilisateur'
  const role = sessionUser?.role?.trim()
  const orgDisplayName =
    activeOrganization?.name || sessionUser?.organizationName?.trim() || 'Organisation'

  const handleLogout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await performLogout()
    } finally {
      queryClient.clear()
      navigate('/login', { replace: true })
    }
  }

  const isCasesActive = location.pathname.startsWith('/cases')
  const expandedLogo = useThemeLogo('sidebarExpanded')
  const collapsedLogo = useThemeLogo('sidebarCollapsed')

  return (
    <div
      className="flex h-screen w-full overflow-hidden bg-canvas text-primary"
      data-testid="app-shell-layout"
    >
      {/* Barre latérale globale persistante (248 px étendue <-> 64 px repliée) */}
      <aside
        aria-label="Navigation principale"
        data-testid="global-sidebar"
        data-collapsed={isCollapsed ? 'true' : 'false'}
        className={cn(
          'flex h-full shrink-0 flex-col justify-between overflow-y-auto border-r border-subtle bg-surface transition-all duration-base',
          isCollapsed ? 'w-[64px]' : 'w-[248px]',
        )}
      >
        <div className="flex flex-col gap-4 p-3">
          {/* En-tête Logo IRYX + Bouton repli */}
          <div
            className={cn(
              'flex items-center border-b border-subtle pb-3',
              isCollapsed ? 'flex-col gap-2' : 'justify-between gap-2',
            )}
          >
            <Link
              to="/cases"
              aria-label="Accueil IRYX — Enquêtes"
              className="flex items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              {isCollapsed ? (
                <img
                  src={collapsedLogo.src}
                  alt={collapsedLogo.alt}
                  className="h-7 w-7 object-contain"
                  data-testid="sidebar-logo-collapsed"
                />
              ) : (
                <img
                  src={expandedLogo.src}
                  alt={expandedLogo.alt}
                  className="h-7 w-auto object-contain"
                  data-testid="sidebar-logo-expanded"
                />
              )}
            </Link>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsCollapsed((prev) => !prev)}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? 'Déplier la barre latérale' : 'Replier la barre latérale'}
              data-testid="sidebar-collapse-toggle"
            >
              {isCollapsed ? (
                <PanelLeftOpen
                  className="h-4 w-4 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              ) : (
                <PanelLeftClose
                  className="h-4 w-4 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              )}
            </Button>
          </div>

          {/* Sélecteur / Contexte d'organisation active */}
          {!isCollapsed && (
            <div className="space-y-1.5" data-testid="sidebar-organization-section">
              <div className="flex items-center gap-1.5 text-small font-semibold uppercase tracking-wider text-secondary">
                <Building2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>Organisation</span>
              </div>

              {isOrgLoading ? (
                <div
                  className="h-9 w-full animate-pulse rounded-md border border-subtle bg-raised"
                  data-testid="org-loading-skeleton"
                  aria-label="Chargement de l'organisation"
                />
              ) : isOrgForbidden ? (
                <p
                  className="rounded-sm border border-critical/60 bg-canvas px-2.5 py-1.5 text-small text-primary"
                  role="alert"
                  data-testid="org-forbidden-state"
                >
                  Organisation inaccessible
                </p>
              ) : isOrgError ? (
                <div
                  className="space-y-1.5 rounded-sm border border-critical/60 bg-canvas p-2 text-small text-primary"
                  role="alert"
                  data-testid="org-error-state"
                >
                  <p>Organisations indisponibles</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={refetchOrganizations}
                    className="w-full"
                    data-testid="org-retry-btn"
                  >
                    <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Réessayer</span>
                  </Button>
                </div>
              ) : organizations.length === 0 ? (
                <p
                  className="rounded-sm border border-subtle bg-canvas px-2.5 py-2 text-small text-secondary"
                  data-testid="org-empty-state"
                >
                  {sessionUser?.organizationName?.trim() || 'Aucune organisation rattachée'}
                </p>
              ) : organizations.length === 1 ? (
                <div
                  className="rounded-md border border-subtle bg-canvas px-3 py-2 text-body font-semibold text-primary"
                  data-testid="active-org-name"
                >
                  {organizations[0]?.name}
                </div>
              ) : (
                <Select value={activeOrgId ?? undefined} onValueChange={setActiveOrgId}>
                  <SelectTrigger
                    aria-label="Sélectionner l'organisation active"
                    data-testid="org-select-trigger"
                  >
                    <SelectValue placeholder="Sélectionner une organisation" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {/* Navigation principale */}
          <nav aria-label="Menu global">
            <ul className="space-y-1">
              <li>
                <Link
                  to="/cases"
                  aria-current={isCasesActive ? 'page' : undefined}
                  title={isCollapsed ? 'Enquêtes' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-body font-semibold transition-colors duration-fast',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
                    isCollapsed && 'justify-center px-2',
                    isCasesActive
                      ? 'border-l-2 border-primary-text bg-canvas text-primary-text'
                      : 'text-primary hover:bg-raised hover:text-primary',
                  )}
                  data-testid="global-nav-cases"
                >
                  <FolderKanban className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  {!isCollapsed && <span>Enquêtes</span>}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Pied de barre : Identité et Déconnexion */}
        <div className="border-t border-subtle p-3 space-y-2.5">
          {!isCollapsed && (
            <div className="flex items-center justify-between gap-2 rounded-md bg-canvas px-2.5 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <User
                  className="h-4 w-4 shrink-0 text-secondary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className="truncate text-small font-semibold text-primary"
                    data-testid="sidebar-user-name"
                  >
                    {userName}
                  </p>
                  {role && (
                    <p
                      className="truncate font-mono text-small text-secondary"
                      data-testid="sidebar-user-role"
                    >
                      {role}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <Button
            variant="outline"
            size={isCollapsed ? 'icon' : 'sm'}
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={cn('w-full', isCollapsed && 'mx-auto flex')}
            aria-label="Se déconnecter"
            title={isCollapsed ? 'Se déconnecter' : undefined}
            data-testid="logout-button"
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {!isCollapsed && <span>{isLoggingOut ? 'Déconnexion...' : 'Se déconnecter'}</span>}
          </Button>
        </div>
      </aside>

      {/* Zone droite : Header contextuel 56 px + contenu principal */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <header
          role="banner"
          data-testid="context-header"
          className="flex h-14 min-h-[56px] max-h-[56px] w-full shrink-0 items-center justify-between gap-4 border-b border-subtle bg-surface px-4 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="truncate text-body font-semibold text-primary"
              data-testid="header-org"
            >
              {orgDisplayName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3" data-testid="header-user">
            <ThemeToggle />
            <span className="text-body font-medium text-primary">{userName}</span>
            {role && (
              <Badge variant="outline" className="font-mono" data-testid="header-role">
                {role}
              </Badge>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto bg-canvas" role="main">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}

export function AppShellLayout(props: AppShellLayoutProps) {
  return (
    <OrganizationProvider>
      <AppShellInner {...props} />
    </OrganizationProvider>
  )
}
