-- Direct owner approval/activation must remain disabled now that
-- affiliate onboarding requires recorded phone/WhatsApp verification and a one-time token.
do $test$
begin
  if has_function_privilege('authenticated','public.affiliate_program_approve_application(uuid)','EXECUTE') then
    raise exception 'Authenticated users can still execute the retired public approval RPC.';
  end if;
  if has_function_privilege('authenticated','private.affiliate_program_approve_application(uuid)','EXECUTE') then
    raise exception 'Authenticated users can still execute the private approval routine.';
  end if;
  if has_function_privilege('authenticated','public.affiliate_program_activate_application(uuid,text,date)','EXECUTE') then
    raise exception 'Authenticated users can still execute the retired direct activation RPC.';
  end if;
end;
$test$;
