# ADR-0006 : Politique d'expiration et cycle de vie des jetons JWT

- **Date** : 2026-11-23
- **Mise à jour** : 2026-11-29 (réalignement avec ADR-0011 révisée : Access Token 15 min, Refresh Token opaque stateful avec rotation, auto-inscription optionnelle)
- **Statut** : acceptée

---

## Contexte

La décision D-12 acte l'utilisation de `PyJWT` pour l'authentification et l'autorisation des requêtes API, et la décision D-13 retient le hachage sécurisé argon2 via `pwdlib`.

Initialement, la Story 1.4 utilisait un jeton d'accès unique de 60 minutes sans rafraîchissement. L'intégration du front-end React (Épics 10-15) et les exigences de sécurité d'une plateforme DFIR nécessitent une durée d'access token plus courte, un mécanisme de renouvellement révocable, et une API de création de compte.

---

## Décision

Nous retenons le modèle hybride **Access JWT court + Refresh Token opaque stateful** (voir aussi ADR-0011) :
1. **Jeton d'accès (*Access Token*)** : JWT signé `HS256` d'une durée de validité de **15 minutes (900 secondes)** par défaut, configurable via `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`.
2. Structure des *claims* JWT : `sub` (User ID), `email`, `type` (`"access"`), `jti` (UUID), `iat` (Issued At) et `exp` (Expiration Time).
3. Validation côté API : `get_current_user` combine la vérification cryptographique `HS256` (`type == "access"` si présent), le contrôle de l'existence de l'utilisateur et de son état actif (`is_active == True`) en base.
4. **Politique de sécurité des mots de passe** : longueur minimale de 12 caractères (max 128) avec au moins 1 lettre majuscule, 1 lettre minuscule, 1 chiffre et 1 caractère spécial, contrôlée par validateur Pydantic v2 lors de la création de compte (`UserCreate` / `RegisterRequest`).
5. **Renouvellement et révocation** : assurés par la table `refresh_tokens` (hash SHA-256 du jeton opaque, `family_id`, rotation à chaque usage, détection de réutilisation) conformément à l'ADR-0011 révisée.
6. **Création de compte (`POST /api/v1/auth/register`)** : activable par `ALLOW_SELF_REGISTRATION`. Crée atomiquement l'utilisateur, une organisation (nom fourni ou espace personnel par défaut) et son adhésion au rôle `admin`.

---

## Conséquences

### Positives
- **Simplicité et robustesse** : Aucune table de session ; une seule requête légère valide l'utilisateur actif à chaque requête authentifiée.
- **Faible latence** : Validation cryptographique rapide par middleware FastAPI, sans jointure sur une table de sessions.
- **Conformité de sécurité** : Mots de passe durcis et durée de vie de jeton bornée à 60 minutes.

### Négatives / Risques
- Impossibilité d'invalider un jeton compromis avant son terme de 60 min sans rotation de la clé secrète JWT globale.

---

Relecture croisée : Team Lead (Abdoul-Gafar AMADOU) & AI/Tech Lead (Abdoul-Gafar AMADOU) & Product Lead (Abdoul-Gafar AMADOU) - 2026-11-23
