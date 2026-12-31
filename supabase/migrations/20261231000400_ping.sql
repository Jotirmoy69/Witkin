-- For the daily keep-alive: the smallest request that reaches the database.
-- It reads no data, so it is safe for anyone to call.
create function public.ping() returns integer
language sql stable set search_path = '' as $$ select 1 $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon;
