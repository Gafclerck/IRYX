import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, AlertOctagon, Loader2 } from 'lucide-react'
import { registerSchema, type RegisterFormValues } from '../schemas/registerSchema'
import { registerApi, AuthError } from '../../../api/auth'
import { Button, Input } from '../../../components/ui'

export function RegisterForm() {
  const [generalError, setGeneralError] = useState<string | null>(null)
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      email: '',
      organization_name: '',
      password: '',
      confirmPassword: '',
    },
    mode: 'onSubmit',
  })

  const onSubmit = async (values: RegisterFormValues) => {
    setGeneralError(null)
    try {
      await registerApi({
        full_name: values.full_name,
        email: values.email,
        organization_name: values.organization_name?.trim() || null,
        password: values.password,
      })

      navigate('/cases', { replace: true })
    } catch (error) {
      if (error instanceof AuthError) {
        setGeneralError(error.message)
      } else {
        setGeneralError('Impossible de créer le compte. Veuillez réessayer.')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {generalError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-critical bg-canvas p-3 text-body text-primary"
          data-testid="register-error-alert"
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
        <label htmlFor="register-full-name" className="block text-body font-semibold text-primary">
          Nom complet
        </label>
        <Input
          id="register-full-name"
          type="text"
          autoComplete="name"
          autoFocus
          disabled={isSubmitting}
          aria-invalid={errors.full_name ? 'true' : 'false'}
          aria-describedby={errors.full_name ? 'register-full-name-error' : undefined}
          placeholder="Amina Diallo"
          {...register('full_name')}
        />
        {errors.full_name && (
          <p
            id="register-full-name-error"
            className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
            role="alert"
          >
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{errors.full_name.message}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-email" className="block text-body font-semibold text-primary">
          Adresse électronique
        </label>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          disabled={isSubmitting}
          aria-invalid={errors.email ? 'true' : 'false'}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
          placeholder="analyste@iryx.local"
          {...register('email')}
        />
        {errors.email && (
          <p
            id="register-email-error"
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
        <label
          htmlFor="register-organization"
          className="block text-body font-semibold text-primary"
        >
          Nom de l'organisation <span className="font-normal text-secondary">(optionnel)</span>
        </label>
        <Input
          id="register-organization"
          type="text"
          autoComplete="organization"
          disabled={isSubmitting}
          aria-invalid={errors.organization_name ? 'true' : 'false'}
          aria-describedby="register-organization-help"
          placeholder="Ex. CERT Afrique (laisser vide pour un espace personnel)"
          {...register('organization_name')}
        />
        <p id="register-organization-help" className="text-small text-secondary">
          Laissez vide pour travailler en analyste indépendant ; vous restez administrateur de votre
          espace.
        </p>
        {errors.organization_name && (
          <p
            className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
            role="alert"
          >
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{errors.organization_name.message}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-password" className="block text-body font-semibold text-primary">
          Mot de passe
        </label>
        <Input
          id="register-password"
          type="password"
          autoComplete="new-password"
          disabled={isSubmitting}
          aria-invalid={errors.password ? 'true' : 'false'}
          aria-describedby={errors.password ? 'register-password-error' : 'register-password-help'}
          placeholder="••••••••••••"
          {...register('password')}
        />
        <p id="register-password-help" className="text-small text-secondary">
          12 caractères minimum avec majuscule, minuscule, chiffre et caractère spécial.
        </p>
        {errors.password && (
          <p
            id="register-password-error"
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

      <div className="space-y-1.5">
        <label
          htmlFor="register-confirm-password"
          className="block text-body font-semibold text-primary"
        >
          Confirmer le mot de passe
        </label>
        <Input
          id="register-confirm-password"
          type="password"
          autoComplete="new-password"
          disabled={isSubmitting}
          aria-invalid={errors.confirmPassword ? 'true' : 'false'}
          aria-describedby={
            errors.confirmPassword ? 'register-confirm-password-error' : undefined
          }
          placeholder="••••••••••••"
          {...register('confirmPassword')}
        />
        {errors.confirmPassword && (
          <p
            id="register-confirm-password-error"
            className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
            role="alert"
          >
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{errors.confirmPassword.message}</span>
          </p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting} variant="primary" size="lg" className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} aria-hidden="true" />
            <span>Création du compte...</span>
          </>
        ) : (
          <span>Créer mon compte</span>
        )}
      </Button>

      <div className="pt-2 text-center text-small text-secondary">
        <span>Déjà inscrit ? </span>
        <Link
          to="/login"
          className="font-semibold text-primary-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-sm"
        >
          Se connecter
        </Link>
      </div>
    </form>
  )
}
