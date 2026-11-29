import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react'
import * as ToastPrimitive from '@radix-ui/react-toast'
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { dismissToast, useToast, type ToastVariant } from './toast-store'

export const ToastProvider = ToastPrimitive.Provider

export const ToastViewport = forwardRef<
  ElementRef<typeof ToastPrimitive.Viewport>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Viewport
    ref={ref}
    className={cn(
      'fixed bottom-4 right-4 z-[60] flex max-h-screen w-full max-w-sm flex-col gap-2 p-2 outline-none',
      className,
    )}
    {...props}
  />
))
ToastViewport.displayName = ToastPrimitive.Viewport.displayName

const TOAST_VARIANT_STYLES: Record<ToastVariant, string> = {
  default: 'border-subtle bg-surface text-primary',
  success: 'border-success/60 bg-surface text-primary',
  warning: 'border-warning/60 bg-surface text-primary',
  critical: 'border-critical bg-surface text-primary',
}

function ToastVariantIcon({ variant }: { readonly variant: ToastVariant }) {
  if (variant === 'success') {
    return (
      <CheckCircle2
        className="mt-0.5 h-4 w-4 shrink-0 text-success"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    )
  }
  if (variant === 'warning') {
    return (
      <AlertTriangle
        className="mt-0.5 h-4 w-4 shrink-0 text-warning"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    )
  }
  if (variant === 'critical') {
    return (
      <AlertOctagon
        className="mt-0.5 h-4 w-4 shrink-0 text-critical"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    )
  }
  return (
    <Info
      className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
      strokeWidth={1.5}
      aria-hidden="true"
    />
  )
}

export interface ToastProps extends ComponentPropsWithoutRef<typeof ToastPrimitive.Root> {
  readonly variant?: ToastVariant
}

export const Toast = forwardRef<ElementRef<typeof ToastPrimitive.Root>, ToastProps>(
  ({ className, variant = 'default', ...props }, ref) => (
    <ToastPrimitive.Root
      ref={ref}
      className={cn(
        'group pointer-events-auto relative flex w-full items-start justify-between gap-3 rounded-md border p-4 transition-all duration-base',
        TOAST_VARIANT_STYLES[variant],
        className,
      )}
      {...props}
    />
  ),
)
Toast.displayName = ToastPrimitive.Root.displayName

export const ToastTitle = forwardRef<
  ElementRef<typeof ToastPrimitive.Title>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Title
    ref={ref}
    className={cn('text-body-strong text-primary', className)}
    {...props}
  />
))
ToastTitle.displayName = ToastPrimitive.Title.displayName

export const ToastDescription = forwardRef<
  ElementRef<typeof ToastPrimitive.Description>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Description
    ref={ref}
    className={cn('text-small text-secondary', className)}
    {...props}
  />
))
ToastDescription.displayName = ToastPrimitive.Description.displayName

export const ToastAction = forwardRef<
  ElementRef<typeof ToastPrimitive.Action>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Action
    ref={ref}
    className={cn(
      'inline-flex h-8 shrink-0 items-center justify-center rounded-sm border border-control bg-raised px-3 text-small font-semibold text-primary',
      'hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
      className,
    )}
    {...props}
  />
))
ToastAction.displayName = ToastPrimitive.Action.displayName

export const ToastClose = forwardRef<
  ElementRef<typeof ToastPrimitive.Close>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Close
    ref={ref}
    aria-label="Fermer la notification"
    className={cn(
      'rounded-sm p-1 text-secondary transition-colors duration-fast hover:bg-raised hover:text-primary',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
      className,
    )}
    toast-close=""
    {...props}
  >
    <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
  </ToastPrimitive.Close>
))
ToastClose.displayName = ToastPrimitive.Close.displayName

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider swipeDirection="right">
      {toasts.map((item) => {
        const variant = item.variant ?? 'default'
        return (
          <Toast
            key={item.id}
            variant={variant}
            duration={item.duration ?? 5000}
            onOpenChange={(open) => {
              if (!open) dismissToast(item.id)
            }}
            data-testid={`toast-${item.id}`}
          >
            <div className="flex items-start gap-2.5">
              <ToastVariantIcon variant={variant} />
              <div className="space-y-1">
                <ToastTitle>{item.title}</ToastTitle>
                {item.description && <ToastDescription>{item.description}</ToastDescription>}
              </div>
            </div>
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
