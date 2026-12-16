begin;

-- One voice recording per letter, recorded in the browser. Files live in a private bucket under the post id,
-- never the author's id. The server uploads them with the secret key and serves them to those who may see the letter.
create table public.slow_dating_post_voices (
  post_id uuid primary key references public.slow_dating_posts (id) on delete cascade,
  path text not null unique,
  mime text not null check (mime in ('audio/mp4', 'audio/webm', 'audio/ogg')),
  duration_ms integer not null check (duration_ms between 500 and 182000)
);
alter table public.slow_dating_post_voices enable row level security;
revoke all on public.slow_dating_post_voices from public, anon, authenticated;
grant select, insert, delete on public.slow_dating_post_voices to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slow-dating-letter-voices', 'slow-dating-letter-voices', false, 8388608, array['audio/mp4', 'audio/webm', 'audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Keep Slow Dating letter voices private" on storage.objects as restrictive
  for select to anon, authenticated using (bucket_id <> 'slow-dating-letter-voices');
create policy "Process Slow Dating letter voice uploads on the server" on storage.objects as restrictive
  for insert to anon, authenticated with check (bucket_id <> 'slow-dating-letter-voices');
create policy "Process Slow Dating letter voice replacements on the server" on storage.objects as restrictive
  for update to anon, authenticated using (bucket_id <> 'slow-dating-letter-voices')
  with check (bucket_id <> 'slow-dating-letter-voices');
create policy "Process Slow Dating letter voice removal on the server" on storage.objects as restrictive
  for delete to anon, authenticated using (bucket_id <> 'slow-dating-letter-voices');

-- Whoever may see a letter's photos may also hear its voice.
create function public.slow_dating_post_voices(targets uuid[])
returns table (post_id uuid, duration_ms integer)
language sql stable security definer set search_path = ''
as $$
  select voice.post_id, voice.duration_ms
  from public.slow_dating_post_voices as voice
  where voice.post_id = any (targets) and slow_dating_private.can_view_post(voice.post_id);
$$;

create function public.slow_dating_voice_file(target uuid)
returns table (path text, mime text)
language sql stable security definer set search_path = ''
as $$
  select voice.path, voice.mime from public.slow_dating_post_voices as voice
  where voice.post_id = target and slow_dating_private.can_view_post(voice.post_id);
$$;

revoke all on function public.slow_dating_post_voices(uuid[]), public.slow_dating_voice_file(uuid)
  from public, anon, authenticated;
grant execute on function public.slow_dating_post_voices(uuid[]), public.slow_dating_voice_file(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
