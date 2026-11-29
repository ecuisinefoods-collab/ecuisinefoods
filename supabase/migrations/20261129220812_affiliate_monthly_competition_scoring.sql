-- Fixed monthly affiliate competition scoring.
-- Each verified engagement earns 1 point, each successful customer referral earns 1 point,
-- and each approved, fully paid affiliate sale earns 3 points.
begin;
update public.affiliate_program_portal_settings
set points_config = jsonb_build_object(
  'social_media_engagement', 1,
  'whatsapp_status', 1,
  'affiliate_group_participation', 1,
  'referral', 1,
  'sale', 3
),
updated_at = now()
where id = 'default';
commit;