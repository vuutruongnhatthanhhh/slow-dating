begin;

-- While two people are matched, each may read the letters the other has released into the bay.
create function public.slow_dating_partner_letters(target uuid)
returns table (id uuid, body text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select post.id, post.body, post.created_at
  from public.slow_dating_matches as matched
  join public.slow_dating_posts as post on post.user_id = case
    when matched.user_low = (select auth.uid()) then matched.user_high else matched.user_low end
  where matched.id = target and (select auth.uid()) in (matched.user_low, matched.user_high) and post.published;
$$;
revoke all on function public.slow_dating_partner_letters(uuid) from public, anon, authenticated;
grant execute on function public.slow_dating_partner_letters(uuid) to authenticated;

-- The author, anyone who caught the letter, and the author's current matches may see its photos.
create or replace function slow_dating_private.can_view_post(target uuid)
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
  ) or exists (
    select 1 from public.slow_dating_posts as post
    join public.slow_dating_matches as matched
      on matched.user_low = least(post.user_id, (select auth.uid()))
      and matched.user_high = greatest(post.user_id, (select auth.uid()))
    where post.id = target and post.published
  );
$$;
revoke all on function slow_dating_private.can_view_post(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
