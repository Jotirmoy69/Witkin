-- One row per signed-in listener: their playlists and likes, as the app stores them.
create table public.user_library (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  playlists jsonb not null default '[]'::jsonb,
  liked_songs jsonb not null default '[]'::jsonb,
  liked_artists jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_library_size check (
    octet_length(playlists::text) + octet_length(liked_songs::text) + octet_length(liked_artists::text) < 5000000
  )
);

alter table public.user_library enable row level security;

revoke all on public.user_library from anon;
grant select, insert, update, delete on public.user_library to authenticated;

create policy "read own library" on public.user_library
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own library" on public.user_library
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own library" on public.user_library
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own library" on public.user_library
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger user_library_touch before update on public.user_library
  for each row execute function public.touch_updated_at();
