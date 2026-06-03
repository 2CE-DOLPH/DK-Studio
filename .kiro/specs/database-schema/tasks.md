# Implementation Plan: database-schema

## Overview

Extend the DK-Studio marketplace database schema via a single idempotent SQL migration file (`supabase/migrations/20260601000000_extend_marketplace_schema.sql`). The migration is structured in dependency order: new tables → CHECK constraints → indexes → trigger functions → triggers → RLS policies. Every DDL statement uses `IF NOT EXISTS` / `DROP … IF EXISTS` guards to ensure idempotence.

## Tasks

- [ ] 1. Créer les six nouvelles tables
  - [ ] 1.1 Créer la table `architect_profiles`
    - Écrire le DDL `CREATE TABLE IF NOT EXISTS public.architect_profiles` avec toutes les colonnes, contraintes CHECK de longueur, contrainte CHECK sur `status`, et valeurs par défaut définies dans le design
    - Activer RLS sur la table (`ALTER TABLE … ENABLE ROW LEVEL SECURITY`)
    - _Requirements: 1.1_

  - [ ] 1.2 Créer la table `reviews`
    - Écrire le DDL `CREATE TABLE IF NOT EXISTS public.reviews` avec toutes les colonnes, contrainte `CHECK (rating BETWEEN 1 AND 5)`, contrainte `UNIQUE (product_id, buyer_id)`, et valeurs par défaut
    - Activer RLS sur la table
    - _Requirements: 2.1, 10.1_

  - [ ] 1.3 Créer la table `wishlists`
    - Écrire le DDL `CREATE TABLE IF NOT EXISTS public.wishlists` avec toutes les colonnes et contrainte `UNIQUE (user_id, product_id)`
    - Activer RLS sur la table
    - _Requirements: 3.1, 3.2_

  - [ ] 1.4 Créer la table `notifications`
    - Écrire le DDL `CREATE TABLE IF NOT EXISTS public.notifications` avec toutes les colonnes et valeurs par défaut
    - Activer RLS sur la table
    - _Requirements: 4.1_

  - [ ] 1.5 Créer la table `subscriptions`
    - Écrire le DDL `CREATE TABLE IF NOT EXISTS public.subscriptions` avec toutes les colonnes, contrainte `CHECK (plan IN ('monthly', 'annual'))`, contrainte `CHECK (status IN ('active', 'cancelled', 'expired'))`, contrainte nommée `subscriptions_expires_after_start CHECK (expires_at > started_at)`, et `reference TEXT UNIQUE`
    - Activer RLS sur la table
    - _Requirements: 5.1, 10.2_

  - [ ] 1.6 Créer la table `audit_logs`
    - Écrire le DDL `CREATE TABLE IF NOT EXISTS public.audit_logs` avec toutes les colonnes (`actor_id` uuid nullable sans FK)
    - Activer RLS sur la table
    - _Requirements: 6.1_

- [ ] 2. Créer les index de performance
  - [ ] 2.1 Créer les index sur `notifications`, `reviews`, `wishlists`
    - `CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id)`
    - `CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(user_id) WHERE is_read = false`
    - `CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON public.reviews(product_id)`
    - `CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON public.wishlists(user_id)`
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [ ] 2.2 Créer les index sur `subscriptions`, `audit_logs`, `products`, `downloads`
    - `CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id)`
    - `CREATE INDEX IF NOT EXISTS idx_subscriptions_expires_at ON public.subscriptions(expires_at) WHERE expires_at IS NOT NULL`
    - `CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id)`
    - `CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs(target_table, target_id)`
    - `CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id)`
    - `CREATE INDEX IF NOT EXISTS idx_downloads_user_id ON public.downloads(user_id)`
    - _Requirements: 9.5, 9.6, 9.7, 9.8, 9.9, 9.10_

