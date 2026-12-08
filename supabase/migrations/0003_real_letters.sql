begin;

-- Existing letters were private. Only their authors can share them.
alter table public.slow_dating_posts add column published boolean not null default false;
grant update (published) on public.slow_dating_posts to authenticated;
create policy "Share own posts" on public.slow_dating_posts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create index slow_dating_posts_published on public.slow_dating_posts (user_id, id) where published;

-- Keep existing activity on sample letters without mixing it with real letters.
alter table public.slow_dating_reactions
  add column post_id uuid generated always as (
    case when letter_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then letter_id::uuid end
  ) stored references public.slow_dating_posts (id) on delete cascade;
alter table public.slow_dating_reactions drop constraint slow_dating_reactions_letter_id_check,
  add constraint slow_dating_reactions_letter_id_check
    check (post_id is not null or letter_id ~ '^(male|female)-([1-9]|1[0-8])$');

alter table public.slow_dating_comments
  add column post_id uuid generated always as (
    case when letter_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then letter_id::uuid end
  ) stored references public.slow_dating_posts (id) on delete cascade;
alter table public.slow_dating_comments drop constraint slow_dating_comments_letter_id_check,
  add constraint slow_dating_comments_letter_id_check
    check (post_id is not null or letter_id ~ '^(male|female)-([1-9]|1[0-8])$');

create index slow_dating_reactions_post on public.slow_dating_reactions (post_id) where post_id is not null;
create index slow_dating_comments_post on public.slow_dating_comments (post_id, created_at, id) where post_id is not null;

create schema if not exists slow_dating_private;
revoke all on schema slow_dating_private from public, anon, authenticated;
grant usage on schema slow_dating_private to authenticated;

create function slow_dating_private.can_react_to_post(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.slow_dating_posts as post
    where post.id = target and post.published and post.user_id <> (select auth.uid())
  );
$$;
revoke all on function slow_dating_private.can_react_to_post(uuid) from public, anon, authenticated;
grant execute on function slow_dating_private.can_react_to_post(uuid) to authenticated;

drop policy "Manage own reactions" on public.slow_dating_reactions;
create policy "Read own reactions" on public.slow_dating_reactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "React to shared letters" on public.slow_dating_reactions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and slow_dating_private.can_react_to_post(post_id)
  );
create policy "Update own reactions to shared letters" on public.slow_dating_reactions
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and slow_dating_private.can_react_to_post(post_id));

drop policy "Write own comments" on public.slow_dating_comments;
create policy "Comment on shared letters" on public.slow_dating_comments
  for insert to authenticated with check (
    (select auth.uid()) = user_id and slow_dating_private.can_react_to_post(post_id)
  );

create function slow_dating_private.fishable_posts()
returns table (id uuid, body text)
language sql stable set search_path = ''
as $$
  select post.id, post.body
  from public.slow_dating_posts as post
  join public.profiles as author on author.id = post.user_id
  join public.profiles as viewer on viewer.id = (select auth.uid())
  where post.published and post.user_id <> viewer.id
    and author.gender is not null and viewer.gender is not null
    and (viewer.interest = 'both' or viewer.interest = author.gender);
$$;
revoke all on function slow_dating_private.fishable_posts() from public, anon, authenticated;

-- The public functions only return the anonymous letter or activity fields.
create function public.slow_dating_bottle_count()
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from slow_dating_private.fishable_posts();
$$;

create function public.slow_dating_catch_letter(previous_letter uuid default null)
returns table (id uuid, body text, bottle_count integer)
language sql volatile security definer set search_path = ''
as $$
  select post.id, post.body, (count(*) over ())::integer
  from slow_dating_private.fishable_posts() as post
  order by (post.id = previous_letter) nulls last, random()
  limit 1;
$$;

create function public.slow_dating_activity_letters()
returns table (id uuid, body text)
language sql stable security definer set search_path = ''
as $$
  select post.id, post.body
  from public.slow_dating_posts as post
  where post.published and (
    exists (
      select 1 from public.slow_dating_reactions as reaction
      where reaction.post_id = post.id and reaction.user_id = (select auth.uid())
        and (reaction.liked or reaction.connected)
    ) or exists (
      select 1 from public.slow_dating_comments as comment
      where comment.post_id = post.id and comment.user_id = (select auth.uid())
    )
  );
$$;

create function public.slow_dating_letter_comments(target uuid)
returns table (id uuid, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select comment.id, comment.body, comment.user_id = (select auth.uid()), comment.created_at
  from public.slow_dating_comments as comment
  where comment.post_id = target and slow_dating_private.can_react_to_post(target);
$$;

create function public.slow_dating_incoming_feedback()
returns table (post_id uuid, likes integer, connections integer, comments jsonb)
language sql stable security definer set search_path = ''
as $$
  select post.id, totals.likes, totals.connections, thread.comments
  from public.slow_dating_posts as post
  cross join lateral (
    select count(*) filter (where reaction.liked)::integer as likes,
      count(*) filter (where reaction.connected)::integer as connections
    from public.slow_dating_reactions as reaction where reaction.post_id = post.id
  ) as totals
  cross join lateral (
    select coalesce(
      jsonb_agg(jsonb_build_object('id', comment.id, 'body', comment.body) order by comment.created_at, comment.id),
      '[]'::jsonb
    ) as comments
    from public.slow_dating_comments as comment where comment.post_id = post.id
  ) as thread
  where post.user_id = (select auth.uid());
$$;

revoke all on function public.slow_dating_bottle_count(), public.slow_dating_catch_letter(uuid),
  public.slow_dating_activity_letters(), public.slow_dating_letter_comments(uuid),
  public.slow_dating_incoming_feedback() from public, anon, authenticated;
grant execute on function public.slow_dating_bottle_count(), public.slow_dating_catch_letter(uuid),
  public.slow_dating_activity_letters(), public.slow_dating_letter_comments(uuid),
  public.slow_dating_incoming_feedback() to authenticated;

notify pgrst, 'reload schema';
commit;
