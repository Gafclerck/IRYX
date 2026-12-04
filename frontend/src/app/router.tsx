import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AuthGuard } from '../features/auth/components/AuthGuard'
import { AppShellLayout } from '../components/layout/AppShellLayout'
import { CaseShellLayout } from '../components/layout/CaseShellLayout'

const LandingPage = lazy(() =>
  import('../pages/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const CompanyPage = lazy(() =>
  import('../pages/CompanyPage').then((m) => ({ default: m.CompanyPage })),
)
const LoginPage = lazy(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() =>
  import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)
const CasesPage = lazy(() => import('../pages/CasesPage').then((m) => ({ default: m.CasesPage })))
const CaseContextPage = lazy(() =>
  import('../pages/CaseContextPage').then((m) => ({ default: m.CaseContextPage })),
)
const EvidencePage = lazy(() =>
  import('../pages/EvidencePage').then((m) => ({ default: m.EvidencePage })),
)
const PlanPage = lazy(() => import('../pages/PlanPage').then((m) => ({ default: m.PlanPage })))
const RunPage = lazy(() => import('../pages/RunPage').then((m) => ({ default: m.RunPage })))
const ResultsPage = lazy(() =>
  import('../pages/ResultsPage').then((m) => ({ default: m.ResultsPage })),
)
const ReportPage = lazy(() =>
  import('../pages/ReportPage').then((m) => ({ default: m.ReportPage })),
)
const ReviewPage = lazy(() =>
  import('../pages/ReviewPage').then((m) => ({ default: m.ReviewPage })),
)
const AuditPage = lazy(() => import('../pages/AuditPage').then((m) => ({ default: m.AuditPage })))

function withRouteSuspense(node: ReactNode) {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-[240px] items-center justify-center p-6 text-body text-secondary"
          role="status"
          aria-live="polite"
        >
          Chargement de la vue…
        </div>
      }
    >
      {node}
    </Suspense>
  )
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: withRouteSuspense(<LandingPage />),
  },
  {
    path: '/company',
    element: withRouteSuspense(<CompanyPage />),
  },
  {
    path: '/login',
    element: withRouteSuspense(<LoginPage />),
  },
  {
    path: '/register',
    element: withRouteSuspense(<RegisterPage />),
  },
  {
    element: (
      <AuthGuard>
        <AppShellLayout />
      </AuthGuard>
    ),
    children: [
      {
        path: '/cases',
        element: withRouteSuspense(<CasesPage />),
      },
      {
        path: '/cases/:caseId',
        element: <CaseShellLayout />,
        children: [
          {
            index: true,
            element: withRouteSuspense(<CaseContextPage />),
          },
          {
            path: 'evidence',
            element: withRouteSuspense(<EvidencePage />),
          },
          {
            path: 'evidence/:evidenceId',
            element: withRouteSuspense(<EvidencePage />),
          },
          {
            path: 'plan',
            element: withRouteSuspense(<PlanPage />),
          },
          {
            path: 'run',
            element: withRouteSuspense(<RunPage />),
          },
          {
            path: 'results',
            element: withRouteSuspense(<ResultsPage />),
          },
          {
            path: 'review',
            element: withRouteSuspense(<ReviewPage />),
          },
          {
            path: 'report',
            element: withRouteSuspense(<ReportPage />),
          },
          {
            path: 'audit',
            element: withRouteSuspense(<AuditPage />),
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: withRouteSuspense(<NotFoundPage />),
  },
])
