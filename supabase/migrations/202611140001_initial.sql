-- Estudio Trilogía. Run on a NEW Supabase project, then seed the catalog.
create extension if not exists btree_gist;
create table public.studios (id text primary key check (id in ('marcel','gini','azura')), data jsonb not null);
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, name text not null, phone text not null default '');
-- Only a trusted database operator assigns owners; clients cannot write memberships.
create table public.memberships (user_id uuid primary key references auth.users(id) on delete cascade, studio_id text not null unique references public.studios(id));
create table public.appointments (
 id uuid primary key default gen_random_uuid(), studio_id text not null references public.studios(id), customer_id uuid references auth.users(id), created_by uuid not null references auth.users(id),
 day date not null, start_min integer not null check(start_min >= 0 and start_min % 30 = 0), minutes integer not null check(minutes between 15 and 600),
 status text not null check(status in ('pending','confirmed','cancelled','rejected','completed')), data jsonb not null,
 check(start_min + minutes <= 1440),
 exclude using gist (studio_id with =, tsrange(day::timestamp + start_min * interval '1 minute', day::timestamp + (start_min + minutes) * interval '1 minute', '[)') with &&) where (status in ('pending','confirmed','completed'))
);
-- Public-to-authenticated occupancy contains no customer data or appointment identifiers.
create table public.availability (id uuid primary key default gen_random_uuid(), studio_id text not null references public.studios(id), day date not null, start_min integer not null, minutes integer not null);
create table public.notices (id uuid primary key default gen_random_uuid(), recipient_user uuid references auth.users(id), recipient_studio text references public.studios(id), message text not null, created_at timestamptz not null default now(), is_read boolean not null default false);
create table public.payments (id uuid primary key default gen_random_uuid(), studio_id text not null references public.studios(id), appointment_id uuid not null unique references public.appointments(id), amount numeric(12,2) not null check(amount > 0 and amount <= 10000), method text not null check(method in ('Efectivo','Transferencia','Tarjeta')), created_at timestamptz not null default now());
create table public.audit_events (id bigint generated always as identity primary key, actor uuid, action text not null, entity_id text, created_at timestamptz not null default now());
create index on public.appointments(customer_id, day);
create index on public.appointments(studio_id, day);
create index on public.notices(recipient_user, created_at);
create index on public.notices(recipient_studio, created_at);

create function public.my_studio() returns text language sql stable security definer set search_path = public, pg_temp as $$ select studio_id from public.memberships where user_id = auth.uid() $$;
create function public.handle_signup() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin insert into public.profiles(id,name,phone) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'name',''),'Cliente'),80),left(coalesce(new.raw_user_meta_data->>'phone',''),20)); return new; end $$;
create trigger signup after insert on auth.users for each row execute function public.handle_signup();

alter table public.studios enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.appointments enable row level security;
alter table public.availability enable row level security;
alter table public.notices enable row level security;
alter table public.payments enable row level security;
alter table public.audit_events enable row level security;
create policy catalog_read on public.studios for select to authenticated using (true);
create policy own_profile on public.profiles for select to authenticated using (id=auth.uid());
create policy own_membership on public.memberships for select to authenticated using (user_id=auth.uid());
create policy appointment_read on public.appointments for select to authenticated using (customer_id=auth.uid() or public.my_studio() is not null);
create policy occupancy_read on public.availability for select to authenticated using (true);
create policy notice_read on public.notices for select to authenticated using (recipient_user=auth.uid() or recipient_studio=public.my_studio());
create policy payment_read on public.payments for select to authenticated using (studio_id=public.my_studio());
revoke all on public.studios, public.profiles, public.memberships, public.appointments, public.availability, public.notices, public.payments, public.audit_events from anon, authenticated;
grant select on public.studios, public.profiles, public.memberships, public.appointments, public.availability, public.notices, public.payments to authenticated;

create function public.app_hours(doc jsonb, d date) returns jsonb language sql immutable as $$
 select coalesce(doc->'exceptions'->to_char(d,'YYYY-MM-DD'),doc->'hours'->extract(dow from d)::int::text,case when extract(dow from d)=0 then '[]'::jsonb else jsonb_build_array(jsonb_build_object('open',540,'close',coalesce((doc->>'close')::int,1080))) end)
$$;
create function public.can_book(sid text, d date, st integer, duration integer, except_id uuid default null) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
 select d is not null and st is not null and duration between 15 and 600 and st >= 0 and st % 30 = 0 and st+duration<=1440
 and (d::timestamp + st * interval '1 minute') at time zone 'America/Guayaquil' > now()
 and d <= (now() at time zone 'America/Guayaquil')::date + interval '2 years'
 and exists (select 1 from public.studios s, jsonb_array_elements(public.app_hours(s.data,d)) p where s.id=sid and st >= (p->>'open')::int and st+duration <= (p->>'close')::int)
 and not exists (select 1 from public.appointments a where a.studio_id=sid and a.day=d and a.id is distinct from except_id and a.status in ('pending','confirmed','completed') and st < a.start_min+a.minutes and st+duration>a.start_min)
