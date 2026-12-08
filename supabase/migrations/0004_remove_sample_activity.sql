begin;

-- The original sample letters used these IDs and lived in the app source.
delete from public.slow_dating_reactions
where post_id is null and letter_id ~ '^(male|female)-([1-9]|1[0-8])$';

delete from public.slow_dating_comments
where post_id is null and letter_id ~ '^(male|female)-([1-9]|1[0-8])$';

-- Each new interaction now requires an existing post via the foreign key from 0003.
alter table public.slow_dating_reactions
  alter column post_id set not null,
  drop constraint if exists slow_dating_reactions_letter_id_check;

alter table public.slow_dating_comments
  alter column post_id set not null,
  drop constraint if exists slow_dating_comments_letter_id_check;

commit;
