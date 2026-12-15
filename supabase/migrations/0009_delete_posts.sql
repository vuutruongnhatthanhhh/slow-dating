begin;

-- Authors can delete their own letters. Photos, likes, comments, connection requests and catches
-- go with the letter through their foreign keys; matches between people stay.
-- Returns the storage paths of the letter's photos so the server can remove the files,
-- or null when there is no such letter of this author.
create function public.slow_dating_delete_post(target uuid)
returns text[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  paths text[];
begin
  if not exists (
    select 1 from public.slow_dating_posts as post
    where post.id = target and post.user_id = (select auth.uid())
  ) then
    return null;
  end if;
  select coalesce(array_agg(image.path), '{}') into paths
  from public.slow_dating_post_images as image where image.post_id = target;
  delete from public.slow_dating_posts as post where post.id = target and post.user_id = (select auth.uid());
  return paths;
end;
$$;
revoke all on function public.slow_dating_delete_post(uuid) from public, anon, authenticated;
grant execute on function public.slow_dating_delete_post(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
