create table if not exists public.slow_dating_auth_mail_limits (
  bucket text primary key,
  expires_at timestamptz not null,
  requests integer not null default 1
);

alter table public.slow_dating_auth_mail_limits enable row level security;
revoke all on public.slow_dating_auth_mail_limits from public, anon, authenticated, service_role;

create or replace function public.slow_dating_take_auth_mail_slot(recipient text, purpose text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  now_at timestamptz := statement_timestamp();
  recipient_bucket text;
begin
  if recipient is null or length(recipient) > 254
     or purpose is null or purpose not in ('signup', 'recovery') then
    return false;
  end if;

  recipient_bucket := purpose || ':' || encode(sha256(convert_to(lower(recipient), 'UTF8')), 'hex');

  -- Admin-generated links skip the normal Auth mail send limits.
  insert into public.slow_dating_auth_mail_limits as limits (bucket, expires_at)
  values ('global', now_at + interval '1 hour')
  on conflict (bucket) do update
  set expires_at = case when limits.expires_at <= now_at then excluded.expires_at else limits.expires_at end,
      requests = case when limits.expires_at <= now_at then 1 else limits.requests + 1 end
  where limits.expires_at <= now_at or limits.requests < 120;

  if not found then return false; end if;

  insert into public.slow_dating_auth_mail_limits as limits (bucket, expires_at)
  values (recipient_bucket, now_at + interval '45 seconds')
  on conflict (bucket) do update set expires_at = excluded.expires_at
  where limits.expires_at <= now_at;

  if not found then
    raise exception using errcode = 'SD001';
  end if;

  delete from public.slow_dating_auth_mail_limits where expires_at < now_at - interval '1 hour';
  return true;
exception when sqlstate 'SD001' then
  -- A rejected recipient must not consume the global quota.
  return false;
end;
$$;

revoke all on function public.slow_dating_take_auth_mail_slot(text, text) from public, anon, authenticated;
grant execute on function public.slow_dating_take_auth_mail_slot(text, text) to service_role;

notify pgrst, 'reload schema';
