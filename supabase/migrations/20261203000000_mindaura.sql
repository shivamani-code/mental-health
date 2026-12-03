-- Install on a fresh project. Existing live databases require a separately reviewed migration.
create schema private;
revoke all on schema private from public, anon, authenticated;

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role = 'admin')
);
create function public.is_admin() returns boolean language sql stable security definer
set search_path = '' as $$
  select exists(select 1 from public.user_roles where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
alter table public.user_roles enable row level security;
revoke all on public.user_roles from public, anon, authenticated;

create table public.preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  ai_consent_version text check (char_length(ai_consent_version) <= 32),
  save_chats boolean not null default false,
  wellness_consent boolean not null default false,
  persona text not null default 'therapist' check (char_length(persona) <= 32),
  language text not null default 'auto' check (char_length(language) <= 32),
  reminder_time text check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  messages jsonb not null default '[]'::jsonb
    check (jsonb_typeof(messages) = 'array' and octet_length(messages::text) <= 300000),
  updated_at timestamptz not null default now()
);
create index conversations_owner_updated on public.conversations(user_id, updated_at desc, id);
create table public.checkins (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null check (day between date '1900-01-01' and date '2200-12-31'),
  mood smallint not null check (mood between 1 and 10),
  stress smallint not null check (stress between 1 and 10),
  energy smallint not null check (energy between 1 and 10),
  sleep_hours numeric(3,1) check (sleep_hours between 0 and 24),
  notes text not null default '' check (char_length(notes) <= 500),
  primary key (user_id, day)
);

do $$
declare t text;
begin
  foreach t in array array['preferences', 'conversations', 'checkins'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
create policy save_with_consent on public.conversations as restrictive for insert to authenticated
  with check (exists(select 1 from public.preferences p where p.user_id = (select auth.uid()) and p.save_chats and p.ai_consent_version = '2026-12-03'));
create policy update_with_consent on public.conversations as restrictive for update to authenticated
  using (true) with check (exists(select 1 from public.preferences p where p.user_id = (select auth.uid()) and p.save_chats and p.ai_consent_version = '2026-12-03'));
create policy checkin_consent on public.checkins as restrictive for insert to authenticated
  with check (exists(select 1 from public.preferences p where p.user_id = (select auth.uid()) and p.wellness_consent));
create policy checkin_update_consent on public.checkins as restrictive for update to authenticated
  using (true) with check (exists(select 1 from public.preferences p where p.user_id = (select auth.uid()) and p.wellness_consent));

create table private.usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  used_at timestamptz not null default clock_timestamp()
);
create index usage_owner_feature_time on private.usage(user_id, feature, used_at);
create index usage_time on private.usage(used_at);
create function private.claim_usage(actor uuid, feature_name text, per_minute integer, per_day integer)
returns boolean language plpgsql set search_path = '' as $$
declare count_minute int; count_day int; current_timepoint timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || feature_name, 0));
  current_timepoint := clock_timestamp();
  delete from private.usage
    where user_id = actor and feature = feature_name and used_at <= current_timepoint - interval '24 hours';
  select count(*), count(*) filter (where used_at > current_timepoint - interval '1 minute')
  into count_day, count_minute from private.usage where user_id = actor and feature = feature_name;
  if count_day >= per_day or count_minute >= per_minute then return false; end if;
  insert into private.usage(user_id, feature, used_at) values (actor, feature_name, current_timepoint);
  return true;
end $$;

create function public.claim_ai_request() returns boolean language plpgsql security definer
set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists (
    select 1 from public.preferences where user_id = actor and ai_consent_version = '2026-12-03'
  ) then return false; end if;
  return private.claim_usage(actor, 'ai', 4, 30);
end $$;
revoke all on function public.claim_ai_request() from public, anon;
grant execute on function public.claim_ai_request() to authenticated;

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  subject text not null check (char_length(trim(subject)) between 3 and 100),
  message text not null check (char_length(trim(message)) between 10 and 2000),
  read boolean not null default false
);
create index contact_messages_created on public.contact_messages(created_at desc, id);
create index contact_messages_owner on public.contact_messages(user_id);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;
grant select on public.contact_messages to authenticated;
create policy contact_read on public.contact_messages for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create function public.submit_contact(topic text, body text) returns boolean language plpgsql security definer
set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not private.claim_usage(actor, 'contact', 1, 5) then return false; end if;
  insert into public.contact_messages(user_id, subject, message) values (actor, trim(topic), trim(body));
  return true;
end $$;
revoke all on function public.submit_contact(text,text) from public, anon;
grant execute on function public.submit_contact(text,text) to authenticated;

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_id uuid not null,
  created_at timestamptz not null default now()
);
create index audit_events_created on public.audit_events(created_at desc);
alter table public.audit_events enable row level security;
revoke all on public.audit_events from public, anon, authenticated;
grant select on public.audit_events to authenticated;
create policy audit_admin on public.audit_events for select to authenticated using ((select public.is_admin()));

create function public.manage_contact(target uuid, operation text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then return false; end if;
  if operation = 'delete' then delete from public.contact_messages where id = target;
  elsif operation in ('read', 'unread') then
    update public.contact_messages set read = (operation = 'read') where id = target and read <> (operation = 'read');
  else return false;
  end if;
  if not found then return false; end if;
  insert into public.audit_events(actor_id, action, target_id) values (auth.uid(), 'contact.' || operation, target);
  return true;
end $$;
revoke all on function public.manage_contact(uuid,text) from public, anon;
grant execute on function public.manage_contact(uuid,text) to authenticated;
