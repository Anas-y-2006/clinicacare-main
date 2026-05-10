
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.sync_slot_on_appointment() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
-- has_role is intentionally callable by authenticated for use in RLS policies
revoke execute on function public.has_role(uuid, app_role) from public, anon;
