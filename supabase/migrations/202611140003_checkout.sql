-- Completing an appointment and charging are one database transaction.
create function public.complete_and_charge(appointment_id uuid, charged_amount numeric, payment_method text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or public.my_studio() is null then raise exception 'Acceso de administradora requerido.'; end if;
 if charged_amount is null or charged_amount <= 0 or charged_amount > 10000 or charged_amount <> round(charged_amount,2) or payment_method is null or payment_method not in ('Efectivo','Transferencia','Tarjeta') then
 raise exception 'Indica el valor cobrado (mayor que cero, máximo dos decimales) y el medio de pago.';
 end if;
 perform public.app_command('appointment',jsonb_build_object('id',appointment_id,'operation','complete'));
 perform public.app_command('payment',jsonb_build_object('appointmentId',appointment_id,'amount',charged_amount,'method',payment_method));
 return jsonb_build_object('saved',true);
end $$;
revoke all on function public.complete_and_charge(uuid,numeric,text) from public,anon,authenticated;
grant execute on function public.complete_and_charge(uuid,numeric,text) to authenticated;
