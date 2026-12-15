begin;

-- Up to five photos per letter. Files live in a private bucket under the post id, never the author's id,
-- so a photo cannot reveal who wrote the letter. The server uploads them with the secret key.
create table public.slow_dating_post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.slow_dating_posts (id) on delete cascade,
  path text not null unique,
  position smallint not null check (position between 0 and 4),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  unique (post_id, position)
);
alter table public.slow_dating_post_images enable row level security;
revoke all on public.slow_dating_post_images from public, anon, authenticated;
grant select, insert, delete on public.slow_dating_post_images to service_role;
-- Lets the server remove a letter whose photos failed to upload.
grant select, delete on public.slow_dating_posts to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slow-dating-letter-images', 'slow-dating-letter-images', false, 5242880, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Keep Slow Dating letter images private" on storage.objects as restrictive
  for select to anon, authenticated using (bucket_id <> 'slow-dating-letter-images');
create policy "Process Slow Dating letter image uploads on the server" on storage.objects as restrictive
  for insert to anon, authenticated with check (bucket_id <> 'slow-dating-letter-images');
create policy "Process Slow Dating letter image replacements on the server" on storage.objects as restrictive
  for update to anon, authenticated using (bucket_id <> 'slow-dating-letter-images')
  with check (bucket_id <> 'slow-dating-letter-images');
create policy "Process Slow Dating letter image removal on the server" on storage.objects as restrictive
  for delete to anon, authenticated using (bucket_id <> 'slow-dating-letter-images');

-- The author, and anyone who caught the letter, may see its photos.
create function slow_dating_private.can_view_post(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.slow_dating_posts as post
    where post.id = target and post.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.slow_dating_catches as caught
    join public.slow_dating_posts as post on post.id = caught.post_id
    where caught.post_id = target and caught.user_id = (select auth.uid()) and post.published
  );
$$;
revoke all on function slow_dating_private.can_view_post(uuid) from public, anon, authenticated;

create function public.slow_dating_post_images(targets uuid[])
returns table (id uuid, post_id uuid, "position" smallint, width integer, height integer)
language sql stable security definer set search_path = ''
as $$
  select image.id, image.post_id, image.position, image.width, image.height
  from public.slow_dating_post_images as image
  where image.post_id = any (targets) and slow_dating_private.can_view_post(image.post_id)
  order by image.post_id, image.position;
$$;

create function public.slow_dating_image_path(target uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select image.path from public.slow_dating_post_images as image
  where image.id = target and slow_dating_private.can_view_post(image.post_id);
$$;

revoke all on function public.slow_dating_post_images(uuid[]), public.slow_dating_image_path(uuid)
  from public, anon, authenticated;
grant execute on function public.slow_dating_post_images(uuid[]), public.slow_dating_image_path(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
