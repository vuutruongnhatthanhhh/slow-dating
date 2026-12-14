begin;

-- Either person can end a match. The island and its messages are deleted with it,
-- and both connection requests are withdrawn so the pair only matches again if both connect anew.
create function public.slow_dating_unmatch(target uuid)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  ended public.slow_dating_matches;
begin
  delete from public.slow_dating_matches as matched
  where matched.id = target and (select auth.uid()) in (matched.user_low, matched.user_high)
  returning matched.* into ended;
  if not found then
    return false;
  end if;
  update public.slow_dating_reactions as reaction set connected = false
  from public.slow_dating_posts as post
  where post.id = reaction.post_id and reaction.connected
    and ((reaction.user_id = ended.user_low and post.user_id = ended.user_high)
      or (reaction.user_id = ended.user_high and post.user_id = ended.user_low));
  return true;
end;
$$;
revoke all on function public.slow_dating_unmatch(uuid) from public, anon, authenticated;
grant execute on function public.slow_dating_unmatch(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
