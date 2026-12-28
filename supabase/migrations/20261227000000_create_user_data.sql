create table if not exists public.user_data (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (
    key in (
      'subjects',
      'flashcards',
      'questions',
      'attempts',
      'notes',
      'note_folders',
      'exams',
      'pomodoro_logs',
      'agenda_items'
    )
  ),
  value jsonb not null check (jsonb_typeof(value) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

revoke all on public.user_data from public, anon;
grant select, insert, update, delete on public.user_data to authenticated;

create policy "Users can read their own study data"
  on public.user_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own study data"
  on public.user_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own study data"
  on public.user_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own study data"
  on public.user_data for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_user_data_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_user_data_updated_at() from public, anon, authenticated;
grant execute on function public.set_user_data_updated_at() to authenticated;

drop trigger if exists user_data_updated_at on public.user_data;
create trigger user_data_updated_at
  before update on public.user_data
  for each row execute function public.set_user_data_updated_at();

alter table public.user_data replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'user_data'
    ) then
    alter publication supabase_realtime add table public.user_data;
  end if;
end;
$$;

create or replace function public.replace_my_user_data(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Payload must be a JSON object' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_object_keys(payload) as item(key)
    where item.key not in (
      'subjects',
      'flashcards',
      'questions',
      'attempts',
      'notes',
      'note_folders',
      'exams',
      'pomodoro_logs',
      'agenda_items'
    )
  ) or exists (
    select 1
    from jsonb_each(payload) as item(key, value)
    where jsonb_typeof(item.value) is distinct from 'array'
  ) then
    raise exception 'Payload contains unsupported data' using errcode = '22023';
  end if;

  delete from public.user_data
  where user_id = auth.uid()
    and key not in (select item.key from jsonb_each(payload) as item(key, value));

  insert into public.user_data (user_id, key, value)
  select auth.uid(), item.key, item.value
  from jsonb_each(payload) as item(key, value)
  on conflict (user_id, key)
  do update set value = excluded.value;
end;
$$;

revoke all on function public.replace_my_user_data(jsonb) from public, anon;
grant execute on function public.replace_my_user_data(jsonb) to authenticated;
