# Requirements Document

## Introduction

DK-Studio est un marketplace Next.js + Supabase permettant à des acheteurs, vendeurs, architectes et administrateurs d'interagir autour de produits physiques et d'assets 3D (bibliothèque). Le schéma de base de données existant couvre les flux principaux (produits, commandes, paiements, commissions, bibliothèque, litiges). Ce document identifie les tables manquantes, les améliorations de politiques RLS, les triggers supplémentaires et les migrations nécessaires pour rendre le marketplace complet et fonctionnel.

---

## Glossary

- **System** : Le système de base de données Supabase de DK-Studio
- **Buyer** : Utilisateur avec le rôle `buyer`, peut acheter des produits et des assets
- **Seller** : Utilisateur avec le rôle `seller`, peut publier et vendre des produits
- **Architect** : Utilisateur avec le rôle `architect`, peut accéder à la bibliothèque d'assets 3D
- **Admin** : Utilisateur avec le rôle `admin`, dispose de tous les droits de gestion
- **Profil** : Enregistrement dans la table `profiles` lié à un utilisateur `auth.users`
- **Produit** : Enregistrement dans la table `products`, article physique vendu par un Seller
- **Asset** : Enregistrement dans la table `library_assets`, fichier 3D (FBX) de la bibliothèque
- **Commande** : Enregistrement dans la table `orders`, regroupant un ou plusieurs `order_items`
- **Commission** : Enregistrement dans la table `commissions`, représentant la part plateforme et la part vendeur
- **Litige** : Enregistrement dans la table `disputes`, contestation liée à une commande
- **Notification** : Message système envoyé à un utilisateur suite à un événement métier
- **Avis** : Évaluation laissée par un Buyer sur un produit après achat
- **Wishlist** : Liste de produits sauvegardés par un utilisateur
- **Architect_Profile** : Profil étendu d'un Architect (portfolio, spécialité)
- **Abonnement** : Accès récurrent à la bibliothèque d'assets pour un Architect ou Buyer
- **Audit_Log** : Enregistrement immuable d'une action administrative sensible
- **RLS** : Row Level Security — mécanisme de contrôle d'accès ligne par ligne dans PostgreSQL
- **Migration** : Fichier SQL versionné appliqué via Supabase CLI pour faire évoluer le schéma
- **Trigger** : Fonction PostgreSQL exécutée automatiquement lors d'un événement sur une table

---

## Requirements

---

### Requirement 1: Profils architectes

**User Story:** En tant qu'architecte, je veux avoir un profil étendu avec mon portfolio et ma spécialité, afin que les acheteurs et l'admin puissent évaluer mon expertise.

#### Acceptance Criteria

1. THE System SHALL créer une table `architect_profiles` avec les colonnes : `user_id` (clé primaire, référence `profiles.id` ON DELETE CASCADE), `specialty` (text, max 100 caractères), `portfolio_url` (text, max 2048 caractères), `bio` (text, max 1000 caractères), `status` (`pending` / `approved` / `rejected`, défaut `pending`), `created_at`, `updated_at`.
2. IF un utilisateur dont le rôle dans `profiles` n'est pas `architect` tente d'insérer dans `architect_profiles`, THEN THE System SHALL rejeter l'opération via la politique RLS.
3. THE System SHALL permettre à un Architect de lire son propre enregistrement dans `architect_profiles` (condition : `auth.uid() = user_id`).
4. THE System SHALL permettre à un Architect de modifier uniquement les colonnes `specialty`, `portfolio_url` et `bio` de son propre enregistrement — la colonne `status` ne peut pas être modifiée par l'Architect.
5. THE System SHALL permettre à tout utilisateur authentifié de lire tout enregistrement dans `architect_profiles` (lecture publique pour les acheteurs).
6. THE System SHALL permettre à un Admin (rôle `admin` dans `profiles`) de lire et modifier tout enregistrement dans `architect_profiles`, y compris la colonne `status`.
7. WHEN un enregistrement `architect_profiles` est mis à jour, THE System SHALL mettre à jour automatiquement la colonne `updated_at` via le trigger `set_updated_at`.

---

### Requirement 2: Avis produits

**User Story:** En tant qu'acheteur, je veux laisser un avis sur un produit que j'ai acheté, afin d'aider les autres acheteurs à prendre une décision éclairée.

#### Acceptance Criteria

