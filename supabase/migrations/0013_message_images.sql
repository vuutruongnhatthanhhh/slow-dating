begin;

-- A message on the island may carry one photo, with or without text.
alter table public.slow_dating_messages
  add column image_path text unique,
  add column image_width integer check (image_width > 0),
  add column image_height integer check (image_height > 0);
alter table public.slow_dating_messages drop constraint if exists slow_dating_messages_body_check;
alter table public.slow_dating_messages add constraint slow_dating_messages_body_check
  check (length(body) <= 1000 and (length(btrim(body)) > 0 or image_path is not null));
alter table public.slow_dating_messages add constraint slow_dating_messages_image_check
  check ((image_path is null) = (image_width is null) and (image_path is null) = (image_height is null));

-- The server stores photo messages with the secret key, after checking that the sender belongs to the match.
grant select, insert on public.slow_dating_messages to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slow-dating-message-images', 'slow-dating-message-images', false, 5242880, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Keep Slow Dating message images private" on storage.objects as restrictive
  for select to anon, authenticated using (bucket_id <> 'slow-dating-message-images');
create policy "Process Slow Dating message image uploads on the server" on storage.objects as restrictive
  for insert to anon, authenticated with check (bucket_id <> 'slow-dating-message-images');
create policy "Process Slow Dating message image replacements on the server" on storage.objects as restrictive
  for update to anon, authenticated using (bucket_id <> 'slow-dating-message-images')
  with check (bucket_id <> 'slow-dating-message-images');
create policy "Process Slow Dating message image removal on the server" on storage.objects as restrictive
  for delete to anon, authenticated using (bucket_id <> 'slow-dating-message-images');

-- Messages with the size of their photo, for the two people in the match.
create function public.slow_dating_chat(target uuid)
returns table (id uuid, body text, mine boolean, created_at timestamptz, image_width integer, image_height integer)
language sql stable security definer set search_path = ''
as $$
  select message.id, message.body, message.sender_id = (select auth.uid()), message.created_at,
    message.image_width, message.image_height
  from public.slow_dating_messages as message
  join public.slow_dating_matches as matched on matched.id = message.match_id
  where message.match_id = target and (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

create function public.slow_dating_message_image(target uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select message.image_path
  from public.slow_dating_messages as message
  join public.slow_dating_matches as matched on matched.id = message.match_id
  where message.id = target and (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

-- The photo files of a match, so the server can remove them when the match ends.
create function public.slow_dating_match_image_paths(target uuid)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(message.image_path), '{}')
  from public.slow_dating_messages as message
  join public.slow_dating_matches as matched on matched.id = message.match_id
  where message.match_id = target and message.image_path is not null
    and (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

revoke all on function public.slow_dating_chat(uuid), public.slow_dating_message_image(uuid),
  public.slow_dating_match_image_paths(uuid) from public, anon, authenticated;
grant execute on function public.slow_dating_chat(uuid), public.slow_dating_message_image(uuid),
  public.slow_dating_match_image_paths(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