- [ ] 3. Créer les fonctions trigger et les triggers `updated_at`
  - [ ] 3.1 Créer les triggers `updated_at` pour les nouvelles tables
    - Pour chaque table dans `{architect_profiles, reviews, subscriptions}`, écrire :
      ```sql
      DROP TRIGGER IF EXISTS trg_<table>_updated_at ON public.<table>;
      CREATE TRIGGER trg_<table>_updated_at
      BEFORE UPDATE ON public.<table>
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
      ```
    - La fonction `set_updated_at()` existe déjà dans la migration initiale — ne pas la recréer
    - _Requirements: 1.7, 2.8, 5.5_

  - [ ]* 3.2 Écrire le test de propriété pour l'invariant `updated_at` (Property 17)
    - **Property 17 : updated_at est toujours mis à jour lors d'une modification**
    - Utiliser fast-check pour générer des UPDATE arbitraires sur `architect_profiles`, `reviews`, `subscriptions` et vérifier que `updated_at` après ≥ `updated_at` avant
    - **Validates: Requirements 1.7, 2.8, 5.5**

- [ ] 4. Créer les fonctions trigger de notification
  - [ ] 4.1 Créer la fonction `notify_order_paid` et le trigger `trg_notify_order_paid`
    - Écrire la fonction PL/pgSQL `SECURITY DEFINER SET search_path = public, pg_temp` qui insère dans `notifications` avec `type = 'order_paid'`, `user_id = NEW.buyer_id`, `title` descriptif, `metadata = jsonb_build_object('order_id', NEW.id)` quand `NEW.status = 'paid'` et `OLD.status <> 'paid'`
    - Créer le trigger `AFTER UPDATE ON public.orders FOR EACH ROW`
    - _Requirements: 4.5_

  - [ ] 4.2 Créer la fonction `notify_product_status` et le trigger `trg_notify_product_status`
    - Écrire la fonction qui insère dans `notifications` avec `type = 'product_approved'` ou `'product_rejected'` selon `NEW.status`, `user_id = NEW.seller_id`, `metadata = jsonb_build_object('product_id', NEW.id)` quand `NEW.status IN ('approved', 'rejected')` et `OLD.status <> NEW.status`
    - Créer le trigger `AFTER UPDATE ON public.products FOR EACH ROW`
    - _Requirements: 4.6, 4.7_

  - [ ] 4.3 Créer la fonction `notify_dispute_opened` et le trigger `trg_notify_dispute_opened`
    - Écrire la fonction qui insère une notification `type = 'dispute_opened'` pour chaque utilisateur avec `profiles.role = 'admin'` (boucle `FOR admin_row IN SELECT id FROM public.profiles WHERE role = 'admin'`), `metadata = jsonb_build_object('dispute_id', NEW.id)`
    - Créer le trigger `AFTER INSERT ON public.disputes FOR EACH ROW`
    - _Requirements: 4.8_

  - [ ]* 4.4 Écrire le test de propriété pour les triggers de notification (Property 5)
    - **Property 5 : Le trigger de notification est déclenché pour toute transition d'état critique**
    - Utiliser fast-check pour générer des transitions `orders.status → 'paid'`, `products.status → 'approved'/'rejected'`, et des insertions dans `disputes`, puis vérifier l'existence des notifications correspondantes
    - **Validates: Requirements 4.5, 4.6, 4.7, 4.8**