1. THE System SHALL créer une table `reviews` avec les colonnes : `id` (uuid, clé primaire, défaut `gen_random_uuid()`), `product_id` (référence `products.id` ON DELETE CASCADE), `buyer_id` (référence `profiles.id` ON DELETE CASCADE), `rating` (integer, CHECK entre 1 et 5 inclus), `comment` (text, max 2000 caractères), `created_at`, `updated_at`.
2. IF un utilisateur tente d'insérer un avis avec `buyer_id ≠ auth.uid()`, THEN THE System SHALL rejeter l'insertion via la politique RLS.
3. IF un utilisateur tente d'insérer un avis pour un `product_id` pour lequel il n'existe aucun `order_item` dans une commande avec `status = 'fulfilled'` appartenant à `auth.uid()`, THEN THE System SHALL rejeter l'insertion via la politique RLS.
4. THE System SHALL appliquer une contrainte `UNIQUE (product_id, buyer_id)` — IF un Buyer tente de soumettre un second avis pour le même produit, THEN THE System SHALL rejeter l'insertion avec une erreur de contrainte unique.
5. THE System SHALL permettre à tout utilisateur (anonyme ou authentifié) de lire les avis dont le produit associé a `status = 'approved'` dans `products`.
6. THE System SHALL permettre à un Buyer de mettre à jour uniquement les colonnes `rating` et `comment` de ses propres avis (condition : `auth.uid() = buyer_id`).
7. THE System SHALL permettre à un Admin de supprimer tout avis.
8. WHEN un enregistrement `reviews` est mis à jour, THE System SHALL mettre à jour automatiquement la colonne `updated_at` via le trigger `set_updated_at`.

---

### Requirement 3: Wishlist

**User Story:** En tant qu'utilisateur authentifié, je veux sauvegarder des produits dans une liste de favoris, afin de les retrouver facilement plus tard.

#### Acceptance Criteria

1. THE System SHALL créer une table `wishlists` avec les colonnes : `id` (uuid, clé primaire, défaut `gen_random_uuid()`), `user_id` (référence `profiles.id` ON DELETE CASCADE), `product_id` (référence `products.id` ON DELETE CASCADE), `created_at`.
2. THE System SHALL appliquer une contrainte `UNIQUE (user_id, product_id)` pour éviter les doublons dans la wishlist.
3. WHEN un utilisateur authentifié effectue une requête SELECT sur `wishlists`, THE System SHALL retourner uniquement les enregistrements où `user_id = auth.uid()`.
4. IF un utilisateur tente d'insérer une entrée wishlist avec `user_id ≠ auth.uid()`, THEN THE System SHALL rejeter l'opération via la politique RLS.
5. WHEN un utilisateur authentifié supprime une entrée de `wishlists`, THE System SHALL autoriser l'opération uniquement si `user_id = auth.uid()`.
6. IF un utilisateur tente de supprimer une entrée wishlist appartenant à un autre utilisateur, THEN THE System SHALL rejeter l'opération via la politique RLS.
7. IF un utilisateur non authentifié (anonyme) tente d'effectuer toute opération sur `wishlists`, THEN THE System SHALL rejeter l'opération via la politique RLS.

---

### Requirement 4: Notifications

**User Story:** En tant qu'utilisateur, je veux recevoir des notifications en temps réel sur les événements importants (commande payée, produit approuvé, litige ouvert), afin d'être informé sans avoir à consulter manuellement.

#### Acceptance Criteria

1. THE System SHALL créer une table `notifications` avec les colonnes : `id` (uuid, clé primaire, défaut `gen_random_uuid()`), `user_id` (référence `profiles.id` ON DELETE CASCADE), `type` (text, NOT NULL), `title` (text, NOT NULL), `body` (text), `is_read` (boolean, défaut `false`, NOT NULL), `metadata` (jsonb, défaut `{}`), `created_at` (timestamptz, défaut `now()`).
2. WHEN un utilisateur authentifié effectue une requête SELECT sur `notifications`, THE System SHALL retourner uniquement les enregistrements où `user_id = auth.uid()`.
3. WHEN un utilisateur authentifié met à jour un enregistrement `notifications` lui appartenant, THE System SHALL autoriser la mise à jour uniquement si `user_id = auth.uid()` et uniquement pour la colonne `is_read`.
4. THE System SHALL permettre à un Admin d'insérer des notifications pour n'importe quel `user_id`.
5. WHEN le champ `status` d'un enregistrement `orders` passe de toute valeur à `paid`, THE System SHALL insérer automatiquement un enregistrement dans `notifications` avec `type = 'order_paid'`, `user_id = orders.buyer_id`, et `metadata` contenant l'`order_id`.
6. WHEN le champ `status` d'un enregistrement `products` passe à `approved`, THE System SHALL insérer automatiquement un enregistrement dans `notifications` avec `type = 'product_approved'`, `user_id = products.seller_id`, et `metadata` contenant le `product_id`.
7. WHEN le champ `status` d'un enregistrement `products` passe à `rejected`, THE System SHALL insérer automatiquement un enregistrement dans `notifications` avec `type = 'product_rejected'`, `user_id = products.seller_id`, et `metadata` contenant le `product_id`.
8. WHEN un enregistrement est inséré dans `disputes`, THE System SHALL insérer automatiquement un enregistrement dans `notifications` avec `type = 'dispute_opened'` pour chaque utilisateur ayant le rôle `admin` dans `profiles`, avec `metadata` contenant le `dispute_id`.
9. IF un utilisateur tente de lire les notifications d'un autre utilisateur, THEN THE System SHALL retourner zéro enregistrement (comportement RLS SELECT).

