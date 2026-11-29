import { z } from 'zod'

/**
 * Schéma Zod de validation du formulaire de création de compte (ADR-0006).
 * - Nom complet obligatoire
 * - Adresse électronique valide
 * - Nom d'organisation optionnel (analyste seul ou organisation)
 * - Mot de passe robuste >= 12 caractères (majuscule, minuscule, chiffre, spécial)
 */
export const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(1, 'Le nom complet est requis.')
      .max(255, 'Le nom complet ne peut pas dépasser 255 caractères.'),
    email: z
      .string()
      .trim()
      .min(1, "L'adresse électronique est requise.")
      .max(255, "L'adresse électronique ne peut pas dépasser 255 caractères.")
      .email("Format d'adresse électronique invalide."),
    organization_name: z
      .string()
      .trim()
      .max(255, "Le nom de l'organisation ne peut pas dépasser 255 caractères.")
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(12, 'Le mot de passe doit contenir au moins 12 caractères.')
      .max(128, 'Le mot de passe ne peut pas dépasser 128 caractères.')
      .refine((val) => /[A-Z]/.test(val), {
        message: 'Le mot de passe doit contenir au moins une lettre majuscule.',
      })
      .refine((val) => /[a-z]/.test(val), {
        message: 'Le mot de passe doit contenir au moins une lettre minuscule.',
      })
      .refine((val) => /[0-9]/.test(val), {
        message: 'Le mot de passe doit contenir au moins un chiffre.',
      })
      .refine((val) => /[^A-Za-z0-9]/.test(val), {
        message: 'Le mot de passe doit contenir au moins un caractère spécial.',
      }),
    confirmPassword: z.string().min(1, 'Veuillez confirmer le mot de passe.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  })

export type RegisterFormValues = z.infer<typeof registerSchema>
