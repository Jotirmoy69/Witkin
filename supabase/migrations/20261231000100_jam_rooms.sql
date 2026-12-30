-- Jam rooms are private Realtime channels named jam:<code>, for signed-in listeners only.
create policy "listeners can hear jams" on realtime.messages
  for select to authenticated using ((select realtime.topic()) like 'jam:%');
create policy "listeners can speak in jams" on realtime.messages
  for insert to authenticated with check ((select realtime.topic()) like 'jam:%');
