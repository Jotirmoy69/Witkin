-- The rest of what the app remembers: one small row per part, so a change
-- rewrites only its own part.
create table public.user_state (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (key in ('playing', 'queue', 'history', 'stats', 'settings', 'equalizer', 'downloads')),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key),
  constraint user_state_size check (octet_length(value::text) < 3000000)
);

alter table public.user_state enable row level security;

revoke all on public.user_state from anon;
grant select, insert, update, delete on public.user_state to authenticated;

create policy "read own state" on public.user_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own state" on public.user_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own state" on public.user_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own state" on public.user_state
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger user_state_touch before update on public.user_state
  for each row execute function public.touch_updated_at();
