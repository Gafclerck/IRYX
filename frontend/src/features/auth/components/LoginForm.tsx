import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { AlertCircle, AlertOctagon, Loader2 } from 'lucide-react'
import { loginSchema, type LoginFormValues } from '../schemas/loginSchema'
import { loginApi, AuthError } from '../../../api/auth'
import { Button, Input } from '../../../components/ui'

interface LocationState {
  from?: {
    pathname?: string
  }
  message?: string
}

export function LoginForm() {
  const location = useLocation()
  const locationState = location.state as LocationState | null
  const [generalError, setGeneralError] = useState<string | null>(locationState?.message || null)
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
    mode: 'onSubmit',
  })

  const onSubmit = async (values: LoginFormValues) => {
    setGeneralError(null)
    try {
      await loginApi({
        email: values.email,
        password: values.password,
      })

      const destination = locationState?.from?.pathname || '/cases'
      navigate(destination, { replace: true })
    } catch (error) {
      if (error instanceof AuthError) {
        setGeneralError(error.message)
      } else {
        setGeneralError('Identifiants incorrects.')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {generalError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-critical bg-canvas p-3 text-body text-primary"
          data-testid="login-error-alert"
        >
          <AlertOctagon
            className="mt-0.5 h-5 w-5 shrink-0 text-critical"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div>
            <span className="font-bold uppercase tracking-wide">ÉCHEC : </span>
            <span>{generalError}</span>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="login-email" className="block text-body font-semibold text-primary">
          Adresse électronique
        </label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          autoFocus
          disabled={isSubmitting}
          aria-invalid={errors.email ? 'true' : 'false'}
          aria-describedby={errors.email ? 'login-email-error' : undefined}
          placeholder="analyste@iryx.local"
          {...register('email')}
        />
        {errors.email && (
          <p
            id="login-email-error"
            className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
            role="alert"
          >
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{errors.email.message}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-password" className="block text-body font-semibold text-primary">
          Mot de passe
        </label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          disabled={isSubmitting}
          aria-invalid={errors.password ? 'true' : 'false'}
          aria-describedby={errors.password ? 'login-password-error' : undefined}
          placeholder="••••••••"
          {...register('password')}
        />
        {errors.password && (
          <p
            id="login-password-error"
            className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
            role="alert"
          >
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{errors.password.message}</span>
          </p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting} variant="primary" size="lg" className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} aria-hidden="true" />
            <span>Connexion en cours...</span>
          </>
        ) : (
          <span>Se connecter</span>
        )}
      </Button>

      <div className="pt-2 text-center text-small text-secondary">
        <span>Pas encore de compte ? </span>
        <Link
          to="/register"
          className="font-semibold text-primary-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-sm"
        >
          Créer un compte
        </Link>
      </div>
    </form>
  )
}
