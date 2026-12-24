-- Només en una base local aïllada. No cal cap secret ni connexió al servei de logs.
begin;
create function pg_temp.verify(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Ha fallat: %', message; end if;
end $$;

create function pg_temp.denied(command text) returns void language plpgsql as $$
begin
  begin
    execute command;
  exception when insufficient_privilege then return;
  end;
  raise exception 'No s’ha denegat %', command;
end $$;

create function pg_temp.actor(n int) returns void language sql as $$
  select set_config('request.jwt.claims',json_build_object(
    'sub','20000000-0000-4000-8000-' || lpad(n::text,12,'0'),
    'role','authenticated','is_anonymous',false)::text,true)::text
$$;

create function pg_temp.yr() returns int language sql stable as $$
  select extract(year from now() at time zone 'Europe/Madrid')::int
$$;

insert into public.seasons
select yr, make_date(yr,1,1),make_date(yr,12,31),0,0,true
from (values (pg_temp.yr()),(pg_temp.yr()+1)) s(yr)
on conflict (year) do update set medal_league=true;
insert into auth.users(id)
select ('20000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,3) i;
insert into public.participants(id,name,username,initials,color)
select 'audit'||i,'Prova '||i,'audit'||i,'P','blue' from generate_series(1,3) i;
insert into competition_private.accounts(participant_id,user_id)
select 'audit'||i,('20000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,3) i;
insert into public.season_participants(season_year,participant_id,role) values
  (pg_temp.yr(),'audit1','admin'),(pg_temp.yr(),'audit2','participant'),
  (pg_temp.yr()+1,'audit2','admin'), (pg_temp.yr()+1,'audit3','participant');

create function pg_temp.events() returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'event_id','id-'||i,'occurred_at',now()-i*interval '1 minute',
    'actor',case when i=7 then '' when i=8 then '20000000-0000-4000-8000-000000000003'
      when i=1 then '20000000-0000-4000-8000-000000000001' else '20000000-0000-4000-8000-000000000002' end,
    'route',case when i in(1,7,9) then '/token' else '/recover' end,
    'address',case when i=7 then '2001:db8::1' else '192.0.2.1' end,
    'status',case when i=4 then 429 when i=7 then 400 else 200 end,
    'action_name',case when i=1 then 'login' when i=9 then 'token_revoked' else 'user_recovery_requested' end,
    'error_code',case when i=7 then 'invalid_credentials' else '' end,
    'agent','Chrome/100 PRIVATE_RAW_AGENT'
  )) from generate_series(1,9) i
$$;
select competition_private.save_access_events(pg_temp.events());
select competition_private.save_access_events(pg_temp.events());
update competition_private.access_events set occurred_at=now()-interval '31 days' where event_id='id-8';
select pg_temp.verify((select count(*)=8 from competition_private.access_events),'deduplicació i exclusió de renovacions');

set local role anon;
select pg_temp.denied('select public.security_history(pg_temp.yr())');
set local role authenticated;
select pg_temp.actor(2);
select pg_temp.denied('select public.security_history(pg_temp.yr())');
select pg_temp.denied('select public.security_history(pg_temp.yr()+1)');
select pg_temp.denied('select * from competition_private.access_events');
select pg_temp.denied('select competition_private.save_access_events(null)');
select pg_temp.denied('select competition_private.sync_access_events()');
select pg_temp.actor(1);
do $$
declare report jsonb := public.security_history(pg_temp.yr());
begin
  perform pg_temp.verify((report->>'count')::int=7,'àmbit de la lliga');
  perform pg_temp.verify(report::text not like '%PRIVATE_RAW_AGENT%' and report::text not like '%20000000-%','minimització');
  perform pg_temp.verify(report->'events'->1->>'frequent'='true','ràfega');
  perform pg_temp.verify(report->'events'->1->'shared'->>0='audit1','coincidència amb inici vàlid');
  perform pg_temp.verify(public.security_history(pg_temp.yr(),alerts_only=>true)->>'count'='5','només alertes');
  perform pg_temp.verify(public.security_history(pg_temp.yr(),category=>'blocked')->>'count'='1','peticions limitades');
  perform pg_temp.verify(public.security_history(pg_temp.yr(),person=>'')->>'count'='1','compte desconegut');
  perform pg_temp.verify(public.security_history(pg_temp.yr(),ip_filter=>'2001:db8')->>'count'='1','filtre IPv6');
  perform pg_temp.verify(public.security_history(pg_temp.yr(),page_no=>1)->'events'='[]'::jsonb,'paginació');
end $$;
reset role;
update public.season_participants set role='participant' where participant_id='audit1' and season_year=pg_temp.yr();
set local role authenticated;
select pg_temp.denied('select public.security_history(pg_temp.yr())');
rollback;
