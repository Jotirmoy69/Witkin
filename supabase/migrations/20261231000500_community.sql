-- How many people use the app, and for an admin, who they are.
-- Admins are added by hand in the SQL editor, so no address is kept in the code:
--   insert into public.app_admins (email) values ('<lower-case Gmail address>');
create table public.app_admins (email text primary key);
alter table public.app_admins enable row level security; -- no policies: nobody reads it
revoke all on public.app_admins from anon, authenticated;

-- "users" is null unless the caller signed in with an admin's Google account.
create function public.community() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is not null then jsonb_build_object(
    'count', (select count(*) from auth.users where is_anonymous is not true),
    'users', case when exists (
        select 1 from auth.identities i
        join public.app_admins a on a.email = lower(i.identity_data ->> 'email')
        where i.user_id = auth.uid() and i.provider = 'google'
      ) then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', u.id,
          'email', u.email,
          'name', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
          'photo', coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
        ) order by u.created_at desc), '[]'::jsonb)
        from auth.users u where u.is_anonymous is not true
      ) end
  ) end
$$;
revoke all on function public.community() from public, anon;
grant execute on function public.community() to authenticated;
