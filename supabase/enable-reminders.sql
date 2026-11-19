-- Run once as database operator in Supabase after enabling the pg_cron extension.
create extension if not exists pg_cron;
select cron.schedule('trilogia-appointment-reminders','*/15 * * * *','select public.enqueue_reminders();');
-- In-app notices only. This does not send WhatsApp, SMS, email, or native push.
