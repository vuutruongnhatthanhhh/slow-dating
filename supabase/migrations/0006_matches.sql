begin;

-- Two people match once each has sent a connection request on a letter by the other.
create table public.slow_dating_matches (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_low < user_high),
  unique (user_low, user_high)
);
create index slow_dating_matches_high on public.slow_dating_matches (user_high);

create table public.slow_dating_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.slow_dating_matches (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index slow_dating_messages_match_time on public.slow_dating_messages (match_id, created_at, id);

-- Only the functions below read or write these tables.
alter table public.slow_dating_matches enable row level security;
alter table public.slow_dating_messages enable row level security;
revoke all on public.slow_dating_matches, public.slow_dating_messages from public, anon, authenticated;

create function slow_dating_private.match_on_connect()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  author uuid;
begin
  select post.user_id into author from public.slow_dating_posts as post where post.id = new.post_id;
  if author is null or author = new.user_id then
    return new;
  end if;
  -- When both people connect at the same moment, the second transaction waits here and then sees the first.
  perform pg_advisory_xact_lock(hashtextextended(least(author, new.user_id)::text || greatest(author, new.user_id)::text, 0));
  if exists (
    select 1 from public.slow_dating_reactions as reaction
    join public.slow_dating_posts as post on post.id = reaction.post_id
    where reaction.user_id = author and reaction.connected and post.user_id = new.user_id
  ) then
    insert into public.slow_dating_matches (user_low, user_high)
    values (least(author, new.user_id), greatest(author, new.user_id))
    on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function slow_dating_private.match_on_connect() from public, anon, authenticated;

create trigger slow_dating_match_on_connect
after insert or update of connected on public.slow_dating_reactions
for each row when (new.connected) execute function slow_dating_private.match_on_connect();

-- Pairs who already connected with each other before this migration.
insert into public.slow_dating_matches (user_low, user_high)
select distinct least(mine.user_id, theirs.user_id), greatest(mine.user_id, theirs.user_id)
from public.slow_dating_reactions as mine
join public.slow_dating_posts as their_post on their_post.id = mine.post_id
join public.slow_dating_reactions as theirs on theirs.user_id = their_post.user_id and theirs.connected
join public.slow_dating_posts as my_post on my_post.id = theirs.post_id and my_post.user_id = mine.user_id
where mine.connected and mine.user_id <> their_post.user_id
on conflict do nothing;

-- The partner's name and avatar are only shared once both people have matched.
create function public.slow_dating_my_matches()
returns table (
  id uuid, name text, gender text, avatar_path text, created_at timestamptz,
  last_body text, last_mine boolean, last_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select matched.id, coalesce(partner.display_name, 'Người xa lạ'), partner.gender, partner.avatar_path,
    matched.created_at, last.body, last.sender_id = (select auth.uid()), last.created_at
  from public.slow_dating_matches as matched
  join public.profiles as partner on partner.id = case
    when matched.user_low = (select auth.uid()) then matched.user_high else matched.user_low end
  left join lateral (
    select message.body, message.sender_id, message.created_at
    from public.slow_dating_messages as message
    where message.match_id = matched.id
    order by message.created_at desc, message.id desc
    limit 1
  ) as last on true
  where (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

create function public.slow_dating_post_match(target uuid)
returns table (id uuid)
language sql stable security definer set search_path = ''
as $$
  select matched.id
  from public.slow_dating_posts as post
  join public.slow_dating_matches as matched
    on matched.user_low = least(post.user_id, (select auth.uid()))
    and matched.user_high = greatest(post.user_id, (select auth.uid()))
  where post.id = target;
$$;

create function public.slow_dating_match_messages(target uuid)
returns table (id uuid, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select message.id, message.body, message.sender_id = (select auth.uid()), message.created_at
  from public.slow_dating_messages as message
  join public.slow_dating_matches as matched on matched.id = message.match_id
  where message.match_id = target and (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

create function public.slow_dating_send_message(target uuid, message text)
returns table (id uuid, body text, mine boolean, created_at timestamptz)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.slow_dating_matches as matched
    where matched.id = target and (select auth.uid()) in (matched.user_low, matched.user_high)
  ) then
    raise exception 'Not part of this match' using errcode = '42501';
  end if;
  return query
  insert into public.slow_dating_messages as sent (match_id, sender_id, body)
  values (target, (select auth.uid()), btrim(message))
  returning sent.id, sent.body, true, sent.created_at;
end;
$$;

revoke all on function public.slow_dating_my_matches(), public.slow_dating_post_match(uuid),
  public.slow_dating_match_messages(uuid), public.slow_dating_send_message(uuid, text)
  from public, anon, authenticated;
grant execute on function public.slow_dating_my_matches(), public.slow_dating_post_match(uuid),
  public.slow_dating_match_messages(uuid), public.slow_dating_send_message(uuid, text) to authenticated;

notify pgrst, 'reload schema';
commit;
