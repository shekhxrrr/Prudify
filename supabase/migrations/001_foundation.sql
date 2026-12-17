-- Run once on a new Supabase project. No browser grants or public RLS policies.
begin;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  catalogue_checked date not null,
  engine_version text not null check (length(engine_version) between 1 and 48),
  current_micros bigint not null check (current_micros >= 0),
  optimized_micros bigint not null check (optimized_micros between 0 and current_micros)
);
create table public.report_lines (
  report_id uuid not null references public.reports on delete cascade,
  ordinal integer not null check (ordinal >= 0),
  model_id text not null check (length(model_id) between 1 and 120),
  requests bigint not null check (requests > 0),
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  task text not null check (task in ('chat','classification','summary','code','rag','agent')),
  quality text not null check (quality in ('frontier','general','cheapest')),
  prefix_bps integer not null check (prefix_bps between 0 and 10000),
  delay_bps integer not null check (delay_bps between 0 and 10000),
  current_micros bigint not null check (current_micros >= 0),
  optimized_micros bigint not null check (optimized_micros between 0 and current_micros),
  -- Future engine's validated structured output. Never expose this column directly.
  calculation jsonb not null check (jsonb_typeof(calculation) = 'object'),
  primary key(report_id, ordinal)
);
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports on delete cascade,
  email text not null check (length(email) between 3 and 254 and position('@' in email)>1),
  company text check (length(company)<=160),
  job_role text check (length(job_role)<=100),
  spend_band text check (length(spend_band)<=64),
  price_alert_consent_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index leads_per_report on public.leads(report_id,lower(email));

create table public.request_windows (
  scope text not null check (scope in ('lead','intake')),
  ip_digest text not null check (ip_digest ~ '^[a-f0-9]{64}$'),
  bucket timestamptz not null,
  hits integer not null check (hits > 0),
  primary key(scope,ip_digest,bucket)
);
create index window_expiry on public.request_windows(bucket);
create table public.llm_days (
  day_utc date primary key,
  allocated bigint not null check (allocated between 0 and 5000000)
);
create table public.llm_reservations (
  id uuid primary key default gen_random_uuid(),
  day_utc date not null references public.llm_days,
  maximum bigint not null check (maximum between 1 and 5000000),
  actual bigint check (actual between 0 and maximum)
);
create index reservations_day on public.llm_reservations(day_utc);
alter table public.reports enable row level security;
alter table public.report_lines enable row level security;
alter table public.leads enable row level security;
alter table public.request_windows enable row level security;
alter table public.llm_days enable row level security;
alter table public.llm_reservations enable row level security;

-- Explicit revocations also handle Supabase default privileges.
revoke all on public.reports, public.report_lines, public.leads, public.request_windows,
 public.llm_days, public.llm_reservations from public, anon, authenticated, service_role;
grant select,insert on public.reports,public.report_lines to service_role;
grant select,insert,update on public.leads to service_role;

-- Each call uses the database clock. Row locks serialize contending requests.
create function public.take_request(p_scope text,p_digest text,p_limit int)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_limit is null or p_limit < 1 then return false; end if;
  insert into public.request_windows as w(scope,ip_digest,bucket,hits)
  values(p_scope,p_digest,date_trunc('minute',statement_timestamp()),1)
  on conflict(scope,ip_digest,bucket) do update set hits=w.hits+1
  where w.hits < p_limit;
  return found;
end $$;

-- All costs in micro-USD. A null result means "do not call the provider".
create function public.reserve_llm(p_maximum bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  d date := (statement_timestamp() at time zone 'UTC')::date;
  reservation uuid;
begin
  if p_maximum is null or p_maximum not between 1 and 5000000 then return null; end if;
  insert into public.llm_days as b(day_utc,allocated) values(d,p_maximum)
  on conflict(day_utc) do update set allocated=b.allocated+p_maximum
  where b.allocated <= 5000000-p_maximum;
  if not found then return null; end if;
  insert into public.llm_reservations(day_utc,maximum) values(d,p_maximum) returning id into reservation;
  return reservation;
end $$;

-- Only settle when a trusted final usage record exists. Otherwise keep the full hold.
create function public.settle_llm(p_id uuid,p_actual bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare d date; refund bigint;
begin
  update public.llm_reservations set actual=p_actual
  where id=p_id and actual is null and p_actual between 0 and maximum
  returning day_utc,maximum-p_actual into d,refund;
  if not found then return false; end if;
  update public.llm_days set allocated=allocated-refund where day_utc=d;
  return true;
end $$;
revoke all on function public.take_request(text,text,int), public.reserve_llm(bigint),
 public.settle_llm(uuid,bigint) from public, anon, authenticated;
grant execute on function public.take_request(text,text,int), public.reserve_llm(bigint),
 public.settle_llm(uuid,bigint) to service_role;
commit;
