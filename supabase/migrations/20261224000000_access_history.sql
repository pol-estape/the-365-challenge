begin;

-- Registre del projecte, separat del canal Realtime compartit entre els jugadors.
create table competition_private.access_events (
  event_id text primary key,
  occurred_at timestamptz not null,
  participant_id text references public.participants(id) on delete cascade,
  address inet,
  device text not null,
  browser text not null,
  recovery boolean not null,
  kind text not null check (kind in ('login','failure','recovery','blocked','error')),
  status smallint not null
);
create index access_events_date on competition_private.access_events(occurred_at desc);
create index access_events_ip on competition_private.access_events(address,occurred_at);
create table competition_private.access_import (
  singleton boolean primary key default true check(singleton),
  through_time timestamptz,
  state text not null default 'pending'
);
insert into competition_private.access_import default values;
alter table competition_private.access_events enable row level security;
alter table competition_private.access_import enable row level security;
revoke all on competition_private.access_events, competition_private.access_import from public, anon, authenticated;

-- Només el procés d'importació pot escriure. No desem correus, UUID d'Auth, URL ni agents complets.
create function competition_private.access_ip(value text)
returns inet language plpgsql immutable strict set search_path='' as $$
begin
  if value ~ '^[0-9a-fA-F.:]+$' then return value::inet; end if;
  return null;
exception when invalid_text_representation then return null;
end $$;
revoke all on function competition_private.access_ip(text) from public, anon, authenticated;

create function competition_private.save_access_events(entries jsonb)
returns void language sql set search_path = '' as $$
  insert into competition_private.access_events
    (event_id, occurred_at, participant_id, address, device, browser, recovery, kind, status)
  select e.event_id, e.occurred_at, a.participant_id,
    competition_private.access_ip(e.address),
    case when agent ~* 'iPhone|iPad|iPod' then 'iOS'
      when agent ilike '%Android%' then 'Android' when agent ilike '%Windows%' then 'Windows'
      when agent ilike '%Macintosh%' then 'macOS' when agent ilike '%Linux%' then 'Linux'
      else 'Desconegut' end,
    case when agent ~* 'Edg(e|A|iOS)?/' then 'Edge' when agent ~* 'Firefox/|FxiOS/' then 'Firefox'
      when agent ~* 'OPR/' then 'Opera' when agent ~* 'Chrome/|CriOS/' then 'Chrome o compatible'
      when agent ~* 'Safari/' then 'Safari' else 'Desconegut' end,
    e.route='/recover',
    case when e.status=429 then 'blocked'
      when e.route='/recover' then case when e.status=200 then 'recovery' else 'error' end
      when e.status=200 then 'login' else 'failure' end,
    e.status
  from jsonb_to_recordset(entries) as e(event_id text, occurred_at timestamptz, actor text,
    address text, agent text, route text, status smallint, action_name text, error_code text)
  left join competition_private.accounts a on a.user_id::text=e.actor
  where e.occurred_at >= now()-interval '30 days' and e.occurred_at <= now()
    and nullif(e.event_id,'') is not null
    and ((e.route='/token' and e.status=200 and e.action_name='login' and a.participant_id is not null)
      or (e.route='/recover' and e.status in (200,400,429,500) and a.participant_id is not null)
      or (e.route='/token' and e.status in (400,401,429)
        and e.error_code in ('invalid_credentials','over_request_rate_limit')))
  on conflict(event_id) do nothing
$$;
revoke all on function competition_private.save_access_events(jsonb) from public, anon, authenticated;