---

### Requirement 5: Abonnements bibliothèque

**User Story:** En tant qu'architecte ou acheteur, je veux souscrire à un abonnement mensuel ou annuel pour accéder à tous les assets de la bibliothèque, afin de ne pas payer chaque asset individuellement.

#### Acceptance Criteria

1. THE System SHALL créer une table `subscriptions` avec les colonnes : `id` (uuid, clé primaire, défaut `gen_random_uuid()`), `user_id` (référence `profiles.id` ON DELETE CASCADE), `plan` (text, CHECK IN (`monthly`, `annual`)), `status` (text, CHECK IN (`active`, `cancelled`, `expired`), défaut `active`), `started_at` (timestamptz, NOT NULL), `expires_at` (timestamptz, NOT NULL), `provider` (text), `reference` (text, UNIQUE), `metadata` (jsonb, défaut `{}`), `created_at`, `updated_at`.
2. WHEN un utilisateur authentifié effectue une requête SELECT sur `subscriptions`, THE System SHALL retourner uniquement les enregistrements où `user_id = auth.uid()`.
3. THE System SHALL permettre à un Admin d'effectuer SELECT, INSERT, UPDATE et DELETE sur tout enregistrement dans `subscriptions`.
4. WHILE un utilisateur possède un enregistrement dans `subscriptions` avec `status = 'active'` et `expires_at > now()`, THE System SHALL autoriser l'insertion dans `downloads` pour tout asset avec `access_type = 'subscription'` sans exiger d'enregistrement dans `asset_purchases`.
5. WHEN un enregistrement `subscriptions` est mis à jour, THE System SHALL mettre à jour automatiquement la colonne `updated_at` via le trigger `set_updated_at`.
6. IF un utilisateur tente d'insérer un abonnement avec `user_id ≠ auth.uid()`, THEN THE System SHALL rejeter l'opération via la politique RLS.
7. IF un utilisateur tente de mettre à jour la colonne `user_id` d'un enregistrement `subscriptions`, THEN THE System SHALL rejeter l'opération via la politique RLS.
8. WHEN un utilisateur authentifié met à jour son propre abonnement, THE System SHALL autoriser uniquement la mise à jour de la colonne `status` vers `cancelled` (condition : `user_id = auth.uid()`).
9. IF un utilisateur sans abonnement actif (`status = 'active'` et `expires_at > now()`) tente de télécharger un asset avec `access_type = 'subscription'`, THEN THE System SHALL rejeter l'insertion dans `downloads` via la politique RLS.

---

### Requirement 6: Journal d'audit administratif

**User Story:** En tant qu'administrateur, je veux disposer d'un journal immuable de toutes les actions sensibles effectuées sur la plateforme, afin de pouvoir auditer les changements critiques.

#### Acceptance Criteria

