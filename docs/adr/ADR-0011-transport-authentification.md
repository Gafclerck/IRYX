# ADR-0011 : Transport de l'authentification et gestion des sessions (Access JWT + Refresh Stateful avec rotation)

- **Date** : 2026-11-25
- **Mise à jour** : 2026-11-29 (passage du refresh token stateless D6 au refresh token opaque stateful avec rotation, détection de rejeu et révocation serveur)
- **Statut** : acceptée
- **Numérotation** : Numérotée ADR-0011 (premier numéro libre à la suite des ADR-0001 à ADR-0010 du back-end).

---

## 1. Contexte

La décision d'architecture initiale D-43 préconisait un transport de jeton d'accès encapsulé dans un cookie `httpOnly` avec en-tête anti-CSRF. L'intégration du front-end React requiert l'usage du standard `Authorization: Bearer` pour les requêtes d'API de données tout en maintenant la session de l'analyste lors du rafraîchissement d'un onglet (DP-06).

La première version de l'ADR-0011 envisageait un refresh token *stateless* (D6) sans table de sessions ni révocation. Pour une plateforme d'investigation DFIR, l'impossibilité de révoquer un refresh token compromis pendant 7 jours ou d'invalider les sessions lors de la déconnexion/désactivation constitue un risque inacceptable. PostgreSQL 16 et Redis 7 étant déjà déployés dans la pile, le modèle est durci côté serveur tout en conservant **strictement** le contrat de transport attendu par le front-end.

---

## 2. Décisions validées

1. **Jeton d'accès (Access Token)** :
   - Durée de validité arrêtée à **15 minutes (900 s)** (`JWT_ACCESS_TOKEN_EXPIRE_MINUTES=15`).
   - Transmis à chaque requête d'API de données via l'en-tête HTTP standard `Authorization: Bearer <token>`.
   - Détenu exclusivement en mémoire vive volatile de l'application cliente (`src/api/auth-memory.ts`).
   - Formellement interdit de tout stockage persistant dans le navigateur (`localStorage` et `sessionStorage` prohibés).

2. **Jeton de renouvellement (Refresh Token) — Opaque Stateful avec rotation** :
   - **Mode de transport** : Jeton opaque cryptographique (`secrets.token_urlsafe(48)`), délivré lors du login, du register et du refresh sous forme de cookie HTTP : `HttpOnly`, `SameSite=Strict` (configurable), `Path=/api/v1/auth`, `Max-Age=604800`, `Secure` (activé hors environnement de développement HTTP local via `COOKIE_SECURE`).
   - **Persistance sécurisée** : Seul le **condensat SHA-256** du jeton est stocké en base PostgreSQL dans la table `refresh_tokens` (`family_id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `replaced_by_id`, `created_ip`, `user_agent`).
   - **Rotation unitaire** : Chaque appel à `POST /api/v1/auth/refresh` invalide le jeton présenté (`revoked_at`) et émet un nouveau cookie refresh dans la même `family_id`.
   - **Détection de réutilisation (Reuse Detection)** : Si un jeton déjà révoqué est représenté au-delà d'une fenêtre de grâce de 5 secondes, toute la famille `family_id` est immédiatement révoquée et un événement `AuditEvent("AUTH_REFRESH_REUSE_DETECTED")` est enregistré.
   - **Déconnexion et révocation** : `POST /api/v1/auth/logout` révoque le jeton en base et efface le cookie (`Max-Age=0`). `POST /api/v1/auth/logout-all` révoque toutes les sessions actives de l'utilisateur.

3. **Création de compte et contexte multi-tenant (`POST /api/v1/auth/register`)** :
   - Activée par `ALLOW_SELF_REGISTRATION` (`true` par défaut en dev).
   - Crée atomiquement l'utilisateur (`User`), une organisation dédiée (`Organization`, nom saisi ou espace personnel par défaut si omis) et son adhésion initiale avec le rôle `admin` (`Membership`), puis ouvre la session.

---

## 3. Mesures de sécurité complémentaires

1. **Atténuation du risque XSS** :
   - L'access token reste uniquement en mémoire vive (validité 15 min).
   - Le refresh token est inaccessible à JavaScript (`HttpOnly`).
2. **Atténuation du risque CSRF sur `/api/v1/auth/refresh` et `/api/v1/auth/logout`** :
   - Cookie restreint à `Path=/api/v1/auth` avec `SameSite=Strict`.
   - Le serveur back-end contrôle obligatoirement les en-têtes `Origin` / `Sec-Fetch-Site` par rapport aux origines autorisées (`CORS_ORIGINS`), en rejetant par HTTP `403` toute origine étrangère.
3. **Protection contre la force brute et le DoS Argon2id** :
   - Limitation de débit (Rate Limiting) appuyée sur Redis 7 (avec repli mémoire en test unitaire) sur `/login`, `/register` et `/refresh`.
4. **Traçabilité et révocation en cascade** :
   - Journalisation dans `AuditEvent` (`AUTH_REGISTER`, `AUTH_LOGIN`, `AUTH_LOGIN_FAILED`, `AUTH_REFRESH`, `AUTH_REFRESH_REUSE_DETECTED`, `AUTH_LOGOUT`, `AUTH_LOGOUT_ALL`).
   - La désactivation d'un utilisateur (`is_active=False`) révoque ses sessions actives.