- [ ] 5. Créer les fonctions trigger d'audit log
  - [ ] 5.1 Créer la fonction `audit_seller_status` et le trigger `trg_audit_seller_status`
    - Écrire la fonction `SECURITY DEFINER` qui insère dans `audit_logs` avec `action = 'update_seller_status'`, `target_table = 'seller_profiles'`, `target_id = NEW.user_id::text`, `old_data = jsonb_build_object('status', OLD.status)`, `new_data = jsonb_build_object('status', NEW.status)`, `actor_id = auth.uid()` quand `OLD.status <> NEW.status`
    - Créer le trigger `AFTER UPDATE ON public.seller_profiles FOR EACH ROW`
    - _Requirements: 6.6_

  - [ ] 5.2 Créer la fonction `audit_product_status` et le trigger `trg_audit_product_status`
    - Écrire la fonction `SECURITY DEFINER` qui insère dans `audit_logs` avec `action = 'update_product_status'`, `target_table = 'products'`, `target_id = NEW.id::text`, `old_data`/`new_data` contenant le `status`, quand `OLD.status <> NEW.status`
    - Créer le trigger `AFTER UPDATE ON public.products FOR EACH ROW`
    - _Requirements: 6.7_

  - [ ] 5.3 Créer la fonction `audit_dispute_status` et le trigger `trg_audit_dispute_status`
    - Écrire la fonction `SECURITY DEFINER` qui insère dans `audit_logs` avec `action = 'update_dispute_status'`, `target_table = 'disputes'`, `target_id = NEW.id::text`, `old_data`/`new_data` contenant le `status`, quand `OLD.status <> NEW.status`
    - Créer le trigger `AFTER UPDATE ON public.disputes FOR EACH ROW`
    - _Requirements: 6.8_

  - [ ]* 5.4 Écrire le test de propriété pour les triggers d'audit log (Property 6)
    - **Property 6 : Le trigger d'audit log est déclenché pour toute modification de status sensible**
    - Utiliser fast-check pour générer des changements de `status` sur `seller_profiles`, `products`, `disputes` et vérifier que chaque changement produit exactement un enregistrement `audit_logs` avec les bons champs
    - **Validates: Requirements 6.6, 6.7, 6.8**

- [ ] 6. Créer les fonctions trigger de gestion du stock
  - [ ] 6.1 Créer la fonction `decrement_stock` et le trigger `trg_decrement_stock`
    - Écrire la fonction `BEFORE INSERT ON public.order_items FOR EACH ROW` qui vérifie `products.stock >= NEW.quantity` (sinon `RAISE EXCEPTION 'Insufficient stock for product %', NEW.product_id`) puis exécute `UPDATE public.products SET stock = stock - NEW.quantity WHERE id = NEW.product_id`
    - _Requirements: 8.3, 8.4_

  - [ ] 6.2 Créer la fonction `restore_stock_on_cancel` et le trigger `trg_restore_stock_on_cancel`
    - Écrire la fonction `AFTER UPDATE ON public.orders FOR EACH ROW` qui, quand `NEW.status = 'cancelled'` et `OLD.status <> 'cancelled'`, boucle sur tous les `order_items` de la commande et incrémente `products.stock` de `quantity` pour chaque item
    - _Requirements: 8.5_

  - [ ]* 6.3 Écrire le test de propriété pour la gestion du stock (Property 8)
    - **Property 8 : Le stock est décrémenté et restauré correctement**
    - Utiliser fast-check pour générer des paires `(initialStock, quantity)` avec `quantity ≤ initialStock` et vérifier `stock_après = initialStock - quantity` ; tester aussi la restauration sur annulation et le rejet quand `quantity > stock`
    - **Validates: Requirements 8.3, 8.4, 8.5**