$$;
create function public.appointment_json(a public.appointments) returns jsonb language sql stable as $$
 select a.data || jsonb_build_object('id',a.id,'studioId',a.studio_id,'userId',coalesce(a.customer_id::text,''),'createdBy',a.created_by,'date',to_char(a.day,'YYYY-MM-DD'),'start',a.start_min,'minutes',a.minutes,'status',a.status)
$$;
create function public.sync_occupancy() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
 delete from public.availability where studio_id=new.studio_id and day=new.day;
 insert into public.availability(studio_id,day,start_min,minutes) select studio_id,day,start_min,minutes from public.appointments where studio_id=new.studio_id and day=new.day and status in ('pending','confirmed','completed');
 if tg_op='UPDATE' and old.day<>new.day then
 delete from public.availability where studio_id=old.studio_id and day=old.day;
 insert into public.availability(studio_id,day,start_min,minutes) select studio_id,day,start_min,minutes from public.appointments where studio_id=old.studio_id and day=old.day and status in ('pending','confirmed','completed');
 end if; return new;
end $$;
create trigger occupancy after insert or update on public.appointments for each row execute function public.sync_occupancy();

create function public.app_snapshot() returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid:=auth.uid(); own text:=public.my_studio(); profile jsonb; bookings jsonb;
begin
 if uid is null then raise exception 'Inicia sesión.'; end if;
 select jsonb_build_object('id',p.id,'name',p.name,'phone',p.phone,'email',u.email,'studioId',own) into profile from public.profiles p join auth.users u on u.id=p.id where p.id=uid;
 select coalesce(jsonb_agg(public.appointment_json(a)),'[]') into bookings from public.appointments a where a.customer_id=uid or own is not null;
 if own is null then
 bookings:= bookings || coalesce((select jsonb_agg(jsonb_build_object('id','busy-'||b.id,'studioId',b.studio_id,'date',to_char(b.day,'YYYY-MM-DD'),'start',b.start_min,'minutes',b.minutes,'status','confirmed','userId','','name','','serviceId','','serviceName','','notes','','createdAt','')) from public.availability b where not exists(select 1 from public.appointments a where a.customer_id=uid and a.studio_id=b.studio_id and a.day=b.day and a.start_min=b.start_min and a.status in ('pending','confirmed','completed'))),'[]');
 end if;
 return jsonb_build_object('profile',profile,'studios',coalesce((select jsonb_agg(data) from public.studios),'[]'),'appointments',bookings,
 'notices',coalesce((select jsonb_agg(jsonb_build_object('id',id,'recipient',coalesce(recipient_user::text,recipient_studio),'message',message,'createdAt',created_at,'read',is_read)) from public.notices where recipient_user=uid or recipient_studio=own),'[]'),
 'payments',coalesce((select jsonb_agg(jsonb_build_object('id',id,'studioId',studio_id,'appointmentId',appointment_id,'amount',amount,'method',method,'createdAt',created_at)) from public.payments where studio_id=own),'[]'));
end $$;

create function public.validate_catalog(doc jsonb) returns void language plpgsql as $$
declare service jsonb; entry record; period jsonb; last_close integer; op integer; cl integer; key text; image text;
begin
 if length(trim(coalesce(doc->>'description','')))=0 or length(doc->>'description')>2000 or length(coalesce(doc->>'quote',''))>200 or coalesce(doc->>'whatsapp','') !~ '^([0-9]{8,15})?$' then raise exception 'Información del estudio inválida.'; end if;
 if jsonb_typeof(doc->'services')<>'array' or jsonb_array_length(doc->'services')>100 then raise exception 'Catálogo inválido.'; end if;
 for service in select value from jsonb_array_elements(doc->'services') loop
 if length(trim(coalesce(service->>'name','')))=0 or length(service->>'name')>120 or coalesce((service->>'minutes')::integer,0) not between 15 and 600 or coalesce((service->>'price')::numeric,0) not between 0 and 10000 or coalesce(service->>'id','')='' then raise exception 'Servicio inválido.'; end if;
 end loop;
 if (select count(*)<>count(distinct s->>'id') from jsonb_array_elements(doc->'services') s) then raise exception 'Identificadores de servicios duplicados.'; end if;
 for entry in select * from jsonb_each(coalesce(doc->'hours','{}')) union all select * from jsonb_each(coalesce(doc->'exceptions','{}')) loop
 key:=entry.key;
 if key !~ '^[0-6]$' and (key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or to_char(key::date,'YYYY-MM-DD')<>key) then raise exception 'Fecha o día inválido.'; end if;
 if jsonb_typeof(entry.value)<>'array' or jsonb_array_length(entry.value)>4 then raise exception 'Intervalos inválidos.'; end if;
 last_close:=0;
 for period in select value from jsonb_array_elements(entry.value) order by (value->>'open')::int loop
 op:=(period->>'open')::int; cl:=(period->>'close')::int;
 if op is null or cl is null or op<last_close or op<0 or cl>1440 or op>=cl then raise exception 'Horarios superpuestos o inválidos.'; end if; last_close:=cl;
 end loop;
 end loop;
 for image in select jsonb_array_elements_text(coalesce(doc->'gallery','[]') || coalesce(doc->'cover','[]') || coalesce(doc->'preview','[]')) union all select s->>'image' from jsonb_array_elements(doc->'services') s where coalesce(s->>'image','')<>'' loop
 if image !~ '^(/figma/[a-zA-Z0-9._-]+|https://[^[:space:]]+)$' then raise exception 'URL de imagen inválida.'; end if;
 end loop;
