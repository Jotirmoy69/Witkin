-- One account may keep 30 playlists holding 3,000 songs, and share as many.
-- The app says so first; this is for anything that talks to the database directly.

-- The downloaded list belongs to the phone and does not count.
create function public.library_within_limits(playlists jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(playlists) <> 'array' then false else (
    select count(*) <= 30
      and coalesce(sum(case when jsonb_typeof(p -> 'songs') = 'array' then jsonb_array_length(p -> 'songs') else 0 end), 0) <= 3000
    from jsonb_array_elements(playlists) p
    where p ->> 'id' is distinct from 'downloaded'
  ) end
$$;

alter table public.user_library
  add constraint user_library_limits check (public.library_within_limits(playlists));

-- A deleted playlist leaves its shared copy behind, so past the limit the oldest
-- copy makes way instead of sharing failing for good.
create function public.trim_shared_playlists() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- One at a time per account, so parallel requests cannot slip past.
  perform pg_advisory_xact_lock(hashtextextended(new.owner::text, 0));
  delete from public.shared_playlists where code in (
    select code from (
      select code,
        row_number() over newest as place,
        sum(jsonb_array_length(songs)) over newest as total
      from public.shared_playlists
      where owner = new.owner
      window newest as (order by (code = new.code) desc, updated_at desc, code)
    ) ranked
    where place > 30 or total > 3000
  );
  return null;
end;
$$;

-- The app writes updated_at itself; a script must not be able to pick it.
create function public.stamp_shared_playlist() returns trigger
language plpgsql set search_path = '' as $$
begin
  if jsonb_array_length(new.songs) > 3000 then
    raise exception 'A playlist can be shared with up to 3000 songs.';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger shared_playlists_stamp before insert or update on public.shared_playlists
  for each row execute function public.stamp_shared_playlist();
create trigger shared_playlists_trim after insert or update of songs on public.shared_playlists
  for each row execute function public.trim_shared_playlists();
