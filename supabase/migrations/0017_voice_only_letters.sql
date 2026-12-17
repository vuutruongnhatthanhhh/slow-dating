begin;

-- A letter may be only a voice recording, with no text. The server checks that the recording is there and saves
-- such letters with the secret key; letters written through the API with a person's own key still need text.
alter table public.slow_dating_posts drop constraint if exists slow_dating_posts_body_check;
alter table public.slow_dating_posts add constraint slow_dating_posts_body_check
  check (body = '' or length(btrim(body)) > 0);

drop policy if exists "Write own posts" on public.slow_dating_posts;
create policy "Write own posts" on public.slow_dating_posts
  for insert to authenticated with check ((select auth.uid()) = user_id and length(btrim(body)) > 0);

grant insert on public.slow_dating_posts to service_role;

notify pgrst, 'reload schema';
commit;
