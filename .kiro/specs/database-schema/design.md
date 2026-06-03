# Design Document — database-schema

## Overview

Ce document décrit la conception technique de la migration de schéma pour DK-Studio, un marketplace Next.js + Supabase. L'objectif est d'étendre le schéma existant avec six nouvelles tables, des améliorations de politiques RLS, des triggers métier supplémentaires, des index de performance et des contraintes d'intégrité manquantes.

La migration sera livrée en un seul fichier SQL versionné (`supabase/migrations/`) qui s'applique de manière idempotente sur la base de production existante.

### Périmètre

| Catégorie | Éléments |
|---|---|
| Nouvelles tables | `architect_profiles`, `reviews`, `wishlists`, `notifications`, `subscriptions`, `audit_logs` |
| Améliorations RLS | `order_items`, `profiles`, `orders`, `commissions`, `downloads` |
| Nouveaux triggers | Notifications (4), Audit logs (3), Commission validation, Stock management (3), Auto-fulfill |
| Nouveaux index | 10 index (dont 2 partiels) |
| Nouvelles contraintes | CHECK rating, CHECK expires_at, commission sum, dispute resolution, seller role |

---

## Architecture

### Stratégie de migration

Une seule migration est créée : `20260601000000_extend_marketplace_schema.sql`. Ce choix est motivé par :

- **Atomicité** : toutes les dépendances inter-tables (ex. `reviews` → `products`, `notifications` → `profiles`) sont résolues dans la même transaction.
- **Idempotence** : chaque DDL utilise `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `DROP POLICY IF EXISTS` + `CREATE POLICY`, `DROP TRIGGER IF EXISTS` + `CREATE TRIGGER`.
- **Ordre d'exécution** : Tables → Contraintes → Index → Fonctions trigger → Triggers → Politiques RLS.

Si la migration dépasse 500 lignes et devient difficile à relire, elle peut être découpée en deux fichiers séquentiels (même timestamp de base, suffixe `_a` et `_b`), mais un seul fichier reste préférable pour la cohérence transactionnelle.

### Modèle de sécurité

Tous les triggers qui écrivent dans `audit_logs` ou `notifications` sont déclarés `SECURITY DEFINER` avec `SET search_path = public, pg_temp`. Cela leur permet de contourner les politiques RLS (qui bloquent les INSERT directs par les utilisateurs) tout en restant isolés du search_path de l'appelant.

Les politiques RLS suivent le pattern établi dans la migration initiale : sous-requêtes `EXISTS` sur `profiles` pour vérifier le rôle, plutôt que des fonctions `auth.jwt()` qui peuvent être moins performantes avec le cache Supabase.

---

## Components and Interfaces

### Nouvelles tables

#### `architect_profiles`

Extension du profil pour les utilisateurs avec `role = 'architect'`. Clé primaire = `user_id` (relation 1:1 avec `profiles`).

```sql
CREATE TABLE public.architect_profiles (
  user_id       uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  specialty     text CHECK (char_length(specialty) <= 100),
  portfolio_url text CHECK (char_length(portfolio_url) <= 2048),
  bio           text CHECK (char_length(bio) <= 1000),
  status        text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
```

**Décision de conception** : `user_id` est à la fois PK et FK, ce qui garantit la relation 1:1 sans index supplémentaire. La contrainte de longueur sur `bio` (1000 chars) est appliquée via `CHECK (char_length(...))` plutôt que `varchar(1000)` pour rester cohérent avec le style du schéma existant (qui utilise `text` partout).

#### `reviews`

Avis produits, limités aux acheteurs ayant une commande `fulfilled` contenant le produit.

```sql
CREATE TABLE public.reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating     integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    text CHECK (char_length(comment) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, buyer_id)
);
```

**Décision de conception** : La vérification "a acheté le produit" est implémentée dans la politique RLS INSERT (sous-requête sur `order_items` + `orders`) plutôt que dans un trigger, car RLS est le mécanisme approprié pour les contrôles d'accès. Un trigger BEFORE INSERT serait redondant et plus difficile à tester isolément.

#### `wishlists`

Liste de favoris par utilisateur. Table simple sans `updated_at` (pas de mise à jour possible, seulement insert/delete).

```sql
CREATE TABLE public.wishlists (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);
```

#### `notifications`

Messages système générés par triggers. Pas de `updated_at` car seul `is_read` peut être modifié (timestamp de création suffit).

```sql
CREATE TABLE public.notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       text NOT NULL,
  title      text NOT NULL,
  body       text,
  is_read    boolean NOT NULL DEFAULT false,
  metadata   jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
