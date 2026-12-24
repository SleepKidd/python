-- Apply once to a new Supabase Free project. Auth owns password storage.
create table public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint progress_object check (jsonb_typeof(data) = 'object'),
  constraint progress_size check (octet_length(data::text) <= 2100000)
);
alter table public.user_progress enable row level security;
revoke all on public.user_progress from anon, authenticated;
grant select, insert, update on public.user_progress to authenticated;
create policy "Read own progress" on public.user_progress for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "Create own progress" on public.user_progress for insert
  to authenticated with check ((select auth.uid()) = user_id and revision = 1);
create policy "Update own progress" on public.user_progress for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create function public.check_progress_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.revision <> old.revision + 1 then
    raise exception 'Invalid progress revision';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.check_progress_revision() from public, anon, authenticated;
create trigger progress_revision before update on public.user_progress
  for each row execute function public.check_progress_revision();
