-- Listening statistics of every account, for admins only.

-- Used inside the functions below; nobody may call it directly.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i
    join public.app_admins a on a.email = lower(i.identity_data ->> 'email')
    where i.user_id = auth.uid() and i.provider = 'google'
  )
$$;
revoke all on function public.is_admin() from public, anon, authenticated;

-- Seconds an account has listened. The value is written by that account's phone,
-- so anything that is not a number counts as nothing.
create function public.listened(account uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when jsonb_typeof(value -> 'totalSeconds') = 'number' then (value ->> 'totalSeconds')::numeric end
    from public.user_state where user_id = account and key = 'stats'
  ), 0)
$$;
revoke all on function public.listened(uuid) from public, anon, authenticated;

create or replace function public.community() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is not null then jsonb_build_object(
    'count', (select count(*) from auth.users where is_anonymous is not true),
    'seconds', case when public.is_admin() then (
        select coalesce(sum(public.listened(u.id)), 0) from auth.users u where u.is_anonymous is not true
      ) end,
    'users', case when public.is_admin() then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', u.id,
          'email', u.email,
          'name', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
          'photo', coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'),
          'seconds', public.listened(u.id)
        ) order by public.listened(u.id) desc, u.created_at desc), '[]'::jsonb)
        from auth.users u where u.is_anonymous is not true
      ) end
  ) end
$$;

-- One account in detail: its listening statistics and how much it has saved.
create function public.user_report(account uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.is_admin() then (
    select jsonb_build_object(
      'joined', u.created_at,
      'seen', greatest(u.last_sign_in_at, (select max(updated_at) from public.user_state where user_id = u.id)),
      'stats', (select value from public.user_state where user_id = u.id and key = 'stats'),
      'playlists', (select case when jsonb_typeof(playlists) = 'array' then jsonb_array_length(playlists) else 0 end
                    from public.user_library where user_id = u.id),
      'liked', (select case when jsonb_typeof(liked_songs) = 'array' then jsonb_array_length(liked_songs) else 0 end
                from public.user_library where user_id = u.id)
    )
    from auth.users u where u.id = account
  ) end
$$;
revoke all on function public.user_report(uuid) from public, anon;
grant execute on function public.user_report(uuid) to authenticated;