1. THE System SHALL créer une table `audit_logs` avec les colonnes : `id` (uuid, clé primaire, défaut `gen_random_uuid()`), `actor_id` (uuid, valeur de `auth.uid()` au moment du trigger), `action` (text, NOT NULL), `target_table` (text, NOT NULL), `target_id` (text, NOT NULL), `old_data` (jsonb, état complet de la ligne avant modification), `new_data` (jsonb, état complet de la ligne après modification), `created_at` (timestamptz, défaut `now()`).
2. THE System SHALL permettre uniquement aux utilisateurs avec `profiles.role = 'admin'` d'effectuer des requêtes SELECT sur `audit_logs`.
3. THE System SHALL interdire toute opération UPDATE sur `audit_logs` via les politiques RLS.
4. THE System SHALL interdire toute opération DELETE sur `audit_logs` via les politiques RLS.
5. THE System SHALL interdire toute opération INSERT directe sur `audit_logs` par des utilisateurs authentifiés — les insertions sont réservées aux fonctions trigger SECURITY DEFINER.
6. WHEN la colonne `status` d'un enregistrement `seller_profiles` est modifiée, THE System SHALL insérer automatiquement un enregistrement dans `audit_logs` avec `action = 'update_seller_status'`, `target_table = 'seller_profiles'`, `target_id = seller_profiles.user_id`, `old_data` contenant l'ancien `status`, `new_data` contenant le nouveau `status`.
7. WHEN la colonne `status` d'un enregistrement `products` est modifiée, THE System SHALL insérer automatiquement un enregistrement dans `audit_logs` avec `action = 'update_product_status'`, `target_table = 'products'`, `target_id = products.id`, `old_data` contenant l'ancien `status`, `new_data` contenant le nouveau `status`.
8. WHEN la colonne `status` d'un enregistrement `disputes` est modifiée, THE System SHALL insérer automatiquement un enregistrement dans `audit_logs` avec `action = 'update_dispute_status'`, `target_table = 'disputes'`, `target_id = disputes.id`, `old_data` contenant l'ancien `status`, `new_data` contenant le nouveau `status`.
9. IF un utilisateur avec `profiles.role ≠ 'admin'` tente d'effectuer une requête SELECT sur `audit_logs`, THEN THE System SHALL retourner zéro enregistrement (comportement RLS SELECT).

---

### Requirement 7: Amélioration des politiques RLS existantes

**User Story:** En tant qu'administrateur technique, je veux que les politiques RLS existantes couvrent tous les cas d'usage manquants, afin d'éviter les failles de sécurité ou les blocages fonctionnels.

#### Acceptance Criteria

1. THE System SHALL ajouter une politique SELECT sur `order_items` permettant à un Seller de lire les enregistrements où `seller_id = auth.uid()`, indépendamment de la commande parente.
2. THE System SHALL ajouter une politique SELECT sur `profiles` permettant à un Admin (`profiles.role = 'admin'`) de lire tous les enregistrements (la politique actuelle `profiles_select_own` ne couvre que `auth.uid() = id`).
3. THE System SHALL ajouter une politique SELECT sur `orders` permettant à un Seller de lire les commandes contenant au moins un `order_item` avec `seller_id = auth.uid()`.
4. THE System SHALL ajouter des politiques INSERT, UPDATE et DELETE sur `commissions` permettant à un Admin de gérer tous les enregistrements.
5. THE System SHALL ajouter des politiques SELECT et UPDATE sur `downloads` permettant à un Admin de lire et modifier tous les enregistrements.
6. WHEN un utilisateur anonyme effectue une requête SELECT sur `products`, THE System SHALL retourner uniquement les enregistrements avec `status = 'approved'` (comportement déjà présent dans la migration initiale — à valider par test).
7. IF un Seller tente de mettre à jour la colonne `status` d'un enregistrement `products` vers `approved`, THEN THE System SHALL rejeter l'opération via la politique RLS (seul un Admin peut approuver un produit).

---

### Requirement 8: Triggers métier supplémentaires

**User Story:** En tant qu'administrateur technique, je veux que les transitions d'état critiques soient automatisées par des triggers, afin de garantir la cohérence des données sans dépendre du code applicatif.

#### Acceptance Criteria

1. WHEN le champ `status` d'un enregistrement `commissions` est mis à jour vers `released`, THE System SHALL vérifier que le `status` de la commande parente (via `order_items.order_id`) est `fulfilled`.
2. IF le `status` de la commande parente n'est pas `fulfilled` lors d'une tentative de mise à jour de `commissions.status` vers `released`, THEN THE System SHALL lever une exception avec le message `'Commission cannot be released: parent order is not fulfilled'`.
3. WHEN un enregistrement est inséré dans `order_items`, THE System SHALL décrémenter le `stock` du produit correspondant dans `products` de la valeur `order_items.quantity`.
4. IF le `stock` du produit est inférieur à la `quantity` demandée lors d'une insertion dans `order_items`, THEN THE System SHALL lever une exception avec le message `'Insufficient stock for product <product_id>'`.
5. WHEN le champ `status` d'un enregistrement `orders` est mis à jour vers `cancelled`, THE System SHALL incrémenter le `stock` de chaque produit concerné dans `products` de la valeur `order_items.quantity` pour chaque `order_item` de cette commande.
6. WHEN tous les enregistrements `commissions` liés aux `order_items` d'une commande ont `status = 'released'`, THE System SHALL mettre à jour automatiquement le `status` de la commande à `fulfilled`, à condition que la commande soit dans l'état `paid` et qu'aucun `order_item` ne soit sans enregistrement `commissions` associé.

