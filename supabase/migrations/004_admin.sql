-- Panel de administración: roles y estado de cada usuario, configuración de la aplicación,
-- registro de auditoría, coste del chat y moderación de episodios.
-- Como el resto del esquema: RLS activado sin políticas; solo el servidor (service_role) accede.

-- Perfil de cada usuario. Si un usuario no tiene fila, vale lo de por defecto (rol 'user').
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'auditor', 'admin')),
  blocked boolean not null default false,
  blocked_reason text check (char_length(blocked_reason) <= 300),
  blocked_at timestamptz,
  -- Cupos propios (null = los generales de la configuración).
  episodes_per_day integer check (episodes_per_day between 0 and 1000),
  chat_per_day integer check (chat_per_day between 0 and 10000),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role) where role <> 'user';

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Configuración editable desde el panel. Una fila por bloque; hoy solo 'app' (un documento
-- JSON que la aplicación valida con zod y completa con los valores por defecto).
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

-- Registro de auditoría: quién hizo qué desde el panel y cuándo. Solo se inserta, nunca se edita.
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text not null,
  action text not null,
  target_type text not null check (target_type in ('episode', 'user', 'settings', 'system')),
  target_id text,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
create index if not exists audit_log_target_idx on public.audit_log (target_type, target_id, created_at desc);

-- Coste del chat: cada pregunta guarda a qué episodio iba y los tokens que gastó.
alter table public.usage_events add column if not exists episode_id uuid references public.episodes (id) on delete set null;
alter table public.usage_events add column if not exists meta jsonb;
create index if not exists usage_events_created_idx on public.usage_events (created_at desc);

-- Moderación: un episodio oculto no aparece en la galería ni se puede abrir por su enlace.
alter table public.episodes add column if not exists hidden boolean not null default false;

-- Actividad diaria de los últimos N días (hora de Madrid) para las gráficas del panel.
create or replace function public.admin_daily_activity(p_days integer default 30)
returns table (day date, episodes integer, ready integer, failed integer, chats integer, signups integer)
language sql stable security definer set search_path = public, auth as $$
  with bounds as (
    select (now() at time zone 'Europe/Madrid')::date as today, least(greatest(p_days, 1), 365) as n
  ),
  days as (
    select generate_series(b.today - (b.n - 1), b.today, interval '1 day')::date as day from bounds b
  ),
  eps as (
    select (created_at at time zone 'Europe/Madrid')::date as day, status from public.episodes
  )
  select
    d.day,
    (select count(*) from eps where eps.day = d.day)::integer,
    (select count(*) from eps where eps.day = d.day and eps.status = 'ready')::integer,
    (select count(*) from eps where eps.day = d.day and eps.status = 'failed')::integer,
    (select count(*) from public.usage_events u
      where u.kind = 'chat' and (u.created_at at time zone 'Europe/Madrid')::date = d.day)::integer,
    (select count(*) from auth.users au where (au.created_at at time zone 'Europe/Madrid')::date = d.day)::integer
  from days d
  order by d.day;
$$;

alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_log enable row level security;

grant select, insert, update, delete on public.profiles, public.app_settings to service_role;
grant select, insert on public.audit_log to service_role;
grant usage on sequence public.audit_log_id_seq to service_role;
grant execute on function public.admin_daily_activity(integer) to service_role;

revoke all on public.profiles, public.app_settings, public.audit_log from anon, authenticated;
revoke execute on function public.admin_daily_activity(integer) from public, anon, authenticated;