-- L'edició vigent (o la pròxima durant la pretemporada) determina qui administra el registre.
create function public.security_history(y integer, category text default null,
  person text default null, ip_filter text default null, days integer default 30,
  alerts_only boolean default false, page_no integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  response jsonb;
  today date := (now() at time zone 'Europe/Madrid')::date;
begin
  if y is distinct from (select year from public.seasons where medal_league and ends_on >= today
      order by starts_on limit 1)
    or not exists(select from public.season_participants
      where season_year=y and role='admin' and participant_id=competition_private.my_participant_id())
  then raise exception 'Accés restringit als administradors de la lliga.' using errcode='42501'; end if;
  if days is null or days not in (1,7,30) or page_no is null or page_no not between 0 and 100000
    or length(ip_filter)>45 then raise exception 'Filtres no vàlids.'; end if;

  with members as (
    select participant_id from public.season_participants where season_year=y
  ), events as materialized (
    select e.* from competition_private.access_events e
    where occurred_at between now()-interval '30 days' and now()
      and (participant_id is null or participant_id in (select participant_id from members))
  ), logins as (
    select address, array_agg(distinct participant_id order by participant_id) as ids
    from events where kind='login' and address is not null group by address
  ), signals as (
    select e.*,
      array_remove(coalesce(l.ids,'{}'::text[]), e.participant_id) as shared,
      count(*) filter(where e.kind in ('failure','recovery','blocked','error')) over (
        partition by e.address order by e.occurred_at range between interval '1 hour' preceding and current row
      ) as recent
    from events e left join logins l using(address)
  ), marked as (
    select *, (kind<>'login' and address is not null and recent>=5) as frequent
    from signals where occurred_at>=now()-make_interval(days=>days)
  ), filtered as (
    select * from marked where (category is null or category=kind)
      and (person is null or participant_id=person or (person='' and participant_id is null))
      and (ip_filter is null or strpos(host(address),lower(ip_filter))>0)
      and (not alerts_only or frequent or cardinality(shared)>0)
  ), batch as (
    select * from filtered order by occurred_at desc,event_id desc limit 50 offset page_no*50
  )
  select jsonb_build_object(
    'state', i.state, 'through', i.through_time,
    'count',(select count(*) from filtered),
    'alerts',(select count(*) from filtered where frequent or cardinality(shared)>0),
    'events',coalesce((select jsonb_agg(jsonb_build_object(
      'time',occurred_at,'participant',participant_id,'ip',host(address),'device',device,'browser',browser,
      'kind',kind,'recovery',recovery,'status',status,'shared',shared,'frequent',frequent
    ) order by occurred_at desc,event_id desc) from batch),'[]'::jsonb)
  ) into response from competition_private.access_import i;
  return response;
end $$;
revoke all on function public.security_history from public, anon, authenticated;
grant execute on function public.security_history to authenticated;

-- Ometem el planificador en bases locals sense les extensions de Supabase.
-- La tasca s'executa com a propietari, sense cap RPC pública d'importació.
create function competition_private.sync_access_events()
returns void language plpgsql
set search_path = pg_catalog, extensions, competition_private
set timezone = 'UTC'
as $$
declare
  api_key text;
  previous_end timestamptz;
  since_time timestamptz;
  until_time timestamptz := now() - interval '1 minute';
  reply record;
  payload jsonb;
  items jsonb;
  query_text constant text := $logs$
SELECT a.id AS event_id, a.timestamp AS occurred_at,
 a.log_attributes['auth_event.actor_id'] AS actor,
 a.log_attributes['remote_addr'] AS address,
 a.log_attributes['path'] AS route,
 a.log_attributes['status'] AS status,
 a.log_attributes['auth_event.action'] AS action_name,
 a.log_attributes['error_code'] AS error_code,
 left(e.log_attributes['request.headers.user_agent'],512) AS agent
FROM logs AS a
LEFT JOIN logs AS e ON a.log_attributes['request_id']=e.log_attributes['request_id']
 AND e.source='edge_logs' AND e.log_attributes['request_id']!=''
WHERE a.source='auth_logs' AND a.log_attributes['method']='POST'
 AND ((a.log_attributes['path']='/recover' AND a.log_attributes['status'] IN ('200','429','400','500'))
 OR (a.log_attributes['path']='/token' AND (a.log_attributes['auth_event.action']='login'
 OR a.log_attributes['error_code'] IN ('invalid_credentials','over_request_rate_limit'))))
ORDER BY a.timestamp ASC LIMIT 1000
$logs$;
begin
  if not pg_try_advisory_xact_lock(365,2027) then return; end if;
  delete from competition_private.access_events where occurred_at < now()-interval '30 days';
  select through_time into previous_end from competition_private.access_import;
  since_time := greatest(now()-interval '23 hours',previous_end-interval '10 minutes');
  begin
    select decrypted_secret into api_key from vault.decrypted_secrets where name='cml_logs_read';
    if coalesce(api_key,'')='' then
      update competition_private.access_import set state='pending';
      return;
    end if;
    perform set_config('http.curlopt_timeout_ms','20000',true);
    select status,content into reply from http((
      'GET',
      'https://api.supabase.com/v1/projects/ohljlefzhhecgzomrtpf/analytics/endpoints/logs?sql='
      ||urlencode(query_text)
      ||'&iso_timestamp_start='||urlencode(to_char(since_time,'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
      ||'&iso_timestamp_end='||urlencode(to_char(until_time,'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      array[http_header('Authorization','Bearer '||api_key)],null,null
    )::http_request);
    if reply.status<>200 then raise exception 'Error HTTP'; end if;
    payload := reply.content::jsonb;
    items := payload->'result';
    if jsonb_typeof(items) is distinct from 'array' or payload->>'error' is not null then
      raise exception 'Resposta incompleta';
    end if;
    perform competition_private.save_access_events(items);
    update competition_private.access_import set through_time=until_time,
      state=case when jsonb_array_length(items)>=1000 then 'partial'
        when previous_end < now()-interval '23 hours' then 'partial' else 'ok' end;
  exception when others then
    -- No copiem ni el contingut HTTP ni les capçaleres als errors del cron.
    update competition_private.access_import set state='error';
  end;
end $$;
revoke all on function competition_private.sync_access_events() from public, anon, authenticated;

do $$
begin
  if exists(select from pg_extension where extname='pg_cron')
    and exists(select from pg_extension where extname='supabase_vault')
    and exists(select from pg_available_extensions where name='http') then
    create extension if not exists http with schema competition_private;
    perform cron.schedule('cml-access-history','*/5 * * * *','select competition_private.sync_access_events()');
  end if;
end $$;
commit;
