import { useEffect, useState } from 'react'

export type ToastVariant = 'default' | 'success' | 'warning' | 'critical'

export interface ToastItem {
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly variant?: ToastVariant
  readonly duration?: number
}

type ToastListener = (items: readonly ToastItem[]) => void

let toastItems: ToastItem[] = []
const toastListeners = new Set<ToastListener>()

function emitToasts() {
  const snapshot = [...toastItems]
  toastListeners.forEach((listener) => listener(snapshot))
}

export function toast(input: Omit<ToastItem, 'id'>): string {
  const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
  toastItems = [...toastItems, { ...input, id }]
  emitToasts()
  return id
}

export function dismissToast(id?: string): void {
  toastItems = id ? toastItems.filter((item) => item.id !== id) : []
  emitToasts()
}

export function clearToasts(): void {
  toastItems = []
  emitToasts()
}

export function useToast() {
  const [items, setItems] = useState<readonly ToastItem[]>(() => toastItems)

  useEffect(() => {
    toastListeners.add(setItems)
    return () => {
      toastListeners.delete(setItems)
    }
  }, [])

  return {
    toasts: items,
    toast,
    dismiss: dismissToast,
  }
}
