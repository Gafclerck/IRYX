import { createBrowserRouter } from 'react-router-dom'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { CasesPage } from '../pages/CasesPage'
import { CaseContextPage } from '../pages/CaseContextPage'
import { EvidencePage } from '../pages/EvidencePage'
import { PlanPage } from '../pages/PlanPage'
import { RunPage } from '../pages/RunPage'
import { ResultsPage } from '../pages/ResultsPage'
import { ReportPage } from '../pages/ReportPage'
import { ReviewPage } from '../pages/ReviewPage'
import { AuditPage } from '../pages/AuditPage'
import { AuthGuard } from '../features/auth/components/AuthGuard'
import { RootRedirect } from '../features/auth/components/RootRedirect'
import { AppShellLayout } from '../components/layout/AppShellLayout'
import { CaseShellLayout } from '../components/layout/CaseShellLayout'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRedirect />,
  },
  {
    path: '/login',
    element: <LoginPage />,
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
        element: <CasesPage />,
      },
      {
        path: '/cases/:caseId',
        element: <CaseShellLayout />,
        children: [
          {
            index: true,
            element: <CaseContextPage />,
          },
          {
            path: 'evidence',
            element: <EvidencePage />,
          },
          {
            path: 'evidence/:evidenceId',
            element: <EvidencePage />,
          },
          {
            path: 'plan',
            element: <PlanPage />,
          },
          {
            path: 'run',
            element: <RunPage />,
          },
          {
            path: 'results',
            element: <ResultsPage />,
          },
          {
            path: 'review',
            element: <ReviewPage />,
          },
          {
            path: 'report',
            element: <ReportPage />,
          },
          {
            path: 'audit',
            element: <AuditPage />,
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
