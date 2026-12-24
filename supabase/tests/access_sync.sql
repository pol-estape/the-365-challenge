-- Prova el procés de sincronització en una base local amb HTTP i Vault simulats.
-- Aquest fitxer no llegeix cap secret real ni contacta amb cap proveïdor.
begin;
create schema audit_sim;
create table audit_sim.secrets(name text, decrypted_secret text);
create table audit_sim.received (response jsonb);
create type audit_sim.http_request as
  (method text, uri text, headers text[], content_type text, content text);
create function audit_sim.urlencode(text) returns text language sql as $$select $1$$;
create function audit_sim.http_header(text,text) returns text language sql as $$select $1||$2$$;
create function audit_sim.http(r audit_sim.http_request)
returns table(status integer, content text) language sql as $$
  select 200, response::text from audit_sim.received
  where r.uri like '%/analytics/endpoints/logs?sql=%' and r.method='GET'
    and r.headers[1]='AuthorizationBearer fake'
$$;

-- Reemplacem les dependències del cron només dins de la transacció local.
do $$
declare source text;
begin
  source := pg_get_functiondef('competition_private.sync_access_events()'::regprocedure);
  source := replace(source, 'vault.decrypted_secrets', 'audit_sim.secrets');
  execute source;
  alter function competition_private.sync_access_events() set search_path = pg_catalog, audit_sim;
end $$;

insert into competition_private.access_events values
  ('expired',now()-interval '31 days',null,null,'-','-',false,'failure',400);
select competition_private.sync_access_events();
do $$begin
  if (select state from competition_private.access_import)<>'pending'
     or exists(select from competition_private.access_events where event_id='expired')
    then raise exception 'Error de retenció o estat sense clau'; end if;
end $$;
insert into audit_sim.secrets values ('cml_logs_read','fake');
insert into audit_sim.received values (jsonb_build_object('result',jsonb_build_array(
  jsonb_build_object('event_id','test-import','address','192.0.2.1','occurred_at',now()-interval '3 minutes',
    'route','/token','error_code','invalid_credentials','status','400','agent','iPhone Safari/'))));
select competition_private.sync_access_events();
do $$begin
  if (select state from competition_private.access_import)<>'ok'
     or not exists(select from competition_private.access_events where event_id='test-import' and browser='Safari')
    then raise exception 'Error de sincronització'; end if;
end $$;
update audit_sim.received set response='{"error":"query failed"}'::jsonb;
select competition_private.sync_access_events();
do $$begin
  if (select state from competition_private.access_import)<>'error'
    then raise exception 'No s’ha detectat el problema d’importació'; end if;
end $$;
rollback;
