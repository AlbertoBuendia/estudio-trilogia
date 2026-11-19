-- Reemplazar los correos por cuentas reales previamente registradas y confirmadas.
-- Ejecutar únicamente como operador de la base de datos. Nunca desde la aplicación.
insert into public.memberships(user_id,studio_id)
select id,'marcel' from auth.users where lower(email)=lower('REEMPLAZAR_CORREO_VERONICA') and email_confirmed_at is not null;
insert into public.memberships(user_id,studio_id)
select id,'gini' from auth.users where lower(email)=lower('REEMPLAZAR_CORREO_ANGIE') and email_confirmed_at is not null;
insert into public.memberships(user_id,studio_id)
select id,'azura' from auth.users where lower(email)=lower('REEMPLAZAR_CORREO_ANDREA') and email_confirmed_at is not null;
select m.studio_id, u.email from public.memberships m join auth.users u on u.id=m.user_id;