- [ ] 7. Créer les fonctions trigger de validation métier
  - [ ] 7.1 Créer la fonction `validate_commission_release` et le trigger `trg_validate_commission_release`
    - Écrire la fonction `BEFORE UPDATE ON public.commissions FOR EACH ROW` qui, quand `NEW.status = 'released'` et `OLD.status <> 'released'`, vérifie que le `status` de la commande parente (via `order_items.order_id → orders.status`) est `'fulfilled'` ; sinon `RAISE EXCEPTION 'Commission cannot be released: parent order is not fulfilled'`
    - _Requirements: 8.1, 8.2_

  - [ ]* 7.2 Écrire le test de propriété pour la validation de libération de commission (Property 10)
    - **Property 10 : La libération de commission est conditionnelle à l'état de la commande**
    - Utiliser fast-check pour générer des commandes dans différents états et vérifier que `status → 'released'` échoue sauf si la commande parente est `'fulfilled'`
    - **Validates: Requirements 8.1, 8.2**

  - [ ] 7.3 Créer la fonction `validate_commission_sum` et le trigger `trg_validate_commission_sum`
    - Écrire la fonction `BEFORE INSERT OR UPDATE ON public.commissions FOR EACH ROW` qui vérifie `NEW.platform_fee + NEW.seller_amount = oi.unit_price * oi.quantity` (via JOIN sur `order_items`) ; sinon `RAISE EXCEPTION 'Commission amounts do not match order item total'`
    - _Requirements: 10.3_

  - [ ]* 7.4 Écrire le test de propriété pour la somme des commissions (Property 9)
    - **Property 9 : La validation de la somme des commissions est universelle**
    - Utiliser fast-check pour générer des triplets `(platform_fee, seller_amount, unit_price * quantity)` et vérifier que l'INSERT réussit si et seulement si `platform_fee + seller_amount = unit_price * quantity`
    - **Validates: Requirements 10.3**

  - [ ] 7.5 Créer la fonction `validate_dispute_resolution` et le trigger `trg_validate_dispute_resolution`
    - Écrire la fonction `BEFORE UPDATE ON public.disputes FOR EACH ROW` qui, quand `NEW.status = 'resolved'`, vérifie que `NEW.resolution IS NOT NULL AND trim(NEW.resolution) <> ''` ; sinon `RAISE EXCEPTION 'Dispute resolution text is required when resolving a dispute'`
    - _Requirements: 10.4_

  - [ ]* 7.6 Écrire le test de propriété pour la résolution de litige (Property 15)
    - **Property 15 : La résolution d'un litige requiert un texte de résolution**
    - Utiliser fast-check pour générer des valeurs de `resolution` (null, chaîne vide, chaîne non vide) et vérifier que la transition vers `'resolved'` échoue si et seulement si `resolution` est null ou vide
    - **Validates: Requirements 10.4**

  - [ ] 7.7 Créer la fonction `validate_order_item_seller_role` et le trigger `trg_validate_order_item_seller_role`
    - Écrire la fonction `BEFORE INSERT ON public.order_items FOR EACH ROW` qui vérifie que `products.seller_id` correspond à un utilisateur avec `profiles.role = 'seller'` (via JOIN `products → profiles`) ; sinon `RAISE EXCEPTION 'Product seller does not have seller role'`
    - _Requirements: 10.5_

  - [ ]* 7.8 Écrire le test de propriété pour la validation du rôle seller (Property 16)
    - **Property 16 : Les order_items ne peuvent référencer que des produits de vrais sellers**
    - Utiliser fast-check pour générer des insertions dans `order_items` avec des `product_id` dont le `seller_id` a différents rôles et vérifier que l'INSERT échoue si et seulement si le rôle n'est pas `'seller'`
    - **Validates: Requirements 10.5**

- [ ] 8. Créer la fonction trigger d'auto-fulfillment
  - [ ] 8.1 Créer la fonction `auto_fulfill_order` et le trigger `trg_auto_fulfill_order`
    - Écrire la fonction `AFTER UPDATE ON public.commissions FOR EACH ROW` qui, quand `NEW.status = 'released'`, vérifie que la commande parente est en `status = 'paid'` et que toutes les commissions de tous les `order_items` de cette commande ont `status = 'released'` (aucun `order_item` sans commission associée) ; si toutes les conditions sont remplies, exécuter `UPDATE public.orders SET status = 'fulfilled' WHERE id = <order_id>`
    - _Requirements: 8.6_

  - [ ]* 8.2 Écrire le test de propriété pour l'auto-fulfillment (Property 11)
    - **Property 11 : L'auto-fulfillment est déclenché quand toutes les commissions sont libérées**
    - Utiliser fast-check pour générer des commandes avec N order_items et libérer les commissions une par une, vérifier que `orders.status` passe à `'fulfilled'` uniquement après la dernière libération
    - **Validates: Requirements 8.6**

