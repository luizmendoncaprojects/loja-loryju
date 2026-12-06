-- Teste das regras do banco. Tudo é desfeito: termina de propósito com o erro 'TESTES_OK'.
do $$
declare
  staff uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  prod uuid;
  sale uuid;
  n integer;
  failed boolean;
begin
  insert into auth.users (id) values (staff), (other);
  insert into public.sellers (id, name, must_change_password) values (staff, 'Vendedora Teste', false);
  insert into public.products (name, category, sizes, price_cents, promo_price_cents, quantity)
    values ('Blusa Teste', 'Blusas', '{P,M}', 5000, 4000, 2) returning id into prod;

  -- quem não é da equipe não vende, não lê vendas, não edita peça
  perform set_config('request.jwt.claims', json_build_object('sub', other)::text, true);
  set local role authenticated;
  failed := false;
  begin perform public.register_sale(prod, 1, 'M'); exception when others then failed := true; end;
  assert failed, 'estranho vendeu';
  update public.products set price_cents = 1 where id = prod;
  get diagnostics n = row_count;
  assert n = 0, 'estranho editou peca';

  -- vendedora: preço vem do banco, estoque baixa, nunca fica negativo
  perform set_config('request.jwt.claims', json_build_object('sub', staff)::text, true);
  failed := false;
  begin perform public.register_sale(prod, 1, null); exception when others then failed := true; end;
  assert failed, 'sem tamanho';
  failed := false;
  begin perform public.register_sale(prod, 3, 'M'); exception when others then failed := true; end;
  assert failed, 'sem estoque';
  perform public.register_sale(prod, 2, 'M');
  select id into sale from public.sales where product_id = prod;
  assert (select unit_price_cents from public.sales where id = sale) = 4000, 'preco';
  assert (select quantity from public.products where id = prod) = 0, 'baixa';

  perform set_config('request.jwt.claims', json_build_object('sub', other)::text, true);
  assert (select count(*) from public.sales) = 0, 'estranho le vendas';

  perform set_config('request.jwt.claims', json_build_object('sub', staff)::text, true);
  perform public.cancel_sale(sale);
  assert (select quantity from public.products where id = prod) = 2, 'devolve estoque';
  failed := false;
  begin perform public.cancel_sale(sale); exception when others then failed := true; end;
  assert failed, 'desfez duas vezes';

  reset role;
  raise exception 'TESTES_OK';
end $$;
