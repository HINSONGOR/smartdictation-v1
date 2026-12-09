-- Homework reminder as a phone / computer notification, even when the app is closed.
-- Run once in Supabase → SQL Editor, AFTER deploying the Edge Function "quick-service"
-- (supabase/functions/homework-push) and adding its secrets.
--
-- Before running: put the PUSH_CRON_SECRET value into vault.create_secret below (the first argument),
-- from secrets/push-keys.txt — the same value as the Edge Function secret.
--
-- How it works: every 30 minutes (on the hour and half hour) the database looks for devices whose reminder time has passed today,
-- counts that student's unticked homework (from the synced tasks), and asks "quick-service" (code: supabase/functions/homework-push) to send
-- a notification — again every 30 minutes until all is ticked, "no more today", or 10pm.
-- Runs inside the database (a count only: no AI, no tokens) — no service_role key is used.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- One row per device that turned the notification on.
create table if not exists public.push_subscriptions (
  endpoint     text        primary key,
  family_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh       text        not null,
  auth         text        not null,
  student_id   text        not null,
  remind_at    text        not null check (remind_at ~ '^([01][0-9]|2[0-3]):(00|30)$'),
  time_zone    text        not null default 'Asia/Hong_Kong',
  locale       text        not null default 'zh-HK',
  off_on       date,                    -- "no more today" on that day
  last_sent_at timestamptz,             -- then again every 30 minutes while homework is left
  updated_at   timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "family manages own push" on public.push_subscriptions;
create policy "family manages own push" on public.push_subscriptions
  for all to authenticated
  using (family_id = (select auth.uid()))
  with check (family_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- The secret the database shows the Edge Function (kept in Supabase Vault, not in this table).
select vault.create_secret('PASTE_PUSH_CRON_SECRET_HERE', 'push_cron_secret')
where not exists (select 1 from vault.secrets where name = 'push_cron_secret');

create or replace function public.send_homework_pushes() returns void
language plpgsql security definer set search_path = '' as $$
declare
  due jsonb;
begin
  with ready as (
    select s.endpoint, s.p256dh, s.auth, s.locale, s.family_id, s.student_id,
           (now() at time zone s.time_zone) as local_now
    from public.push_subscriptions s
  ), counted as (
    -- Half-hourly check: only a count in the database (no AI, no tokens).
    select r.*, (
      select count(*) from public.sync_records t
      where t.family_id = r.family_id
        and t.collection = 'tasks'
        and not t.deleted
        and t.data->>'studentId' = r.student_id
        and t.data->>'categoryId' = 'homework'
        and coalesce((t.data->>'done')::boolean, false) = false
        and t.data->'repeat' is null                              -- hidden template of a repeating task
        -- due today or tomorrow, or past its deadline (a missed day of a repeating task doesn't count)
        and (t.data->>'date' = to_char(r.local_now, 'YYYY-MM-DD')
             or (t.data->>'routineId' is null and t.data->>'date' <= to_char(r.local_now + interval '1 day', 'YYYY-MM-DD')))
    ) as n
    from ready r
    join public.push_subscriptions s on s.endpoint = r.endpoint
    where to_char(r.local_now, 'HH24:MI') >= s.remind_at          -- from the set time (e.g. 19:00)
      and to_char(r.local_now, 'HH24:MI') < '22:00'                -- quiet from 10pm (bedtime)
      and (s.last_sent_at is null or s.last_sent_at <= now() - interval '29 minutes')  -- every 30 minutes
      and s.off_on is distinct from r.local_now::date
  ), marked as (
    update public.push_subscriptions s
    set last_sent_at = now()
    from counted c
    where s.endpoint = c.endpoint and c.n > 0
    returning c.endpoint, c.p256dh, c.auth, c.locale, c.n
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth, 'locale', locale, 'count', n)), '[]'::jsonb)
  into due from marked;

  if jsonb_array_length(due) > 0 then
    perform net.http_post(
      url := 'https://fuxulzawnxzrlibntehn.supabase.co/functions/v1/quick-service',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
      ),
      body := jsonb_build_object('pushes', due)
    );
  end if;
end;
$$;

-- Only the scheduler may run it.
revoke all on function public.send_homework_pushes() from public, anon, authenticated;

select cron.schedule('homework-push', '0,30 * * * *', 'select public.send_homework_pushes()');
