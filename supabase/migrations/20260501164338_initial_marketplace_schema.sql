create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'buyer' check (role in ('buyer', 'seller', 'architect', 'admin')),
  full_name text,
  phone text,
  country text default 'GN',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seller_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  shop_name text not null,
  shop_description text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  type text not null check (type in ('marketplace', 'library')),
  slug text not null unique,
  name_fr text not null,
  name_en text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  category_id bigint not null references public.categories(id),
  title text not null,
  description text,
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'GNF',
  stock integer not null default 0 check (stock >= 0),
  dimensions jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  file_path text not null,
  is_primary boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  currency text not null default 'GNF',
  status text not null default 'pending' check (status in ('pending', 'paid', 'fulfilled', 'cancelled', 'refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  seller_id uuid not null references public.profiles(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  amount numeric(12, 2) not null check (amount >= 0),
  reference text unique,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null unique references public.order_items(id) on delete cascade,
  platform_fee numeric(12, 2) not null check (platform_fee >= 0),
  seller_amount numeric(12, 2) not null check (seller_amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'held', 'released')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.library_assets (
  id uuid primary key default gen_random_uuid(),
  category_id bigint not null references public.categories(id),
  title text not null,
  description text,
  format text not null default 'FBX',
  price numeric(12, 2) not null default 0 check (price >= 0),
  access_type text not null default 'paid' check (access_type in ('free', 'paid', 'subscription')),
  file_path text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.asset_purchases (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.library_assets(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  unique (asset_id, user_id)
);

create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.library_assets(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  downloaded_at timestamptz not null default now()
);

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  opened_by uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_seller_id on public.products (seller_id);
create index if not exists idx_products_status on public.products (status);
create index if not exists idx_orders_buyer_id on public.orders (buyer_id);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_seller_id on public.order_items (seller_id);
create index if not exists idx_library_assets_status on public.library_assets (status);
create index if not exists idx_asset_purchases_user_id on public.asset_purchases (user_id);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

drop trigger if exists trg_seller_profiles_updated_at on public.seller_profiles;
create trigger trg_seller_profiles_updated_at
before update on public.seller_profiles
for each row
execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row
execute function public.set_updated_at();

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
before update on public.payments
for each row
execute function public.set_updated_at();

drop trigger if exists trg_commissions_updated_at on public.commissions;
create trigger trg_commissions_updated_at
before update on public.commissions
for each row
execute function public.set_updated_at();

drop trigger if exists trg_library_assets_updated_at on public.library_assets;
create trigger trg_library_assets_updated_at
before update on public.library_assets
for each row
execute function public.set_updated_at();

drop trigger if exists trg_disputes_updated_at on public.disputes;
create trigger trg_disputes_updated_at
before update on public.disputes
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.commissions enable row level security;
alter table public.library_assets enable row level security;
alter table public.asset_purchases enable row level security;
alter table public.downloads enable row level security;
alter table public.disputes enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "seller_profiles_select_own_or_admin" on public.seller_profiles;
create policy "seller_profiles_select_own_or_admin"
on public.seller_profiles
for select
to authenticated
using (
  auth.uid() = user_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "seller_profiles_insert_own" on public.seller_profiles;
create policy "seller_profiles_insert_own"
on public.seller_profiles
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "seller_profiles_update_own_or_admin" on public.seller_profiles;
create policy "seller_profiles_update_own_or_admin"
on public.seller_profiles
for update
to authenticated
using (
  auth.uid() = user_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  auth.uid() = user_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "categories_select_all" on public.categories;
create policy "categories_select_all"
on public.categories
for select
to anon, authenticated
using (true);

drop policy if exists "categories_admin_manage" on public.categories;
create policy "categories_admin_manage"
on public.categories
for all
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "products_select_published_or_owner_or_admin" on public.products;
create policy "products_select_published_or_owner_or_admin"
on public.products
for select
to anon, authenticated
using (
  status = 'approved'
  or auth.uid() = seller_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "products_insert_owner" on public.products;
create policy "products_insert_owner"
on public.products
for insert
to authenticated
with check (auth.uid() = seller_id);

drop policy if exists "products_update_owner_or_admin" on public.products;
create policy "products_update_owner_or_admin"
on public.products
for update
to authenticated
using (
  auth.uid() = seller_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  auth.uid() = seller_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "product_images_select_related" on public.product_images;
create policy "product_images_select_related"
on public.product_images
for select
to anon, authenticated
using (
  exists (
    select 1 from public.products pr
    where pr.id = product_id
      and (
        pr.status = 'approved'
        or pr.seller_id = auth.uid()
        or exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
      )
  )
);

drop policy if exists "product_images_insert_owner_or_admin" on public.product_images;
create policy "product_images_insert_owner_or_admin"
on public.product_images
for insert
to authenticated
with check (
  exists (
    select 1 from public.products pr
    where pr.id = product_id
      and (
        pr.seller_id = auth.uid()
        or exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
      )
  )
);

drop policy if exists "product_images_update_owner_or_admin" on public.product_images;
create policy "product_images_update_owner_or_admin"
on public.product_images
for update
to authenticated
using (
  exists (
    select 1 from public.products pr
    where pr.id = product_id
      and (
        pr.seller_id = auth.uid()
        or exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
      )
  )
)
with check (
  exists (
    select 1 from public.products pr
    where pr.id = product_id
      and (
        pr.seller_id = auth.uid()
        or exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
      )
  )
);

drop policy if exists "orders_select_buyer_or_admin" on public.orders;
create policy "orders_select_buyer_or_admin"
on public.orders
for select
to authenticated
using (
  auth.uid() = buyer_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "orders_insert_buyer" on public.orders;
create policy "orders_insert_buyer"
on public.orders
for insert
to authenticated
with check (auth.uid() = buyer_id);

drop policy if exists "orders_update_buyer_or_admin" on public.orders;
create policy "orders_update_buyer_or_admin"
on public.orders
for update
to authenticated
using (
  auth.uid() = buyer_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  auth.uid() = buyer_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "order_items_select_related" on public.order_items;
create policy "order_items_select_related"
on public.order_items
for select
to authenticated
using (
  seller_id = auth.uid()
  or exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "order_items_insert_for_buyer_order" on public.order_items;
create policy "order_items_insert_for_buyer_order"
on public.order_items
for insert
to authenticated
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
);

drop policy if exists "payments_select_related" on public.payments;
create policy "payments_select_related"
on public.payments
for select
to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "payments_insert_related" on public.payments;
create policy "payments_insert_related"
on public.payments
for insert
to authenticated
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "payments_update_related" on public.payments;
create policy "payments_update_related"
on public.payments
for update
to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "commissions_select_seller_or_admin" on public.commissions;
create policy "commissions_select_seller_or_admin"
on public.commissions
for select
to authenticated
using (
  exists (
    select 1 from public.order_items oi
    where oi.id = order_item_id and oi.seller_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "library_assets_select_published_or_admin" on public.library_assets;
create policy "library_assets_select_published_or_admin"
on public.library_assets
for select
to anon, authenticated
using (
  status = 'published'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "library_assets_admin_manage" on public.library_assets;
create policy "library_assets_admin_manage"
on public.library_assets
for all
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "asset_purchases_select_own_or_admin" on public.asset_purchases;
create policy "asset_purchases_select_own_or_admin"
on public.asset_purchases
for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "asset_purchases_insert_own" on public.asset_purchases;
create policy "asset_purchases_insert_own"
on public.asset_purchases
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "asset_purchases_update_own_or_admin" on public.asset_purchases;
create policy "asset_purchases_update_own_or_admin"
on public.asset_purchases
for update
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "downloads_select_own_or_admin" on public.downloads;
create policy "downloads_select_own_or_admin"
on public.downloads
for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "downloads_insert_own_or_admin" on public.downloads;
create policy "downloads_insert_own_or_admin"
on public.downloads
for insert
to authenticated
with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "disputes_select_related_or_admin" on public.disputes;
create policy "disputes_select_related_or_admin"
on public.disputes
for select
to authenticated
using (
  opened_by = auth.uid()
  or exists (
    select 1 from public.orders o
    where o.id = order_id and o.buyer_id = auth.uid()
  )
  or exists (
    select 1 from public.order_items oi
    where oi.order_id = disputes.order_id and oi.seller_id = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "disputes_insert_related_user" on public.disputes;
create policy "disputes_insert_related_user"
on public.disputes
for insert
to authenticated
with check (
  opened_by = auth.uid()
  and (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.buyer_id = auth.uid()
    )
    or exists (
      select 1 from public.order_items oi
      where oi.order_id = disputes.order_id and oi.seller_id = auth.uid()
    )
  )
);

drop policy if exists "disputes_update_admin_only" on public.disputes;
create policy "disputes_update_admin_only"
on public.disputes
for update
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);