end $$;

create function public.app_command(action text, payload jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid:=auth.uid(); own text:=public.my_studio(); sid text; doc jsonb; svc jsonb; d date; st integer; dur integer; a public.appointments; op text; result jsonb:='{}'; pname text; pphone text; pending boolean; target_customer uuid; amt numeric; notice_text text;
begin
 if uid is null then raise exception 'Inicia sesión.'; end if;
 if octet_length(payload::text)>2000000 then raise exception 'Solicitud demasiado grande.'; end if;
 if action='profile' then
 if length(trim(coalesce(payload->>'name','')))=0 or length(payload->>'name')>80 or coalesce(payload->>'phone','') !~ '^([+0-9 ()-]{7,20})?$' then raise exception 'Datos de perfil inválidos.'; end if;
 update public.profiles set name=trim(payload->>'name'),phone=coalesce(payload->>'phone','') where id=uid;
 elsif action='studio' then
 sid:=payload->>'id'; if own is null or own is distinct from sid then raise exception 'Solo puedes editar tu estudio.'; end if;
 perform pg_advisory_xact_lock(hashtext(sid));
 select data into doc from public.studios where id=sid;
 doc:=doc || jsonb_build_object('description',payload->'description','quote',payload->'quote','whatsapp',coalesce(payload->'whatsapp','""'::jsonb),'services',payload->'services','gallery',payload->'gallery','preview',payload->'preview','cover',payload->'cover','hours',coalesce(payload->'hours','{}'),'exceptions',coalesce(payload->'exceptions','{}'));
 perform public.validate_catalog(doc);
 if exists(select 1 from public.appointments booked where booked.studio_id=sid and booked.status in ('pending','confirmed') and (booked.day::timestamp+booked.start_min*interval '1 minute') at time zone 'America/Guayaquil'>now() and not exists(select 1 from jsonb_array_elements(public.app_hours(doc,booked.day)) p where booked.start_min >= (p->>'open')::int and booked.start_min+booked.minutes <= (p->>'close')::int)) then raise exception 'Reprograma o cancela las citas que quedarían fuera del nuevo horario.'; end if;
 update public.studios set data=doc where id=sid;
 elsif action='reserve' then
 sid:=payload->>'studioId'; perform pg_advisory_xact_lock(hashtext(sid));
 select data into doc from public.studios where id=sid;
 select value into svc from jsonb_array_elements(doc->'services') where value->>'id'=payload->>'serviceId';
 if svc is null then raise exception 'Servicio no disponible.'; end if;
 d:=(payload->>'date')::date; st:=(payload->>'start')::int; dur:=(svc->>'minutes')::int;
 if not coalesce(public.can_book(sid,d,st,dur),false) then raise exception 'Horario no disponible.'; end if;
 if own is not null then
 pname:=trim(payload->>'name'); pphone:=payload->>'phone'; target_customer:=null;
 if coalesce(pname,'')='' or length(pname)>80 or coalesce(pphone,'') !~ '^[+0-9 ()-]{7,20}$' then raise exception 'Nombre y teléfono requeridos.'; end if;
 else select name,phone into pname,pphone from public.profiles where id=uid; target_customer:=uid; end if;
 pending:=own is not null and own<>sid;
 insert into public.appointments(studio_id,customer_id,created_by,day,start_min,minutes,status,data) values(sid,target_customer,uid,d,st,dur,case when pending then 'pending' else 'confirmed' end,jsonb_build_object('name',pname,'phone',pphone,'serviceId',svc->>'id','serviceName',svc->>'name','price',coalesce((svc->>'price')::numeric,0),'notes',left(coalesce(payload->>'notes',''),500),'requestedByStudio',own,'createdAt',now())) returning * into a;
 insert into public.notices(recipient_studio,message) values(sid,case when pending then 'Solicitud pendiente de aceptación' else 'Nueva cita' end || ': '||pname||', '||d||' a las '||to_char(time '00:00'+st*interval '1 minute','HH24:MI'));
 result:=public.appointment_json(a);
 elsif action='appointment' then
 select studio_id into sid from public.appointments where id=(payload->>'id')::uuid;
 if sid is null then raise exception 'Cita no encontrada.'; end if;
 perform pg_advisory_xact_lock(hashtext(sid));
 select * into a from public.appointments where id=(payload->>'id')::uuid for update;
 op:=payload->>'operation';
 if own is distinct from sid and not coalesce((own is null and a.customer_id=uid and op='cancel'),false) then raise exception 'No puedes modificar citas de otro estudio.'; end if;
 if a.status not in ('pending','confirmed') then raise exception 'La cita ya está cerrada.'; end if;
 if op in ('accept','reject') and a.status<>'pending' then raise exception 'Solicitud ya resuelta.'; end if;
 if op='move' then
 d:=(payload->>'date')::date; st:=(payload->>'start')::int;
 if not coalesce(public.can_book(sid,d,st,a.minutes,a.id),false) then raise exception 'Nuevo horario no disponible.'; end if;
 update public.appointments set day=d,start_min=st where id=a.id returning * into a;
 elsif op in ('accept','reject','cancel','complete') then
 if op='complete' and (a.status<>'confirmed' or (a.day::timestamp+a.start_min*interval '1 minute') at time zone 'America/Guayaquil'>now()) then raise exception 'La cita debe estar confirmada y haber comenzado.'; end if;
 update public.appointments set status=case op when 'accept' then 'confirmed' when 'reject' then 'rejected' when 'cancel' then 'cancelled' else 'completed' end where id=a.id returning * into a;
 else raise exception 'Operación no válida.'; end if;
 notice_text:=case op when 'accept' then 'Cita aceptada' when 'reject' then 'Cita rechazada' when 'cancel' then 'Cita cancelada' when 'move' then 'Cita reprogramada' else 'Cita atendida' end || ': '||(a.data->>'name');
 notice_text:=notice_text||', '||a.day||' a las '||to_char(time '00:00'+a.start_min*interval '1 minute','HH24:MI');
 insert into public.notices(recipient_studio,message) values(sid,notice_text);
 if a.customer_id is not null then insert into public.notices(recipient_user,message) values(a.customer_id,notice_text); end if;
 if a.data->>'requestedByStudio' is not null and a.data->>'requestedByStudio'<>sid then insert into public.notices(recipient_studio,message) values(a.data->>'requestedByStudio',notice_text); end if;
 elsif action='payment' then
 select * into a from public.appointments where id=(payload->>'appointmentId')::uuid for update;
 if own is null or own is distinct from a.studio_id or a.status<>'completed' then raise exception 'Solo puedes cobrar citas atendidas de tu estudio.'; end if;
 amt:=(payload->>'amount')::numeric;
 if amt is null or amt<=0 or amt>10000 then raise exception 'Importe inválido.'; end if;
 insert into public.payments(studio_id,appointment_id,amount,method) values(own,a.id,amt,payload->>'method');
 elsif action='notice' then
 update public.notices set is_read=true where id=(payload->>'id')::uuid and (recipient_user=uid or recipient_studio=own);
 else raise exception 'Acción desconocida.'; end if;
 insert into public.audit_events(actor,action,entity_id) values(uid,action,coalesce(a.id::text,sid));
 return result;
end $$;

-- Revoke implicit function execution, including all internal SECURITY DEFINER helpers.
revoke execute on function public.my_studio(), public.handle_signup(), public.app_hours(jsonb,date), public.can_book(text,date,integer,integer,uuid), public.appointment_json(public.appointments), public.sync_occupancy(), public.app_snapshot(), public.validate_catalog(jsonb), public.app_command(text,jsonb) from public, anon, authenticated;
grant execute on function public.my_studio(), public.app_snapshot(), public.app_command(text,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('studio-images','studio-images',true,8388608,array['image/jpeg','image/png','image/webp']);
create policy studio_image_insert on storage.objects for insert to authenticated with check(bucket_id='studio-images' and (storage.foldername(name))[1]=public.my_studio());
-- No upsert/update: image names are random, and replacing an image means uploading a new object.
create policy studio_image_delete on storage.objects for delete to authenticated using(bucket_id='studio-images' and (storage.foldername(name))[1]=public.my_studio());
create policy studio_image_read on storage.objects for select to authenticated using(bucket_id='studio-images');

alter publication supabase_realtime add table public.studios, public.appointments, public.availability, public.notices, public.payments;
