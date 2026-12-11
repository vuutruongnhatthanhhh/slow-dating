begin;

-- Each account can catch a letter once. Only the functions below touch this table.
create table public.slow_dating_catches (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.slow_dating_posts (id) on delete cascade,
  caught_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index slow_dating_catches_post on public.slow_dating_catches (post_id);
alter table public.slow_dating_catches enable row level security;
revoke all on public.slow_dating_catches from public, anon, authenticated;

-- Earlier catches were not recorded, but anyone who reacted to a letter has caught it.
insert into public.slow_dating_catches (user_id, post_id, caught_at)
select activity.user_id, activity.post_id, coalesce(min(activity.happened_at), now())
from (
  select user_id, post_id, null::timestamptz as happened_at from public.slow_dating_reactions
  union all
  select user_id, post_id, created_at from public.slow_dating_comments
) as activity
join public.slow_dating_posts as post on post.id = activity.post_id and post.user_id <> activity.user_id
group by activity.user_id, activity.post_id;

create or replace function slow_dating_private.fishable_posts()
returns table (id uuid, body text)
language sql stable set search_path = ''
as $$
  select post.id, post.body
  from public.slow_dating_posts as post
  join public.profiles as author on author.id = post.user_id
  join public.profiles as viewer on viewer.id = (select auth.uid())
  where post.published and post.user_id <> viewer.id
    and author.gender is not null and viewer.gender is not null
    and (viewer.interest = 'both' or viewer.interest = author.gender)
    and not exists (
      select 1 from public.slow_dating_catches as caught
      where caught.user_id = viewer.id and caught.post_id = post.id
    );
$$;

-- previous_letter is unused now; it stays so the already deployed app keeps working.
-- bottle_count still includes the letter being returned.
create or replace function public.slow_dating_catch_letter(previous_letter uuid default null)
returns table (id uuid, body text, bottle_count integer)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  -- Two tabs fishing at once must not catch the same letter.
  perform 1 from public.profiles as viewer where viewer.id = (select auth.uid()) for no key update;

  return query
  with picked as materialized (
    select post.id, post.body, (count(*) over ())::integer as total
    from slow_dating_private.fishable_posts() as post
    order by random()
    limit 1
  ), recorded as (
    insert into public.slow_dating_catches (user_id, post_id)
    select (select auth.uid()), picked.id from picked
  )
  select picked.id, picked.body, picked.total from picked;
end;
$$;

create function public.slow_dating_caught_letters()
returns table (id uuid, body text, caught_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select post.id, post.body, caught.caught_at
  from public.slow_dating_catches as caught
  join public.slow_dating_posts as post on post.id = caught.post_id
  where caught.user_id = (select auth.uid()) and post.published;
$$;
revoke all on function public.slow_dating_caught_letters() from public, anon, authenticated;
grant execute on function public.slow_dating_caught_letters() to authenticated;

notify pgrst, 'reload schema';
commit;
