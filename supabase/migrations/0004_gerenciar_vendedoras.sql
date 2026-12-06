-- Gestão de logins da equipe (criar, listar, apagar) pela página secreta /selleradmin/registering-<chave>.
-- A chave nunca fica no repositório: aqui só o hash SHA-256 dela. Sem a chave, as funções recusam.
create function private.admin_key_ok(k text) returns boolean
language sql immutable security definer set search_path = '' as $$
  select encode(extensions.digest(coalesce(k, ''), 'sha256'), 'hex') = '843d58502b30ace6fd8e5eb6282efdd1ada90c754f0cf7889cedd65467ff2c89';
$$;

create function public.admin_key_valid(k text) returns boolean
language sql immutable security definer set search_path = '' as $$
  select private.admin_key_ok(k);
$$;

create function public.admin_list_sellers(k text)
returns table (id uuid, username text, name text, must_change_password boolean, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.admin_key_ok(k) then raise exception 'Acesso negado.'; end if;
  return query
    select s.id, split_part(u.email, '@', 1), s.name, s.must_change_password, s.created_at
    from public.sellers s join auth.users u on u.id = s.id
    order by s.created_at;
end;
$$;

-- Cria o login com senha provisória; a pessoa troca por uma forte no primeiro acesso.
create function public.admin_create_seller(k text, p_username text, p_name text, p_password text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_user text := lower(trim(p_username));
  v_email text;
begin
  if not private.admin_key_ok(k) then raise exception 'Acesso negado.'; end if;
  if v_user !~ '^[a-z0-9._-]{3,30}$' then raise exception 'Usuário: 3 a 30 letras minúsculas, números, ponto, traço ou _.'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'A senha provisória precisa de 6 caracteres ou mais.'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Informe o nome.'; end if;
  v_email := v_user || '@loryju.local';
  if exists (select 1 from auth.users where email = v_email) then raise exception 'Esse usuário já existe.'; end if;
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email), 'email', now(), now());
  insert into public.sellers (id, name, must_change_password) values (v_id, trim(p_name), true);
end;
$$;

-- Apagar o login não apaga as vendas dele: elas ficam sem vendedora (sold_by vira nulo).
create function public.admin_delete_seller(k text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.admin_key_ok(k) then raise exception 'Acesso negado.'; end if;
  delete from auth.users where id = p_id and exists (select 1 from public.sellers where id = p_id);
  if not found then raise exception 'Usuário não encontrado.'; end if;
end;
$$;

revoke execute on function public.admin_key_valid(text), public.admin_list_sellers(text),
  public.admin_create_seller(text, text, text, text), public.admin_delete_seller(text, uuid) from public;
grant execute on function public.admin_key_valid(text), public.admin_list_sellers(text),
  public.admin_create_seller(text, text, text, text), public.admin_delete_seller(text, uuid) to anon, authenticated;
