-- Internal reminders. Schedule using the optional enable-reminders.sql file.
alter table public.notices add column reminder_key text unique;
create function public.enqueue_reminders() returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare count_inserted integer;
begin
 insert into public.notices(recipient_user,recipient_studio,message,reminder_key)
 select customer_id,case when customer_id is null then studio_id else null end,
 'Recordatorio: '||(data->>'serviceName')||', '||day||' a las '||to_char(time '00:00'+start_min*interval '1 minute','HH24:MI')||'.',
 id::text||':'||day||':'||start_min
 from public.appointments where status='confirmed'
 and (day::timestamp+start_min*interval '1 minute') at time zone 'America/Guayaquil' > now()
 and (day::timestamp+start_min*interval '1 minute') at time zone 'America/Guayaquil' <= now()+interval '24 hours'
 on conflict(reminder_key) do nothing;
 get diagnostics count_inserted = row_count;
 return count_inserted;
end $$;
revoke all on function public.enqueue_reminders() from public, anon, authenticated;
