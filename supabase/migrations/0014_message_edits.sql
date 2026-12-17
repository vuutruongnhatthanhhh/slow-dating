begin;

-- Senders can edit and recall their messages on the island. Edits keep the earlier wording,
-- which both people in the match can read. A recalled message keeps its place but loses its text, photo and history.
alter table public.slow_dating_messages
  add column edited_at timestamptz,
  add column recalled_at timestamptz,
  add column changed_at timestamptz;
-- The island asks for messages changed since its last look, so edits and recalls reach the other person.
update public.slow_dating_messages set changed_at = created_at;
alter table public.slow_dating_messages
  alter column changed_at set default clock_timestamp(),
  alter column changed_at set not null;
create index slow_dating_messages_match_changed on public.slow_dating_messages (match_id, changed_at);

alter table public.slow_dating_messages drop constraint if exists slow_dating_messages_body_check;
alter table public.slow_dating_messages add constraint slow_dating_messages_body_check
  check (length(body) <= 1000 and (recalled_at is not null or length(btrim(body)) > 0 or image_path is not null));

create table public.slow_dating_message_edits (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.slow_dating_messages (id) on delete cascade,
  -- The wording before this edit, and when it was replaced.
  body text not null,
  edited_at timestamptz not null default clock_timestamp()
);
create index slow_dating_message_edits_message on public.slow_dating_message_edits (message_id, edited_at);
alter table public.slow_dating_message_edits enable row level security;
revoke all on public.slow_dating_message_edits from public, anon, authenticated;

drop function if exists public.slow_dating_chat(uuid);
create function public.slow_dating_chat(target uuid)
returns table (
  id uuid, body text, mine boolean, created_at timestamptz, image_width integer, image_height integer,
  edited_at timestamptz, recalled boolean, changed_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select message.id, message.body, message.sender_id = (select auth.uid()), message.created_at,
    message.image_width, message.image_height, message.edited_at, message.recalled_at is not null, message.changed_at
  from public.slow_dating_messages as message
  join public.slow_dating_matches as matched on matched.id = message.match_id
  where message.match_id = target and (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

-- Raises 42501 when the message is not this person's, and P0002 when it no longer exists.
create function public.slow_dating_edit_message(target uuid, message text)
returns table (
  id uuid, body text, mine boolean, created_at timestamptz, image_width integer, image_height integer,
  edited_at timestamptz, recalled boolean, changed_at timestamptz
)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  existing public.slow_dating_messages;
  wording text := btrim(message);
begin
  select * into existing from public.slow_dating_messages as msg where msg.id = target for update;
  if not found then
    raise exception 'No such message' using errcode = 'P0002';
  end if;
  if existing.sender_id is distinct from (select auth.uid()) or existing.recalled_at is not null then
    raise exception 'Not your message' using errcode = '42501';
  end if;
  if wording is distinct from existing.body then
    insert into public.slow_dating_message_edits (message_id, body) values (target, existing.body);
    update public.slow_dating_messages as msg
    set body = wording, edited_at = clock_timestamp(), changed_at = clock_timestamp()
    where msg.id = target;
  end if;
  return query select * from public.slow_dating_chat(existing.match_id) as chat where chat.id = target;
end;
$$;

-- Returns the photo's storage path, if it had one, so the server can remove the file.
create function public.slow_dating_recall_message(target uuid)
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  existing public.slow_dating_messages;
begin
  select * into existing from public.slow_dating_messages as msg where msg.id = target for update;
  if not found then
    raise exception 'No such message' using errcode = 'P0002';
  end if;
  if existing.sender_id is distinct from (select auth.uid()) then
    raise exception 'Not your message' using errcode = '42501';
  end if;
  if existing.recalled_at is not null then
    return null;
  end if;
  delete from public.slow_dating_message_edits as edit where edit.message_id = target;
  update public.slow_dating_messages as msg
  set body = '', image_path = null, image_width = null, image_height = null,
    recalled_at = clock_timestamp(), changed_at = clock_timestamp()
  where msg.id = target;
  return existing.image_path;
end;
$$;

-- Earlier wordings of a message, oldest first, each with the time it was written.
create function public.slow_dating_message_history(target uuid)
returns table (body text, written_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select edit.body, coalesce(lag(edit.edited_at) over (order by edit.edited_at, edit.id), message.created_at)
  from public.slow_dating_message_edits as edit
  join public.slow_dating_messages as message on message.id = edit.message_id
  join public.slow_dating_matches as matched on matched.id = message.match_id
  where edit.message_id = target and (select auth.uid()) in (matched.user_low, matched.user_high)
  order by edit.edited_at, edit.id;
$$;

-- The match list shows "recalled" rather than an empty last message.
drop function if exists public.slow_dating_my_matches();
create function public.slow_dating_my_matches()
returns table (
  id uuid, name text, gender text, avatar_path text, created_at timestamptz,
  last_body text, last_mine boolean, last_at timestamptz, last_recalled boolean
)
language sql stable security definer set search_path = ''
as $$
  select matched.id, coalesce(partner.display_name, 'Người xa lạ'), partner.gender, partner.avatar_path,
    matched.created_at, last.body, last.sender_id = (select auth.uid()), last.created_at, last.recalled_at is not null
  from public.slow_dating_matches as matched
  join public.profiles as partner on partner.id = case
    when matched.user_low = (select auth.uid()) then matched.user_high else matched.user_low end
  left join lateral (
    select message.body, message.sender_id, message.created_at, message.recalled_at
    from public.slow_dating_messages as message
    where message.match_id = matched.id
    order by message.created_at desc, message.id desc
    limit 1
  ) as last on true
  where (select auth.uid()) in (matched.user_low, matched.user_high);
$$;

revoke all on function public.slow_dating_chat(uuid), public.slow_dating_edit_message(uuid, text),
  public.slow_dating_recall_message(uuid), public.slow_dating_message_history(uuid), public.slow_dating_my_matches()
  from public, anon, authenticated;
grant execute on function public.slow_dating_chat(uuid), public.slow_dating_edit_message(uuid, text),
  public.slow_dating_recall_message(uuid), public.slow_dating_message_history(uuid), public.slow_dating_my_matches()
  to authenticated;

notify pgrst, 'reload schema';
commit;
