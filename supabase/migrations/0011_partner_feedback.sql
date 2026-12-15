begin;

-- Likes and comments on the letters a matched partner has released into the bay.
-- Commenters stay anonymous, as they do under a caught letter; only the reader's own comments are marked.
create function public.slow_dating_partner_feedback(target uuid)
returns table (post_id uuid, likes integer, comments jsonb)
language sql stable security definer set search_path = ''
as $$
  select post.id, totals.likes, thread.comments
  from public.slow_dating_matches as matched
  join public.slow_dating_posts as post on post.user_id = case
    when matched.user_low = (select auth.uid()) then matched.user_high else matched.user_low end
  cross join lateral (
    select count(*) filter (where reaction.liked)::integer as likes
    from public.slow_dating_reactions as reaction where reaction.post_id = post.id
  ) as totals
  cross join lateral (
    select coalesce(
      jsonb_agg(jsonb_build_object('id', comment.id, 'body', comment.body, 'mine', comment.user_id = (select auth.uid()))
        order by comment.created_at, comment.id),
      '[]'::jsonb
    ) as comments
    from public.slow_dating_comments as comment where comment.post_id = post.id
  ) as thread
  where matched.id = target and (select auth.uid()) in (matched.user_low, matched.user_high) and post.published;
$$;
revoke all on function public.slow_dating_partner_feedback(uuid) from public, anon, authenticated;
grant execute on function public.slow_dating_partner_feedback(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
