-- Cria o único login do painel (/selleradmin). Rodar uma vez no SQL Editor do Supabase.
-- Antes de rodar, troque TROQUE_ESTA_SENHA pela senha desejada (não faça commit dela).
-- FASE DE TESTE: não há troca obrigatória de senha. NÃO publicar o site assim.
-- Antes de publicar, rodar para exigir senha forte no próximo acesso:
--   update public.sellers set must_change_password = true;
do $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := 'loryju.vendedor.admin@loryju.local';
begin
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'O login já existe.';
  end if;
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt('TROQUE_ESTA_SENHA',extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email), 'email', now(), now());
  insert into public.sellers (id, name, must_change_password) values (v_id, 'Loryju', false);
end $$;
