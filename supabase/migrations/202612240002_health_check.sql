-- A small real database query for availability monitoring. No user data access.
create or replace function public.kontur_health()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('ok', true, 'checked_at', pg_catalog.now());
$$;
revoke all on function public.kontur_health() from public;
grant execute on function public.kontur_health() to anon, authenticated;
comment on function public.kontur_health() is
  'Public availability probe. Returns only success and database time. No account or progress access.';
