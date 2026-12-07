create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name = btrim(display_name) and char_length(display_name) between 1 and 24),
  gender text check (gender in ('male', 'female')),
  interest text check (interest in ('male', 'female', 'both')),
  avatar_path text check (
    split_part(avatar_path, '/', 1) = id::text and
    avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
  )
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, gender, interest) on public.profiles to authenticated;
grant select, update on public.profiles to service_role;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function public.slow_dating_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.slow_dating_create_profile() from public, anon, authenticated;

create trigger slow_dating_create_profile
after insert on auth.users
for each row execute function public.slow_dating_create_profile();

insert into public.profiles (id)
select id from auth.users on conflict (id) do nothing;

create function public.slow_dating_lock_gender()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.gender is not null and new.gender is distinct from old.gender then
    raise exception 'Character gender has already been chosen' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger slow_dating_lock_gender
before update on public.profiles
for each row execute function public.slow_dating_lock_gender();

create function public.slow_dating_replace_avatar(owner_id uuid, new_path text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  previous_path text;
begin
  select avatar_path into strict previous_path from public.profiles where id = owner_id for update;
  update public.profiles set avatar_path = new_path where id = owner_id;
  return previous_path;
end;
$$;
revoke all on function public.slow_dating_replace_avatar(uuid, text) from public, anon, authenticated;
grant execute on function public.slow_dating_replace_avatar(uuid, text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slow-dating-avatars', 'slow-dating-avatars', false, 2097152, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Read own Slow Dating avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'slow-dating-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Keep Slow Dating avatars private" on storage.objects as restrictive
  for select to anon, authenticated
  using (bucket_id <> 'slow-dating-avatars' or (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Process Slow Dating avatar uploads on the server" on storage.objects as restrictive
  for insert to anon, authenticated with check (bucket_id <> 'slow-dating-avatars');
create policy "Process Slow Dating avatar replacements on the server" on storage.objects as restrictive
  for update to anon, authenticated using (bucket_id <> 'slow-dating-avatars')
  with check (bucket_id <> 'slow-dating-avatars');
create policy "Process Slow Dating avatar removal on the server" on storage.objects as restrictive
  for delete to anon, authenticated using (bucket_id <> 'slow-dating-avatars');

create table public.slow_dating_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (length(btrim(body)) > 0),
  created_at timestamptz not null default now()
);
create index slow_dating_posts_user_time on public.slow_dating_posts (user_id, created_at, id);

create table public.slow_dating_reactions (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  letter_id text not null check (letter_id ~ '^(male|female)-([1-9]|1[0-8])$'),
  liked boolean not null default false,
  connected boolean not null default false,
  primary key (user_id, letter_id)
);

create table public.slow_dating_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  letter_id text not null check (letter_id ~ '^(male|female)-([1-9]|1[0-8])$'),
  body text not null check (length(btrim(body)) > 0),
  created_at timestamptz not null default now()
);
create index slow_dating_comments_user_time on public.slow_dating_comments (user_id, created_at, id);

alter table public.slow_dating_posts enable row level security;
alter table public.slow_dating_reactions enable row level security;
alter table public.slow_dating_comments enable row level security;

revoke all on public.slow_dating_posts, public.slow_dating_reactions, public.slow_dating_comments from public, anon, authenticated;
grant select, insert on public.slow_dating_posts, public.slow_dating_comments to authenticated;
grant select, insert, update on public.slow_dating_reactions to authenticated;

create policy "Read own posts" on public.slow_dating_posts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Write own posts" on public.slow_dating_posts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Read own comments" on public.slow_dating_comments
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Write own comments" on public.slow_dating_comments
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Manage own reactions" on public.slow_dating_reactions
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
