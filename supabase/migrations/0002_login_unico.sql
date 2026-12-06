drop function public.my_staff();
alter table public.sellers drop column is_admin;
alter table public.sellers add column must_change_password boolean not null default true;

-- Enquanto a senha inicial não for trocada, o banco não libera nada de equipe.
create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sellers s
    where s.id = (select auth.uid()) and s.active and not s.must_change_password
  );
$$;

create function private.password_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.sellers set must_change_password = false where id = new.id;
  return new;
end;
$$;
create trigger sellers_password_changed after update of encrypted_password on auth.users
  for each row when (old.encrypted_password is distinct from new.encrypted_password)
  execute function private.password_changed();

create function public.my_staff() returns setof public.sellers
language sql stable security definer set search_path = '' as $$
  select * from public.sellers where id = (select auth.uid());
$$;
revoke execute on function public.my_staff() from public, anon;
grant execute on function public.my_staff() to authenticated;