---

### Requirement 9: Index de performance supplémentaires

**User Story:** En tant qu'administrateur technique, je veux que les requêtes fréquentes soient optimisées par des index appropriés, afin de garantir des temps de réponse acceptables à mesure que le volume de données augmente.

#### Acceptance Criteria

1. THE System SHALL créer un index `idx_notifications_user_id` sur `notifications(user_id)` — après création, une requête `SELECT * FROM notifications WHERE user_id = <uuid>` doit utiliser cet index selon le query planner.
2. THE System SHALL créer un index partiel `idx_notifications_unread` sur `notifications(user_id) WHERE is_read = false` — après création, une requête filtrant les notifications non lues d'un utilisateur doit utiliser cet index partiel.
3. THE System SHALL créer un index `idx_reviews_product_id` sur `reviews(product_id)` — après création, une requête `SELECT * FROM reviews WHERE product_id = <uuid>` doit utiliser cet index.
4. THE System SHALL créer un index `idx_wishlists_user_id` sur `wishlists(user_id)` — après création, une requête `SELECT * FROM wishlists WHERE user_id = <uuid>` doit utiliser cet index.
5. THE System SHALL créer un index `idx_subscriptions_user_id` sur `subscriptions(user_id)` — après création, une requête `SELECT * FROM subscriptions WHERE user_id = <uuid>` doit utiliser cet index.
6. THE System SHALL créer un index partiel `idx_subscriptions_expires_at` sur `subscriptions(expires_at) WHERE expires_at IS NOT NULL` — après création, une requête filtrant les abonnements expirés doit utiliser cet index partiel.
7. THE System SHALL créer un index `idx_audit_logs_actor_id` sur `audit_logs(actor_id)` — après création, une requête `SELECT * FROM audit_logs WHERE actor_id = <uuid>` doit utiliser cet index.
8. THE System SHALL créer un index `idx_audit_logs_target` sur `audit_logs(target_table, target_id)` — après création, une requête `SELECT * FROM audit_logs WHERE target_table = 'products' AND target_id = <id>` doit utiliser cet index.
9. THE System SHALL créer un index `idx_products_category_id` sur `products(category_id)` — après création, une requête `SELECT * FROM products WHERE category_id = <id>` doit utiliser cet index.
10. THE System SHALL créer un index `idx_downloads_user_id` sur `downloads(user_id)` — après création, une requête `SELECT * FROM downloads WHERE user_id = <uuid>` doit utiliser cet index.

---

### Requirement 10: Intégrité et contraintes manquantes

**User Story:** En tant qu'administrateur technique, je veux que le schéma applique des contraintes d'intégrité supplémentaires, afin d'éviter les états incohérents dans la base de données.

#### Acceptance Criteria

1. THE System SHALL appliquer une contrainte CHECK sur `reviews.rating` garantissant que la valeur est un entier compris entre 1 et 5 inclus — toute tentative d'insertion ou de mise à jour avec une valeur hors de cette plage doit être rejetée par la base de données.
2. THE System SHALL appliquer une contrainte CHECK sur `subscriptions` garantissant que `expires_at > started_at` — toute tentative d'insertion ou de mise à jour violant cette condition doit être rejetée par la base de données.
3. THE System SHALL garantir que la somme `commissions.platform_fee + commissions.seller_amount` est égale au montant total de la ligne de commande associée (`order_items.unit_price * order_items.quantity`) — cette vérification est effectuée via un trigger BEFORE INSERT OR UPDATE sur `commissions`.
4. IF le champ `status` d'un enregistrement `disputes` est mis à jour vers `resolved` et que la colonne `resolution` (text, nullable) est NULL ou vide, THEN THE System SHALL lever une exception empêchant la transition via un trigger de validation.
5. THE System SHALL garantir que tout `product_id` inséré dans `order_items` référence un produit dont le `seller_id` correspond à un utilisateur avec `profiles.role = 'seller'` — cette vérification est effectuée via un trigger BEFORE INSERT sur `order_items`.
