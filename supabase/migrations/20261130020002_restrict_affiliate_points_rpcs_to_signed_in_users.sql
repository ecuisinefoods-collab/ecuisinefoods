revoke execute on function public.get_affiliate_program_own_recruitment_referrals() from anon;
revoke execute on function public.get_affiliate_program_points_leaderboard(date) from anon;
revoke execute on function public.get_affiliate_program_manager_points_leaderboard(date) from anon;
grant execute on function public.get_affiliate_program_own_recruitment_referrals() to authenticated;
grant execute on function public.get_affiliate_program_points_leaderboard(date) to authenticated;
grant execute on function public.get_affiliate_program_manager_points_leaderboard(date) to authenticated;