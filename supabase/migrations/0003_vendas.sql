-- Vendas marcadas pela vendedora (o pedido agora chega pelo WhatsApp, fora do site).
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,
  size text,
  qty integer not null check (qty > 0),
  unit_price_cents integer not null check (unit_price_cents > 0),
  sold_by uuid references public.sellers (id) on delete set null,
  sold_at timestamptz not null default now()
);
create index sales_sold_at_idx on public.sales (sold_at desc);
create index sales_product_idx on public.sales (product_id);
create index sales_sold_by_idx on public.sales (sold_by);

alter table public.sales enable row level security;
revoke all on public.sales from anon, authenticated;
grant select on public.sales to authenticated;
create policy sales_read on public.sales for select to authenticated using ((select private.is_staff()));

create function public.register_sale(p_product_id uuid, p_qty integer, p_size text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_product public.products;
begin
  if not private.is_staff() then raise exception 'Acesso negado.'; end if;
  if p_qty is null or p_qty < 1 then raise exception 'Quantidade inválida.'; end if;
  select * into v_product from public.products where id = p_product_id for update;
  if not found then raise exception 'Peça não encontrada.'; end if;
  if cardinality(v_product.sizes) > 0 then
    if p_size is null or not p_size = any (v_product.sizes) then raise exception 'Escolha um tamanho.'; end if;
  else
    p_size := null;
  end if;
  if v_product.quantity < p_qty then raise exception 'Estoque insuficiente (tem %).', v_product.quantity; end if;
  update public.products set quantity = quantity - p_qty where id = p_product_id;
  insert into public.sales (product_id, name, size, qty, unit_price_cents, sold_by)
  values (p_product_id, v_product.name, p_size, p_qty,
          coalesce(v_product.promo_price_cents, v_product.price_cents), auth.uid());
end;
$$;

-- Desfazer: apaga a venda e devolve ao estoque.
create function public.cancel_sale(p_sale_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_sale public.sales;
begin
  if not private.is_staff() then raise exception 'Acesso negado.'; end if;
  delete from public.sales where id = p_sale_id returning * into v_sale;
  if not found then raise exception 'Venda já desfeita.'; end if;
  update public.products set quantity = quantity + v_sale.qty where id = v_sale.product_id;
end;
$$;

revoke execute on function public.register_sale(uuid, integer, text), public.cancel_sale(uuid) from public, anon;
grant execute on function public.register_sale(uuid, integer, text), public.cancel_sale(uuid) to authenticated;

-- O chat saiu do site: ninguém mais cria pedido pelo banco.
revoke execute on function public.request_items(jsonb, text, text), public.confirm_sale(uuid) from authenticated;

alter publication supabase_realtime add table public.sales;
