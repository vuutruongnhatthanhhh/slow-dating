begin;

-- A text message can be edited once; a message with a photo can only be recalled, as in 0015.
-- Safe to run again: it only replaces the function.
-- Raises 42501 when the message is not this person's, 0A000 when it has a photo,
-- 55000 when it has already been edited, and P0002 when it no longer exists.
create or replace function public.slow_dating_edit_message(target uuid, message text)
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
  if existing.image_path is not null then
    raise exception 'Photo messages can only be recalled' using errcode = '0A000';
  end if;
  if existing.edited_at is not null then
    raise exception 'Messages can be edited once' using errcode = '55000';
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

notify pgrst, 'reload schema';
commit;