- [ ] 9. Checkpoint — Vérifier les triggers
  - Vérifier que tous les triggers sont créés sans erreur en consultant `pg_trigger` et `pg_proc`
  - S'assurer que les fonctions SECURITY DEFINER ont `SET search_path = public, pg_temp`
  - Demander à l'utilisateur si des questions se posent avant de continuer avec les politiques RLS

- [ ] 10. Créer les politiques RLS pour les nouvelles tables
  - [ ] 10.1 Créer les politiques RLS pour `architect_profiles`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour :
      - SELECT own (architect) : `auth.uid() = user_id`
      - SELECT public (tout authentifié) : `true`
      - INSERT own (architect only) : `auth.uid() = user_id AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'architect')`
      - UPDATE own (architect, colonnes limitées) : `auth.uid() = user_id` — la restriction de colonnes (`specialty`, `portfolio_url`, `bio` uniquement) est documentée ; la colonne `status` est protégée par la politique admin
      - SELECT/UPDATE admin : `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')`
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6_

  - [ ] 10.2 Créer les politiques RLS pour `reviews`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour :
      - SELECT public (anon + authenticated) pour produits `status = 'approved'`
      - INSERT own buyer avec vérification commande fulfilled : `auth.uid() = buyer_id AND EXISTS (SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.product_id = product_id AND o.buyer_id = auth.uid() AND o.status = 'fulfilled')`
      - UPDATE own buyer (rating, comment) : `auth.uid() = buyer_id`
      - DELETE admin : `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')`
    - _Requirements: 2.2, 2.3, 2.5, 2.6, 2.7_

  - [ ]* 10.3 Écrire le test de propriété pour la RLS reviews (Properties 3, 4)
    - **Property 3 : Seuls les acheteurs avec commande fulfilled peuvent laisser un avis**
    - **Property 4 : Les avis de produits approuvés sont lisibles publiquement**
    - Utiliser fast-check pour générer des utilisateurs avec/sans commande fulfilled et vérifier le comportement INSERT ; générer des produits avec différents statuts et vérifier la visibilité des avis
    - **Validates: Requirements 2.3, 2.5**

  - [ ] 10.4 Créer les politiques RLS pour `wishlists`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour :
      - SELECT own : `auth.uid() = user_id`
      - INSERT own : `auth.uid() = user_id`
      - DELETE own : `auth.uid() = user_id`
      - Bloquer les anonymes (pas de politique `anon`)
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.7_

  - [ ] 10.5 Créer les politiques RLS pour `notifications`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour :
      - SELECT own : `auth.uid() = user_id`
      - UPDATE own (is_read uniquement) : `auth.uid() = user_id`
      - INSERT admin : `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')`
    - _Requirements: 4.2, 4.3, 4.4_

  - [ ] 10.6 Créer les politiques RLS pour `subscriptions`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour :
      - SELECT own : `auth.uid() = user_id`
      - INSERT own : `auth.uid() = user_id`
      - UPDATE own (status → 'cancelled' uniquement) : `auth.uid() = user_id`
      - SELECT/INSERT/UPDATE/DELETE admin : `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')`
    - _Requirements: 5.2, 5.3, 5.6, 5.7, 5.8_

  - [ ] 10.7 Créer les politiques RLS pour `audit_logs`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour :
      - SELECT admin uniquement : `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')`
      - Pas de politique UPDATE, DELETE, INSERT directe (immuabilité par absence de politique)
    - _Requirements: 6.2, 6.3, 6.4, 6.5_

  - [ ]* 10.8 Écrire le test de propriété pour l'isolation RLS (Properties 1, 2, 7)
    - **Property 1 : RLS isole les données par utilisateur** (wishlists, notifications, subscriptions)
    - **Property 2 : RLS rejette les insertions avec user_id usurpé**
    - **Property 7 : Les audit_logs sont inaccessibles aux non-admins**
    - Utiliser fast-check pour générer des paires d'utilisateurs et vérifier l'isolation SELECT et le rejet INSERT avec user_id usurpé
    - **Validates: Requirements 3.3, 4.2, 5.2, 2.2, 3.4, 5.6, 6.2, 6.9**

