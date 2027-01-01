-- A listener's own devices talk over a private Realtime channel named devices:<their id>.
-- Nobody else can listen to it or send to it, even knowing the id.
create policy "own devices can hear each other" on realtime.messages
  for select to authenticated
  using ((select realtime.topic()) = 'devices:' || (select auth.uid())::text);
create policy "own devices can speak to each other" on realtime.messages
  for insert to authenticated
  with check ((select realtime.topic()) = 'devices:' || (select auth.uid())::text);
