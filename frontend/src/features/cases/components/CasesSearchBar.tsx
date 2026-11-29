import { Search } from 'lucide-react'
import { Input } from '../../../components/ui'

export interface CasesSearchBarProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly disabled?: boolean
}

export function CasesSearchBar({ value, onChange, disabled = false }: CasesSearchBarProps) {
  return (
    <div className="relative w-full max-w-md">
      <label htmlFor="cases-search-input" className="sr-only">
        Rechercher un dossier par titre
      </label>
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-secondary">
        <Search className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <Input
        id="cases-search-input"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Rechercher par titre..."
        className="pl-9"
        data-testid="cases-search-input"
      />
    </div>
  )
}
