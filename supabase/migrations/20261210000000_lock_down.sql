-- Locks the shop down: anyone reads the catalogue, shoppers touch only their own cart and orders,
-- and only admins write products, categories, settings (the PIX key) and roles.
-- Orders are created by create_order(), which prices the cart on the server.
begin;

-- Anyone could call this to confirm an e-mail or set a password from the browser.
drop function if exists public.bypass_email_verification(text, text);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role), false)
$$;

alter table public.categories  enable row level security;
alter table public.products    enable row level security;
alter table public.profiles    enable row level security;
alter table public.settings    enable row level security;
alter table public.cart_items  enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
alter table public.user_roles  enable row level security;

-- Start from a clean slate so no old permissive policy survives.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and tablename in ('categories','products','profiles','settings','cart_items','orders','order_items','user_roles')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Catalogue: public read, admin write.
create policy categories_read  on public.categories for select using (true);
create policy categories_admin on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy products_read    on public.products   for select using (true);
create policy products_admin   on public.products   for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Settings hold the PIX key: public read (checkout needs it), admin write only.
create policy settings_read  on public.settings for select using (true);
create policy settings_admin on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Profiles: each user their own row.
create policy profiles_own   on public.profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy profiles_admin on public.profiles for select to authenticated using (public.is_admin());

-- Cart: each user their own rows, sane quantities only.
alter table public.cart_items drop constraint if exists cart_items_quantity_positive;
alter table public.cart_items add constraint cart_items_quantity_positive check (quantity between 1 and 20) not valid;
create policy cart_own on public.cart_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders: shoppers only read theirs; nobody but admins writes them directly.
create policy orders_read  on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy orders_admin on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy order_items_read on public.order_items for select to authenticated
  using (public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- Roles: read your own; only admins change them (no self-promotion at sign-up).
create policy roles_read  on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy roles_admin on public.user_roles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Prices the caller's cart from the products table and records the order and its items.
create or replace function public.create_order(p_shipping_address jsonb default null)
returns public.orders language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_total numeric;
  v_order public.orders;
begin
  if v_user is null then raise exception 'login required'; end if;

  select coalesce(sum(p.price * c.quantity), 0) into v_total
  from public.cart_items c join public.products p on p.id = c.product_id
  where c.user_id = v_user and c.quantity between 1 and 20;

  if v_total <= 0 then raise exception 'cart is empty'; end if;

  insert into public.orders (user_id, total_amount, shipping_address, payment_method, payment_status, status)
  values (v_user, v_total, p_shipping_address, 'pix', 'pending', 'pending')
  returning * into v_order;

  insert into public.order_items (order_id, product_id, quantity, price_at_time)
  select v_order.id, c.product_id, c.quantity, p.price
  from public.cart_items c join public.products p on p.id = c.product_id
  where c.user_id = v_user and c.quantity between 1 and 20;

  return v_order;
end $$;

revoke all on function public.create_order(jsonb) from public, anon;
grant execute on function public.create_order(jsonb) to authenticated;

-- Product photos: public read, admin upload and delete.
drop policy if exists product_images_read  on storage.objects;
drop policy if exists product_images_admin on storage.objects;
create policy product_images_read  on storage.objects for select using (bucket_id = 'product_images');
create policy product_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'product_images' and public.is_admin())
  with check (bucket_id = 'product_images' and public.is_admin());

commit;
