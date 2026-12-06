-- Loja Loryju: tabelas, regras de acesso, funções de pedido/venda, tempo real e fotos.

create schema if not exists private;

-- Vendedoras e admin. id = usuário do Supabase Auth.
create table public.sellers (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  active boolean not null default true,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null,
  sizes text[] not null default '{}',
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  price_cents integer not null check (price_cents > 0),
  promo_price_cents integer check (promo_price_cents > 0 and promo_price_cents < price_cents),
  quantity integer not null default 0 check (quantity >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Uma conversa por cliente (usuário anônimo do aparelho).
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references auth.users (id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender text not null check (sender in ('customer', 'seller')),
  seller_id uuid references public.sellers (id) on delete set null,
  text text not null check (char_length(btrim(text)) between 1 and 1000),
  items jsonb,
  confirmed_at timestamptz,
  confirmed_by uuid references public.sellers (id) on delete set null,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_seller_idx on public.messages (seller_id);
create index messages_confirmed_by_idx on public.messages (confirmed_by);

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sellers s where s.id = (select auth.uid()) and s.active);
$$;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_staff() to anon, authenticated;

create function private.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;
create trigger messages_touch after insert on public.messages
  for each row execute function private.touch_conversation();

-- ---------- Regras de acesso ----------
alter table public.sellers enable row level security;
alter table public.products enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

revoke all on public.sellers, public.products, public.conversations, public.messages from anon, authenticated;

-- Clientes veem só o nome de quem respondeu; is_admin não é público.
grant select (id, name, active, created_at) on public.sellers to anon, authenticated;
create policy sellers_read on public.sellers for select to anon, authenticated using (true);

grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;
create policy products_read on public.products for select to anon, authenticated
  using (active or (select private.is_staff()));
create policy products_insert on public.products for insert to authenticated
  with check ((select private.is_staff()));
create policy products_update on public.products for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

grant select on public.conversations to authenticated;
create policy conversations_read on public.conversations for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));

grant select on public.messages to authenticated;
grant insert (conversation_id, sender, seller_id, text) on public.messages to authenticated;
create policy messages_read on public.messages for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.conversations c where c.id = conversation_id and c.customer_id = (select auth.uid()))
  );
create policy messages_insert on public.messages for insert to authenticated
  with check (
    (sender = 'seller' and seller_id = (select auth.uid()) and (select private.is_staff()))
    or (
      sender = 'customer' and seller_id is null
      and exists (select 1 from public.conversations c where c.id = conversation_id and c.customer_id = (select auth.uid()))
    )
  );

-- Perfil de quem está logado (inclui is_admin).
create function public.my_staff() returns setof public.sellers
language sql stable security definer set search_path = '' as $$
  select * from public.sellers where id = (select auth.uid());
$$;

-- ---------- Pedido: preços e estoque conferidos no banco ----------
create function public.request_items(p_items jsonb, p_name text, p_phone text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_line record;
  v_product public.products;
  v_items jsonb := '[]';
  v_used jsonb := '{}';
  v_total integer;
  v_conv uuid;
begin
  if v_user is null then raise exception 'Sessão expirada. Recarregue a página.'; end if;
  if char_length(v_name) not between 2 and 60 then raise exception 'Informe seu nome.'; end if;
  if coalesce(p_phone, '') !~ '^[1-9][0-9]{9,10}$' then raise exception 'Informe um WhatsApp válido com DDD.'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Carrinho vazio';
  end if;
  -- limite simples contra spam: 10 pedidos por hora por aparelho
  if (select count(*) from public.messages m join public.conversations c on c.id = m.conversation_id
      where c.customer_id = v_user and m.items is not null and m.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Muitos pedidos seguidos. Tente mais tarde ou responda no chat.';
  end if;

  for v_line in select * from jsonb_to_recordset(p_items) as x ("productId" uuid, size text, qty integer) loop
    select * into v_product from public.products where id = v_line."productId" and active;
    if not found then raise exception 'Uma peça da sacola não está mais disponível.'; end if;
    if cardinality(v_product.sizes) > 0 then
      if v_line.size is null or not v_line.size = any (v_product.sizes) then
        raise exception 'Escolha um tamanho: %', v_product.name;
      end if;
    elsif v_line.size is not null then
      raise exception 'Peça sem tamanho: %', v_product.name;
    end if;
    if v_line.qty is null or v_line.qty < 1 then raise exception 'Quantidade inválida.'; end if;
    v_total := coalesce((v_used ->> v_product.id::text)::integer, 0) + v_line.qty;
    if v_total > v_product.quantity then raise exception 'Estoque insuficiente: %', v_product.name; end if;
    v_used := jsonb_set(v_used, array[v_product.id::text], to_jsonb(v_total));
    v_items := v_items || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'productId', v_product.id,
      'name', v_product.name,
      'size', v_line.size,
      'unitPriceCents', coalesce(v_product.promo_price_cents, v_product.price_cents),
      'qty', v_line.qty
    )));
  end loop;

  insert into public.conversations (customer_id, customer_name, customer_phone)
  values (v_user, v_name, p_phone)
  on conflict (customer_id) do update
    set customer_name = excluded.customer_name, customer_phone = excluded.customer_phone
  returning id into v_conv;

  insert into public.messages (conversation_id, sender, text, items)
  values (v_conv, 'customer', 'Olá! Quero solicitar estas peças:', v_items);

  return v_conv;
end;
$$;

-- ---------- Confirmar venda: baixa tudo de uma vez ou nada ----------
create function public.confirm_sale(p_message_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_msg public.messages;
  v_line record;
  v_product public.products;
begin
  if not private.is_staff() then raise exception 'Acesso negado.'; end if;
  select * into v_msg from public.messages where id = p_message_id for update;
  if not found or v_msg.items is null then raise exception 'Pedido não encontrado'; end if;
  if v_msg.confirmed_at is not null then raise exception 'Venda já confirmada'; end if;

  -- ordem fixa evita deadlock entre duas confirmações
  for v_line in
    select x."productId" as product_id, max(x.name) as name, sum(x.qty)::integer as qty
    from jsonb_to_recordset(v_msg.items) as x ("productId" uuid, name text, qty integer)
    group by x."productId" order by x."productId"
  loop
    select * into v_product from public.products where id = v_line.product_id for update;
    if coalesce(v_product.quantity, 0) < v_line.qty then
      raise exception 'Estoque insuficiente: % (tem %)', v_line.name, coalesce(v_product.quantity, 0);
    end if;
    update public.products set quantity = quantity - v_line.qty where id = v_line.product_id;
  end loop;

  update public.messages set confirmed_at = now(), confirmed_by = auth.uid() where id = p_message_id;
end;
$$;

revoke execute on function public.my_staff(), public.request_items(jsonb, text, text), public.confirm_sale(uuid)
  from public, anon;
grant execute on function public.my_staff(), public.request_items(jsonb, text, text), public.confirm_sale(uuid)
  to authenticated;

-- ---------- Tempo real ----------
alter publication supabase_realtime add table public.products, public.conversations, public.messages;

-- ---------- Fotos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 1048576, array['image/jpeg']);
create policy product_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'products' and (select private.is_staff()));
