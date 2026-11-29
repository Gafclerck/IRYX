import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Fusionne des classes Tailwind CSS de façon déterministe sans conflit. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
