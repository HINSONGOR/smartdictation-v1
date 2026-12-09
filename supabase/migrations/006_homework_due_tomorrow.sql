-- Homework reminder: also count homework due TOMORROW (homework with a later deadline now stays on
-- today's list until ticked; the reminder only rings for what is due by tomorrow, or late).
-- Run once in Supabase → SQL Editor (after 005). Contains no secrets.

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
