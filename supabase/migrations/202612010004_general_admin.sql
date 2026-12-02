-- Estudio Trilogia: migracion incremental del administrador general.
-- No elimina citas, usuarios, pagos ni membresias.
BEGIN;
CREATE TABLE IF NOT EXISTS public.general_admins (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.general_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.general_admins FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_general_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.general_admins
        WHERE user_id = auth.uid()
    );
$function$;

CREATE OR REPLACE FUNCTION public.app_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid:=auth.uid(); own text:=public.my_studio(); general boolean:=public.is_general_admin(); profile jsonb; bookings jsonb;
begin
 if uid is null then raise exception 'Inicia sesión.'; end if;
 select jsonb_build_object('id',p.id,'name',p.name,'phone',p.phone,'email',u.email,'studioId',own,'isGeneralAdmin',general) into profile from public.profiles p join auth.users u on u.id=p.id where p.id=uid;
 select coalesce(jsonb_agg(public.appointment_json(a)),'[]') into bookings from public.appointments a where a.customer_id=uid or own is not null or general;
 if own is null and not general then
 bookings:= bookings || coalesce((select jsonb_agg(jsonb_build_object('id','busy-'||b.id,'studioId',b.studio_id,'date',to_char(b.day,'YYYY-MM-DD'),'start',b.start_min,'minutes',b.minutes,'status','confirmed','userId','','name','','serviceId','','serviceName','','notes','','createdAt','')) from public.availability b where not exists(select 1 from public.appointments a where a.customer_id=uid and a.studio_id=b.studio_id and a.day=b.day and a.start_min=b.start_min and a.status in ('pending','confirmed','completed'))),'[]');
 end if;
 return jsonb_build_object('profile',profile,'studios',coalesce((select jsonb_agg(data) from public.studios),'[]'),'appointments',bookings,
 'notices',coalesce((select jsonb_agg(jsonb_build_object('id',id,'recipient',coalesce(recipient_user::text,recipient_studio),'message',message,'createdAt',created_at,'read',is_read)) from public.notices where recipient_user=uid or recipient_studio=own or (general and recipient_studio is not null)),'[]'),
 'payments',coalesce((select jsonb_agg(jsonb_build_object('id',id,'studioId',studio_id,'appointmentId',appointment_id,'amount',amount,'method',method,'createdAt',created_at)) from public.payments where studio_id=own or general),'[]'));
end $function$;

