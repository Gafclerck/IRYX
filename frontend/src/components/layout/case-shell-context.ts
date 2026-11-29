import { createContext, useContext } from 'react'
import type { CaseDetail } from '../../api/cases-types'

export interface CaseShellContextValue {
  readonly caseId: string
  readonly caseData: CaseDetail
  readonly isReadOnly: boolean
  readonly refetchCase: () => void
}

export const CaseShellContext = createContext<CaseShellContextValue | null>(null)

export function useCaseShellContext(): CaseShellContextValue | null {
  return useContext(CaseShellContext)
}
