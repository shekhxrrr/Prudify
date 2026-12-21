-- Apply once after 001_foundation.sql. Existing records stay private and unchanged.
begin;
alter table public.reports add column snapshot jsonb check (jsonb_typeof(snapshot)='object');
alter table public.leads
  add column submission_id uuid unique,
  add column fingerprint text check (fingerprint ~ '^[a-f0-9]{64}$'),
  add column call_requested_at timestamptz,
  add column mail_status text check (mail_status in
    ('processing','limited','unavailable','failed','unconfirmed','accepted')),
  add constraint one_interest check (call_requested_at is null or price_alert_consent_at is null);

create table public.report_quotas (
  day_utc date not null,
  digest text not null check (length(digest) between 1 and 96),
  hits integer not null check (hits > 0),
  primary key(day_utc,digest)
);
alter table public.report_quotas enable row level security;
revoke all on public.report_quotas from public, anon, authenticated, service_role;

-- Owner-only helper. Counter updates and the write share a transaction.
create function public.report_slot(k text, maximum int)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.report_quotas as q(day_utc,digest,hits)
  values((statement_timestamp() at time zone 'UTC')::date,k,1)
  on conflict(day_utc,digest) do update set hits=q.hits+1 where q.hits < maximum;
  return found;
end $$;
revoke all on function public.report_slot(text,int) from public, anon, authenticated, service_role;

create function public.save_report(p_snapshot jsonb,p_contact jsonb,p_key uuid,
  p_fingerprint text,p_recipient text,p_ip text,p_send boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  prev public.leads%rowtype;
  r jsonb := p_snapshot->'report';
  rid uuid;
  choice text := p_contact->>'interest';
  state text := 'unavailable';
begin
  if p_key is null or p_fingerprint is null or p_recipient is null or p_ip is null
    or p_snapshot->>'format' is distinct from '1'
    or coalesce(jsonb_array_length(r->'lines'),0) not between 1 and 100
    or choice is null or choice not in ('report','prices','call')
    or (choice='prices' and r->>'savingsBand' not in ('under-50','already-efficient'))
    or (choice='call' and r->>'savingsBand'<>'over-1000')
  then raise exception 'Invalid submission'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into prev from public.leads where submission_id=p_key;
  if found then
    if prev.fingerprint is distinct from p_fingerprint then
      return jsonb_build_object('code','conflict');
    end if;
    return jsonb_build_object('id',prev.report_id,'mail',prev.mail_status,'fresh',false);
  end if;
  if not public.report_slot('save/'||p_ip,20) then return jsonb_build_object('code','rate'); end if;
  if not public.report_slot('saves',250) then return jsonb_build_object('code','rate'); end if;
  if p_send then
    state := 'limited';
    if public.report_slot('mail/'||p_ip,10) then
      if public.report_slot('to/'||p_recipient,3) then
        if public.report_slot('mail',90) then state := 'processing'; end if;
      end if;
    end if;
  end if;

  -- Micros are secondary projections only. The JSON retains every decimal string.
  insert into public.reports(catalogue_checked,engine_version,current_micros,optimized_micros,snapshot)
  values ((r->>'catalogueChecked')::date,r->>'engineVersion',
    round((r->>'currentMonthlyUsd')::numeric*1000000),
    round((r->>'optimizedMonthlyUsd')::numeric*1000000),
    p_snapshot #- '{report,lines}') returning id into rid;

  insert into public.report_lines(report_id,ordinal,model_id,requests,input_tokens,output_tokens,
    task,quality,prefix_bps,delay_bps,current_micros,optimized_micros,calculation)
  select rid,n-1,w->>'model_id',(w->>'requests')::bigint,(w->>'input_tokens')::int,
    (w->>'output_tokens')::int,w->>'task',w->>'quality',(w->>'prefix_bps')::int,
    (w->>'delay_bps')::int,round((l->>'currentMonthlyUsd')::numeric*1000000),
    round((l->>'optimizedMonthlyUsd')::numeric*1000000),l
  from jsonb_array_elements(r->'lines') with ordinality as lines(l,n)
  cross join lateral (select l->'workload' as w) as workload;

  insert into public.leads(report_id,email,company,job_role,spend_band,price_alert_consent_at,
    call_requested_at,submission_id,fingerprint,mail_status)
  values(rid,p_contact->>'email',nullif(p_contact->>'company',''),nullif(p_contact->>'role',''),
    p_contact->>'spend',case when choice='prices' then now() end,
    case when choice='call' then now() end,p_key,p_fingerprint,state);
  return jsonb_build_object('id',rid,'mail',state,'fresh',true);
end $$;

create function public.finish_report_mail(p_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_status is null or p_status not in ('accepted','failed','unconfirmed') then return false; end if;
  update public.leads set mail_status=p_status where report_id=p_id and mail_status='processing';
  return found;
end $$;

-- Service only. No lead join, even for the server's internal snapshot.
create function public.read_report(p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_set(r.snapshot,'{report,lines}',(
    select jsonb_agg(l.calculation order by l.ordinal) from public.report_lines l where l.report_id=r.id
  )) from public.reports r where r.id=p_id and r.snapshot is not null
$$;

revoke all on function public.save_report(jsonb,jsonb,uuid,text,text,text,boolean),
 public.finish_report_mail(uuid,text),public.read_report(uuid) from public,anon,authenticated;
grant execute on function public.save_report(jsonb,jsonb,uuid,text,text,text,boolean),
 public.finish_report_mail(uuid,text),public.read_report(uuid) to service_role;
commit;
