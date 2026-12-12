create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text not null check (char_length(description) between 1 and 500),
  price numeric(10, 2) not null check (price >= 0),
  image_url text not null check (char_length(image_url) <= 2048),
  category text not null check (char_length(category) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.products enable row level security;
alter table public.admins enable row level security;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.admins to authenticated;

drop policy if exists "Anyone can view products" on public.products;
create policy "Anyone can view products"
  on public.products for select
  using (true);

drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
  on public.products for insert to authenticated
  with check (
    exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
  on public.products for update to authenticated
  using (
    exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
  on public.products for delete to authenticated
  using (
    exists (select 1 from public.admins where admins.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can view their own access" on public.admins;
create policy "Admins can view their own access"
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()));
