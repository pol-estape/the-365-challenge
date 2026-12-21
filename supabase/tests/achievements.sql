-- Només en un PostgreSQL local aïllat amb les cinc migracions i el seed.
begin;
create function pg_temp.verify(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Ha fallat %',label; end if;
end $$;

insert into public.seasons values (2024,'2024-01-01','2024-12-31',10,5),(2023,'2023-01-01','2023-01-31',10,5);
insert into public.season_participants(season_year,participant_id)
select 2024,id from public.participants where id in ('pol','gon','uro','max','antoni','bbio','llucia');
insert into public.season_participants(season_year,participant_id) values (2023,'pol'),(2023,'gon'),(2023,'max');
insert into public.challenges values (2023,'one','gon',1,'esport','One','D','N','record','s',false,15);
insert into public.challenges
select 2024,'c'||i,(array['pol','gon','uro','max','antoni'])[(i-1)/3+1],
  (i-1)%3+1,(array['esport','habilitat','videojocs'])[(i-1)%3+1],'C'||i,'D','N',
  case when i=7 then 'duel' else 'record' end,case when i<>7 then 'punts' end,
  case when i<>7 then true end,case when i<>7 then 10 end
from generate_series(1,15) i;

insert into public.attempts(season_year,id,challenge_id,kind,participant_id,occurred_at,evidence,record,submitted_by)
values (2023,'capture','one','record','pol','2023-01-11 00:00+01','ok',12,'pol'),
       (2023,'return','one','record','gon','2023-01-16 00:00+01','ok',11,'gon'),
       (2024,'loss','c1','record','gon','2024-05-01','ok',30,'gon'),
       (2024,'return','c1','record','pol','2024-05-02','ok',40,'pol'),
       (2024,'tie','c4','record','max','2024-06-02','ok',20,'max'),
       (2024,'rejected','c4','record','pol','2024-03-20','ok',80,'pol');
insert into public.attempts(season_year,id,challenge_id,kind,participant_id,occurred_at,evidence,record,submitted_by)
select 2024,'miss'||i,'c4','record','pol',date '2024-02-01'+i,'ok',9,'pol' from generate_series(1,5) i
union all
select 2024,'win'||i,'c'||i,'record','pol',date '2024-04-01'+i,'ok',20,'pol'
from generate_series(4,13) i where i<>7;
insert into public.attempts(season_year,id,challenge_id,kind,participant_id,occurred_at,evidence,defender_id,duel_result,submitted_by)
select 2024,'duel'||i,'c7','duel',case when i=6 then 'uro' else 'pol' end,
  date '2024-02-10'+i,'ok',case when i=6 then 'pol' else 'uro' end,
  case when i=1 then 'draw' when i=6 then 'defender' else 'challenger' end,'pol'
from generate_series(1,6) i;
insert into public.duels(season_year,challenge_id,challenger_id,defender_id,scheduled_on)
values(2024,'c7','uro','pol','2024-02-11');
insert into public.witnesses values (2024,'loss','pol');
insert into public.proofs(season_year,attempt_id,position,url)
values(2024,'loss',1,'https://example.org/1'),(2024,'loss',2,'https://example.org/2');
insert into public.validations(season_year,attempt_id,validator_id,decision,validated_at)
select season_year,id,case when season_year=2023 then 'max' else 'bbio' end,
  case when id='rejected' then 'rejected' else 'approved' end,occurred_at+interval '1 hour'
from public.attempts where season_year in (2023,2024);

select pg_temp.verify(reign_days=26 and longest_reign=16
  and medals->'Fortalesa'->>'earned_at' is null,'regnats separats i límit de temporada')
from public.season_insights(2023) where participant_id='gon';
select pg_temp.verify(reign_days=5 and longest_reign=5 and medals->'Col·leccionista'->>'goal'='1'
  and medals->'Destronador'->>'goal'='1','regnat i objectius adaptats')
from public.season_insights(2023) where participant_id='pol';
select pg_temp.verify((select count(*)=10 from public.season_insights(2024) i,jsonb_each(i.medals) m
  where i.participant_id='pol' and m.value->>'earned_at' is not null and m.key<>'Àrbitre'),'deu medalles de joc');
select pg_temp.verify((medals->'Fortalesa'->>'earned_at')::timestamptz='2024-01-01 00:00+01'::timestamptz+interval '2160 hours'
  and (medals->'Invicte'->>'earned_at')::timestamptz='2024-02-16'::timestamptz
  and (medals->'Perseverant'->>'earned_at')::timestamptz='2024-04-05'::timestamptz,
  'dates dels assoliments i empats') from public.season_insights(2024) where participant_id='pol';
select pg_temp.verify(medals->'Àrbitre'->>'earned_at' is not null,'deu validacions')
from public.season_insights(2024) where participant_id='bbio';
select pg_temp.verify((select history = '[
  {"day":"2023-01-01","points":0,"position":2},
  {"day":"2023-01-11","points":15,"position":1},
  {"day":"2023-01-16","points":7,"position":2}
]'::jsonb from public.score_history(2023) where participant_id='pol'),
  'canvi de líder, pèrdua de corona i segon lloc provisional');
select pg_temp.verify(not exists (
  select from public.season_scores s join public.score_history(2024) h using(participant_id)
  where s.season_year=2024 and (s.points,s.position) is distinct from
    ((history->-1->>'points')::bigint,(history->-1->>'position')::bigint)
),'classificació històrica, bonificacions i empats');
select pg_temp.verify((select count(*)=1 from public.notifications where season_year=2024 and participant_id='max'
  and kind='proof' and subject='loss'),'una revisió per intent');
update public.validations set disputed=true where season_year=2024 and attempt_id='miss1';
select pg_temp.verify(not exists(select from public.notifications where season_year=2024
  and participant_id='pol' and subject='Perseverant'),'desacord retira medalla');
update public.validations set disputed=false,resolved=true where season_year=2024 and attempt_id='miss1';
delete from public.notifications where season_year=2024 and participant_id='pol' and subject='Llarga vida al rei';
select competition_private.sync_awards(2024);
select competition_private.sync_awards(2024);
select competition_private.check_time_awards();
select pg_temp.verify((select count(*)=10 from public.notifications where season_year=2024
  and participant_id='pol' and kind='medal'),'cap duplicat');
select pg_temp.verify(not has_function_privilege('authenticated','competition_private.sync_awards(integer)','EXECUTE')
  and not has_table_privilege('authenticated','public.notifications','INSERT,UPDATE,DELETE,TRUNCATE')
  and not has_table_privilege('anon','public.notifications','SELECT')
  and not exists(select from pg_publication_tables where tablename='notifications'),'privilegis i publicació');

insert into auth.users(id) values ('70000000-0000-4000-8000-000000000001'),('70000000-0000-4000-8000-000000000002');
insert into competition_private.accounts values ('pol','70000000-0000-4000-8000-000000000001'),('uro','70000000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claims='{"sub":"70000000-0000-4000-8000-000000000002","is_anonymous":false}';
select pg_temp.verify(not exists(select from public.season_insights(2023))
  and not exists(select from public.score_history(2023))
  and not exists(select from public.notifications where participant_id<>'uro' or season_year=2023),'RLS d’edició i destinatari');
select public.read_notifications(2024);
set local request.jwt.claims='{"sub":"70000000-0000-4000-8000-000000000001","is_anonymous":false}';
select pg_temp.verify((select count(distinct kind)=7 from public.notifications where season_year=2024
  and read_at is null and kind in ('medal','witness','duel','approved','rejected','lost','recovered')),'avisos propis');
select public.read_notifications(2024,(select id from public.notifications where kind='duel' limit 1));
select pg_temp.verify((select count(*)=1 from public.notifications where read_at is not null),'lectura individual');
select public.read_notifications(2024);
select pg_temp.verify(not exists(select from public.notifications where season_year=2024 and read_at is null)
  and exists(select from public.notifications where season_year=2023 and read_at is null)
  and exists(select from public.competition_changes where source='notifications' and season_year=2024),'lectura per edició i revisió');
rollback;
