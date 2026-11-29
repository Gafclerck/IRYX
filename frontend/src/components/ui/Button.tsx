import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant
  readonly size?: ButtonSize
  readonly asChild?: boolean
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-fill text-on-primary hover:bg-primary-fill-hover active:bg-primary-fill-pressed border border-primary-fill',
  secondary: 'bg-raised text-primary hover:bg-surface border border-subtle',
  outline: 'bg-surface text-primary hover:bg-raised border border-control',
  ghost: 'text-primary hover:bg-raised border border-subtle/0',
  danger: 'bg-canvas text-primary hover:bg-raised border border-critical',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-small rounded-sm gap-1.5',
  md: 'h-9 px-4 text-body font-semibold rounded-md gap-2',
  lg: 'h-10 px-5 text-body font-semibold rounded-md gap-2',
  icon: 'h-9 w-9 rounded-md p-0',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', asChild = false, type = 'button', ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(
          'inline-flex items-center justify-center font-body font-semibold transition-colors duration-fast',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
          'disabled:pointer-events-none disabled:opacity-50',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      />
    )
  },
)

Button.displayName = 'Button'
