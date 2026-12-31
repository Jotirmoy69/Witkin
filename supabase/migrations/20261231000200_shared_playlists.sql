-- Playlists a listener chose to share. Friends can't browse the table: they can
-- only fetch one whose code they were given.
create table public.shared_playlists (
  code text primary key check (code ~ '^[A-Z0-9]{10}$'),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  cover text check (cover is null or (cover like 'data:image/%' and octet_length(cover) < 500000)),
  songs jsonb not null check (jsonb_typeof(songs) = 'array' and octet_length(songs::text) < 1000000),
  updated_at timestamptz not null default now()
);
create index shared_playlists_owner on public.shared_playlists (owner);

alter table public.shared_playlists enable row level security;
revoke all on public.shared_playlists from anon;

create policy "own shared playlists" on public.shared_playlists
  for all to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);

create function public.get_shared_playlist(share_code text)
returns table (name text, cover text, songs jsonb)
language sql stable security definer set search_path = ''
as $$
  select name, cover, songs from public.shared_playlists where code = share_code;
$$;
revoke all on function public.get_shared_playlist(text) from public, anon;
grant execute on function public.get_shared_playlist(text) to authenticated;