```

**Décision de conception** : Pas de contrainte CHECK sur `type` — les valeurs sont contrôlées par les triggers qui insèrent les notifications. Ajouter un CHECK enum ici créerait un couplage fort entre le schéma et la logique métier, rendant l'ajout de nouveaux types de notifications plus coûteux.

#### `subscriptions`

Abonnements à la bibliothèque d'assets. La contrainte `expires_at > started_at` est appliquée via CHECK.

```sql
CREATE TABLE public.subscriptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan       text NOT NULL CHECK (plan IN ('monthly', 'annual')),
  status     text NOT NULL DEFAULT 'active'
               CHECK (status IN ('active', 'cancelled', 'expired')),
  started_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  provider   text,
  reference  text UNIQUE,
  metadata   jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscriptions_expires_after_start CHECK (expires_at > started_at)
);
```

#### `audit_logs`

Journal immuable. Pas de `updated_at` (immuabilité par design). `actor_id` est nullable pour les actions système sans utilisateur authentifié.

```sql
CREATE TABLE public.audit_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id     uuid,  -- auth.uid() au moment du trigger, nullable pour actions système
  action       text NOT NULL,
  target_table text NOT NULL,
  target_id    text NOT NULL,
  old_data     jsonb,
  new_data     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);
```

**Décision de conception** : `actor_id` n'est pas une FK vers `profiles` car les triggers SECURITY DEFINER s'exécutent avec les droits du propriétaire de la fonction, et `auth.uid()` peut être NULL dans certains contextes système. Une FK contraindrait inutilement les cas d'usage futurs (actions cron, webhooks).

---

## Data Models

### Diagramme entité-relation (nouvelles tables + relations clés)

```mermaid
erDiagram
    profiles ||--o| architect_profiles : "1:1 (architect only)"
    profiles ||--o{ reviews : "buyer_id"
    profiles ||--o{ wishlists : "user_id"
    profiles ||--o{ notifications : "user_id"
    profiles ||--o{ subscriptions : "user_id"

    products ||--o{ reviews : "product_id"
    products ||--o{ wishlists : "product_id"

    orders ||--o{ order_items : "order_id"
    order_items ||--o| commissions : "order_item_id"
    order_items }o--|| products : "product_id"

    library_assets ||--o{ downloads : "asset_id"
    profiles ||--o{ downloads : "user_id"

    disputes }o--|| orders : "order_id"

    seller_profiles }o--|| profiles : "user_id"
```

### Relations entre nouvelles tables et tables existantes

| Nouvelle table | Dépend de | Via |
|---|---|---|
| `architect_profiles` | `profiles` | `user_id` PK/FK |
| `reviews` | `products`, `profiles` | `product_id`, `buyer_id` |
| `wishlists` | `profiles`, `products` | `user_id`, `product_id` |
| `notifications` | `profiles` | `user_id` |
| `subscriptions` | `profiles` | `user_id` |
| `audit_logs` | aucune FK | `actor_id` uuid libre |

### Triggers et leurs tables source/cible

| Trigger | Table source | Événement | Table cible |
|---|---|---|---|
| `trg_notify_order_paid` | `orders` | UPDATE status → 'paid' | `notifications` |
| `trg_notify_product_status` | `products` | UPDATE status → 'approved'/'rejected' | `notifications` |
| `trg_notify_dispute_opened` | `disputes` | INSERT | `notifications` (tous admins) |
| `trg_audit_seller_status` | `seller_profiles` | UPDATE status | `audit_logs` |
| `trg_audit_product_status` | `products` | UPDATE status | `audit_logs` |
| `trg_audit_dispute_status` | `disputes` | UPDATE status | `audit_logs` |
| `trg_validate_commission_release` | `commissions` | UPDATE status → 'released' | exception si ordre non fulfilled |
| `trg_decrement_stock` | `order_items` | INSERT | `products.stock` |
| `trg_restore_stock_on_cancel` | `orders` | UPDATE status → 'cancelled' | `products.stock` |
| `trg_auto_fulfill_order` | `commissions` | UPDATE status → 'released' | `orders.status` |
| `trg_validate_commission_sum` | `commissions` | INSERT OR UPDATE | exception si somme incorrecte |
| `trg_validate_dispute_resolution` | `disputes` | UPDATE status → 'resolved' | exception si resolution vide |
| `trg_validate_order_item_seller_role` | `order_items` | INSERT | exception si seller non valide |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: RLS isole les données par utilisateur

*For any* authenticated user U and any table T in {wishlists, notifications, subscriptions}, all rows returned by a SELECT on T should have `user_id = U.id`. No row belonging to another user should ever be visible.

**Validates: Requirements 3.3, 4.2, 5.2**

---

### Property 2: RLS rejette les insertions avec user_id usurpé

*For any* authenticated user U and any table T in {wishlists, subscriptions, reviews}, attempting to INSERT a row with `user_id` (or `buyer_id`) set to a value different from `U.id` should be rejected by RLS.

**Validates: Requirements 2.2, 3.4, 5.6**

---

### Property 3: Seuls les acheteurs avec commande fulfilled peuvent laisser un avis

*For any* authenticated user U and any product P, if U has no `order_items` row in a `fulfilled` order containing P, then attempting to INSERT a review for P should be rejected by RLS.

**Validates: Requirements 2.3**

---

### Property 4: Les avis de produits approuvés sont lisibles publiquement

*For any* review R linked to a product with `status = 'approved'`, a SELECT by any user (including anonymous) should return R. Conversely, for any review R linked to a product with `status ≠ 'approved'`, anonymous users should not see R.

**Validates: Requirements 2.5**

---

### Property 5: Le trigger de notification est déclenché pour toute transition d'état critique

*For any* order O transitioning to `status = 'paid'`, a notification row with `type = 'order_paid'` and `user_id = O.buyer_id` should exist in `notifications` after the update. Similarly, for any product P transitioning to `approved` or `rejected`, a notification for `P.seller_id` should exist. For any dispute D inserted, every admin user should have a notification with `type = 'dispute_opened'`.

**Validates: Requirements 4.5, 4.6, 4.7, 4.8**

---

### Property 6: Le trigger d'audit log est déclenché pour toute modification de status sensible

*For any* status change on `seller_profiles`, `products`, or `disputes`, an `audit_logs` row should be created with the correct `action`, `target_table`, `target_id`, `old_data` (containing the old status), and `new_data` (containing the new status).

**Validates: Requirements 6.6, 6.7, 6.8**

---

### Property 7: Les audit_logs sont inaccessibles aux non-admins

*For any* authenticated user U with `profiles.role ≠ 'admin'`, a SELECT on `audit_logs` should return zero rows, regardless of how many rows exist in the table.

**Validates: Requirements 6.2, 6.9**

---

### Property 8: Le stock est décrémenté et restauré correctement

*For any* product P with stock S and any order_item insertion with quantity Q ≤ S, after the insert `P.stock` should equal `S - Q`. For any order O cancelled, for each order_item I in O with quantity Q, `products.stock` should be restored by Q. If Q > S at insert time, an exception should be raised.

**Validates: Requirements 8.3, 8.4, 8.5**

---

### Property 9: La validation de la somme des commissions est universelle

*For any* commission C with `platform_fee` F and `seller_amount` A, and its associated `order_item` with `unit_price` P and `quantity` Q, the invariant `F + A = P * Q` must hold. Any INSERT or UPDATE violating this invariant should raise an exception.

**Validates: Requirements 10.3**

---

### Property 10: La libération de commission est conditionnelle à l'état de la commande

*For any* commission C, attempting to set `status = 'released'` when the parent order's status is not `'fulfilled'` should raise an exception with the message `'Commission cannot be released: parent order is not fulfilled'`.

**Validates: Requirements 8.1, 8.2**

---

### Property 11: L'auto-fulfillment est déclenché quand toutes les commissions sont libérées

*For any* order O in `status = 'paid'`, if all commissions associated with all order_items of O are set to `status = 'released'` and every order_item has an associated commission, then `O.status` should automatically become `'fulfilled'`.

**Validates: Requirements 8.6**

---

### Property 12: La contrainte rating est universelle

*For any* integer value V, inserting or updating a review with `rating = V` should succeed if and only if `1 ≤ V ≤ 5`. Any value outside this range should be rejected by the CHECK constraint.

**Validates: Requirements 2.1, 10.1**

---

### Property 13: La contrainte expires_at > started_at est universelle

*For any* subscription with `started_at = T1` and `expires_at = T2`, the INSERT or UPDATE should succeed if and only if `T2 > T1`. Any combination where `T2 ≤ T1` should be rejected.

**Validates: Requirements 5.1, 10.2**

---

### Property 14: L'accès subscription aux downloads est conditionnel

*For any* user U and library asset A with `access_type = 'subscription'`, inserting a download should succeed if and only if U has a subscription with `status = 'active'` and `expires_at > now()`. Without such a subscription, the INSERT should be rejected by RLS.

**Validates: Requirements 5.4, 5.9**

---

### Property 15: La résolution d'un litige requiert un texte de résolution

*For any* dispute D, attempting to update `status` to `'resolved'` when the `resolution` column is NULL or empty string should raise an exception. The update should only succeed when a non-empty `resolution` text is provided.

**Validates: Requirements 10.4**

---

### Property 16: Les order_items ne peuvent référencer que des produits de vrais sellers

*For any* order_item insertion referencing product P, if `P.seller_id` does not correspond to a user with `profiles.role = 'seller'`, the INSERT should raise an exception.

**Validates: Requirements 10.5**

---

### Property 17: updated_at est toujours mis à jour lors d'une modification

*For any* table T in {architect_profiles, reviews, subscriptions} and any UPDATE on a row R, the value of `R.updated_at` after the update should be greater than or equal to `R.updated_at` before the update.

**Validates: Requirements 1.7, 2.8, 5.5**

---

## Error Handling

### Exceptions levées par les triggers

Tous les triggers de validation utilisent `RAISE EXCEPTION` avec des messages explicites. Le code applicatif (Next.js) doit intercepter les erreurs PostgreSQL et les mapper vers des messages utilisateur appropriés.

| Trigger | Condition | Message d'erreur |
|---|---|---|
| `validate_commission_release` | `commissions.status → 'released'` et ordre non `fulfilled` | `'Commission cannot be released: parent order is not fulfilled'` |
| `decrement_stock` | `order_items.quantity > products.stock` | `'Insufficient stock for product <product_id>'` |
| `validate_commission_sum` | `platform_fee + seller_amount ≠ unit_price * quantity` | `'Commission amounts do not match order item total'` |
| `validate_dispute_resolution` | `disputes.status → 'resolved'` et `resolution` NULL/vide | `'Dispute resolution text is required when resolving a dispute'` |
| `validate_order_item_seller_role` | `products.seller_id` n'a pas `role = 'seller'` | `'Product seller does not have seller role'` |

### Violations de contraintes

Les violations de contraintes CHECK et UNIQUE retournent des erreurs PostgreSQL standard (code `23514` pour CHECK, `23505` pour UNIQUE). Le code applicatif doit les gérer explicitement.

### Politiques RLS

Les violations RLS retournent soit une erreur `42501` (permission denied) pour les INSERT/UPDATE/DELETE, soit un résultat vide pour les SELECT. Le code applicatif ne doit pas supposer qu'un résultat vide signifie "pas de données" — cela peut aussi signifier "accès refusé".

---

## Testing Strategy

### Approche duale

Ce feature combine des éléments d'infrastructure (DDL, index, RLS) et de logique métier (triggers, contraintes). L'approche de test est donc mixte :

- **Tests de smoke** : vérification de l'existence des tables, colonnes, index, et contraintes après migration.
- **Tests d'exemple** : vérification de comportements RLS spécifiques (admin peut tout lire, seller peut lire ses order_items, etc.).
- **Tests de propriétés** : vérification des invariants universels (isolation RLS, triggers, contraintes CHECK).

### Bibliothèque de property-based testing

Pour les tests de propriétés, utiliser **[pgTAP](https://pgtap.org/)** pour les tests directement en SQL (adapté aux tests de schéma et RLS), combiné avec **[fast-check](https://fast-check.io/)** (TypeScript) pour les tests de propriétés côté applicatif qui appellent Supabase.

Configuration : minimum 100 itérations par test de propriété.

### Tests de smoke (post-migration)

```sql
-- Vérifier l'existence des tables
SELECT has_table('public', 'architect_profiles', 'architect_profiles table exists');
SELECT has_table('public', 'reviews', 'reviews table exists');
SELECT has_table('public', 'wishlists', 'wishlists table exists');
SELECT has_table('public', 'notifications', 'notifications table exists');
SELECT has_table('public', 'subscriptions', 'subscriptions table exists');
SELECT has_table('public', 'audit_logs', 'audit_logs table exists');

-- Vérifier les index
SELECT has_index('public', 'notifications', 'idx_notifications_user_id');
SELECT has_index('public', 'reviews', 'idx_reviews_product_id');
-- etc.
```

### Tests de propriétés (fast-check, TypeScript)

Chaque propriété du design document correspond à un test de propriété. Tag format : `Feature: database-schema, Property N: <property_text>`.

```typescript
// Feature: database-schema, Property 1: RLS isole les données par utilisateur
test.prop([fc.uuid(), fc.uuid()])(
  'wishlists SELECT returns only own rows',
  async (userId, otherUserId) => {
    // Insérer des données pour les deux utilisateurs
    // Se connecter en tant que userId
    // Vérifier que SELECT ne retourne que les lignes de userId
  }
);

// Feature: database-schema, Property 8: Stock décrémenté et restauré
test.prop([fc.integer({ min: 1, max: 100 }), fc.integer({ min: 1, max: 50 })])(
  'stock decrements on order_item insert',
  async (initialStock, quantity) => {
    // Créer un produit avec initialStock
    // Insérer un order_item avec quantity <= initialStock
    // Vérifier que products.stock = initialStock - quantity
  }
);
```

### Tests d'intégration

Les politiques RLS qui impliquent des rôles spécifiques (admin, seller, architect) sont testées avec des exemples concrets utilisant des utilisateurs de test avec les rôles appropriés dans un environnement Supabase local (`supabase start`).

### Couverture des propriétés

| Propriété | Type de test | Priorité |
|---|---|---|
| P1 — Isolation RLS par utilisateur | Property (fast-check) | Haute |
| P2 — Rejet user_id usurpé | Property (fast-check) | Haute |
| P3 — Review acheteur vérifié | Property (fast-check) | Haute |
| P4 — Reviews publiques produits approuvés | Property (fast-check) | Haute |
| P5 — Triggers notifications | Property (fast-check) | Haute |
| P6 — Triggers audit logs | Property (fast-check) | Haute |
| P7 — Audit logs admin only | Property (fast-check) | Haute |
| P8 — Stock décrémenté/restauré | Property (fast-check) | Haute |
| P9 — Somme commissions | Property (fast-check) | Haute |
| P10 — Commission release validation | Property (fast-check) | Haute |
| P11 — Auto-fulfill | Property (fast-check) | Moyenne |
| P12 — Rating 1-5 | Property (fast-check) | Moyenne |
| P13 — expires_at > started_at | Property (fast-check) | Moyenne |
| P14 — Subscription downloads | Property (fast-check) | Haute |
| P15 — Dispute resolution text | Property (fast-check) | Moyenne |
| P16 — Seller role validation | Property (fast-check) | Haute |
| P17 — updated_at invariant | Property (fast-check) | Basse |