- [ ] 11. Améliorer les politiques RLS existantes
  - [ ] 11.1 Ajouter la politique SELECT admin sur `profiles`
    - `DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles`
    - `CREATE POLICY "profiles_select_admin" ON public.profiles FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))`
    - _Requirements: 7.2_

  - [ ] 11.2 Ajouter la politique SELECT seller sur `orders`
    - `DROP POLICY IF EXISTS "orders_select_seller" ON public.orders`
    - `CREATE POLICY "orders_select_seller" ON public.orders FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = id AND oi.seller_id = auth.uid()))`
    - _Requirements: 7.3_

  - [ ] 11.3 Ajouter les politiques admin sur `commissions`
    - `DROP POLICY IF EXISTS` + `CREATE POLICY` pour INSERT, UPDATE, DELETE admin sur `commissions`
    - _Requirements: 7.4_

  - [ ] 11.4 Ajouter les politiques admin sur `downloads`
    - `DROP POLICY IF EXISTS "downloads_update_admin"` + `CREATE POLICY` pour UPDATE admin sur `downloads`
    - Vérifier que la politique SELECT admin existe déjà dans la migration initiale (elle existe — `downloads_select_own_or_admin`)
    - _Requirements: 7.5_

  - [ ] 11.5 Ajouter la politique RLS pour les downloads par abonnement actif
    - Modifier ou compléter la politique INSERT sur `downloads` pour autoriser les assets `access_type = 'subscription'` uniquement si l'utilisateur a un abonnement `status = 'active'` et `expires_at > now()`
    - _Requirements: 5.4, 5.9_

  - [ ]* 11.6 Écrire le test de propriété pour l'accès subscription aux downloads (Property 14)
    - **Property 14 : L'accès subscription aux downloads est conditionnel**
    - Utiliser fast-check pour générer des utilisateurs avec/sans abonnement actif et vérifier que l'INSERT dans `downloads` pour un asset `subscription` réussit si et seulement si l'abonnement est actif et non expiré
    - **Validates: Requirements 5.4, 5.9**

- [ ] 12. Checkpoint final — Vérifier la migration complète
  - Relire le fichier de migration de bout en bout pour vérifier l'ordre des dépendances (tables avant triggers, triggers avant politiques qui les référencent)
  - Vérifier que chaque DDL est idempotent (`IF NOT EXISTS`, `DROP … IF EXISTS`)
  - S'assurer que toutes les fonctions trigger SECURITY DEFINER ont `SET search_path = public, pg_temp`
  - Demander à l'utilisateur si des questions se posent avant de considérer la migration prête

## Notes

- Les tâches marquées `*` sont optionnelles et peuvent être ignorées pour un MVP rapide
- Chaque tâche référence les exigences spécifiques pour la traçabilité
- Les checkpoints garantissent une validation incrémentale
- Les tests de propriétés utilisent **fast-check** (TypeScript) avec minimum 100 itérations par test
- Les tests de propriétés sont à placer dans un fichier de test dédié (ex. `__tests__/database-schema.property.test.ts`) utilisant un environnement Supabase local (`supabase start`)
- La colonne `resolution` sur `disputes` est supposée exister ou être ajoutée dans cette migration si elle n'est pas présente dans le schéma initial

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"] },
    { "id": 1, "tasks": ["2.1", "2.2", "3.1"] },
    { "id": 2, "tasks": ["4.1", "4.2", "4.3", "5.1", "5.2", "5.3", "6.1", "6.2", "7.1", "7.3", "7.5", "7.7", "8.1"] },
    { "id": 3, "tasks": ["3.2", "4.4", "5.4", "6.3", "7.2", "7.4", "7.6", "7.8", "8.2", "10.1", "10.2", "10.4", "10.5", "10.6", "10.7"] },
    { "id": 4, "tasks": ["10.3", "10.8", "11.1", "11.2", "11.3", "11.4", "11.5"] },
    { "id": 5, "tasks": ["11.6"] }
  ]
}
```