CREATE OR REPLACE FUNCTION public.app_command(action text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid:=auth.uid(); own text:=public.my_studio(); general boolean:=public.is_general_admin(); sid text; doc jsonb; svc jsonb; d date; st integer; dur integer; a public.appointments; op text; result jsonb:='{}'; pname text; pphone text; pending boolean; target_customer uuid; amt numeric; notice_text text;
begin
 if uid is null then raise exception 'Inicia sesión.'; end if;
 if octet_length(payload::text)>2000000 then raise exception 'Solicitud demasiado grande.'; end if;
 if action='profile' then
 if length(trim(coalesce(payload->>'name','')))=0 or length(payload->>'name')>80 or coalesce(payload->>'phone','') !~ '^([+0-9 ()-]{7,20})?$' then raise exception 'Datos de perfil inválidos.'; end if;
 update public.profiles set name=trim(payload->>'name'),phone=coalesce(payload->>'phone','') where id=uid;
 elsif action='studio' then
 sid:=payload->>'id'; if not general and (own is null or own is distinct from sid) then raise exception 'Solo puedes editar tu estudio.'; end if;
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
 if own is not null or general then
 pname:=trim(payload->>'name'); pphone:=payload->>'phone'; target_customer:=null;
 if coalesce(pname,'')='' or length(pname)>80 or coalesce(pphone,'') !~ '^[+0-9 ()-]{7,20}$' then raise exception 'Nombre y teléfono requeridos.'; end if;
 else select name,phone into pname,pphone from public.profiles where id=uid; target_customer:=uid; end if;
 pending:=not general and own is not null and own<>sid;
 insert into public.appointments(studio_id,customer_id,created_by,day,start_min,minutes,status,data) values(sid,target_customer,uid,d,st,dur,case when pending then 'pending' else 'confirmed' end,jsonb_build_object('name',pname,'phone',pphone,'serviceId',svc->>'id','serviceName',svc->>'name','price',coalesce((svc->>'price')::numeric,0),'notes',left(coalesce(payload->>'notes',''),500),'requestedByStudio',case when general then null else own end,'createdAt',now())) returning * into a;
 insert into public.notices(recipient_studio,message) values(sid,case when pending then 'Solicitud pendiente de aceptación' else 'Nueva cita' end || ': '||pname||', '||d||' a las '||to_char(time '00:00'+st*interval '1 minute','HH24:MI'));
 result:=public.appointment_json(a);
 elsif action='appointment' then
 select studio_id into sid from public.appointments where id=(payload->>'id')::uuid;
 if sid is null then raise exception 'Cita no encontrada.'; end if;
 perform pg_advisory_xact_lock(hashtext(sid));
 select * into a from public.appointments where id=(payload->>'id')::uuid for update;
 op:=payload->>'operation';
 if not general and own is distinct from sid and not coalesce((own is null and a.customer_id=uid and op='cancel'),false) then raise exception 'No puedes modificar citas de otro estudio.'; end if;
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
 if a.id is null or (not general and (own is null or own is distinct from a.studio_id)) or a.status<>'completed' then raise exception 'Solo puedes cobrar citas atendidas de tu estudio.'; end if;
 amt:=(payload->>'amount')::numeric;
 if amt is null or amt<=0 or amt>10000 then raise exception 'Importe inválido.'; end if;
 insert into public.payments(studio_id,appointment_id,amount,method) values(a.studio_id,a.id,amt,payload->>'method');
 elsif action='notice' then
 update public.notices set is_read=true where id=(payload->>'id')::uuid and (recipient_user=uid or recipient_studio=own or (general and recipient_studio is not null));
 else raise exception 'Acción desconocida.'; end if;
 insert into public.audit_events(actor,action,entity_id) values(uid,action,coalesce(a.id::text,sid));
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.complete_and_charge(appointment_id uuid, charged_amount numeric, payment_method text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
 if auth.uid() is null or (public.my_studio() is null and not public.is_general_admin()) then raise exception 'Acceso de administradora requerido.'; end if;
 if charged_amount is null or charged_amount <= 0 or charged_amount > 10000 or charged_amount <> round(charged_amount,2) or payment_method is null or payment_method not in ('Efectivo','Transferencia','Tarjeta') then
 raise exception 'Indica el valor cobrado (mayor que cero, máximo dos decimales) y el medio de pago.';
 end if;
 perform public.app_command('appointment',jsonb_build_object('id',appointment_id,'operation','complete'));
 perform public.app_command('payment',jsonb_build_object('appointmentId',appointment_id,'amount',charged_amount,'method',payment_method));
 return jsonb_build_object('saved',true);
end $function$;

ALTER POLICY appointment_read ON public.appointments USING
 (customer_id=auth.uid() OR public.my_studio() IS NOT NULL OR public.is_general_admin());
ALTER POLICY notice_read ON public.notices USING
 (recipient_user=auth.uid() OR recipient_studio=public.my_studio() OR (public.is_general_admin() AND recipient_studio IS NOT NULL));
ALTER POLICY payment_read ON public.payments USING
 (studio_id=public.my_studio() OR public.is_general_admin());
ALTER POLICY studio_image_insert ON storage.objects WITH CHECK
 (bucket_id='studio-images' AND ((storage.foldername(name))[1]=public.my_studio() OR (public.is_general_admin() AND (storage.foldername(name))[1] IN ('marcel','gini','azura'))));
ALTER POLICY studio_image_delete ON storage.objects USING
 (bucket_id='studio-images' AND ((storage.foldername(name))[1]=public.my_studio() OR (public.is_general_admin() AND (storage.foldername(name))[1] IN ('marcel','gini','azura'))));
REVOKE ALL ON FUNCTION public.is_general_admin(), public.app_snapshot(), public.app_command(text,jsonb), public.complete_and_charge(uuid,numeric,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_general_admin(), public.app_snapshot(), public.app_command(text,jsonb), public.complete_and_charge(uuid,numeric,text) TO authenticated;
COMMIT;
