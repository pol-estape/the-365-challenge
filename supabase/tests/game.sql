-- Base local aïllada amb les migracions, seed.sql i comptes sense vincular.
begin;
create function pg_temp.login(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',json_build_object(
    'sub','10000000-0000-4000-8000-' || lpad(n::text,12,'0'),
    'role','authenticated','is_anonymous',false)::text,true)::text
$$;
create function pg_temp.check_that(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Ha fallat: %', label; end if;
end $$;
create function pg_temp.denied(command text) returns void language plpgsql as $$
begin
  begin
    execute command;
  exception when raise_exception or insufficient_privilege or unique_violation or check_violation then return;
  end;
  raise exception 'Operació indeguda: %',command;
end $$;

create function pg_temp.yr() returns int language sql stable as $$
  select extract(year from now() at time zone 'Europe/Madrid')::int
$$;
insert into public.seasons
select pg_temp.yr(),make_date(pg_temp.yr(),1,1),make_date(pg_temp.yr(),12,31),10,5
on conflict do nothing;
insert into auth.users(id)
select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,6) i;
insert into public.participants(id,name,username,initials,color)
select 'test'||i,'Test '||i,'test'||i,'T','blue' from generate_series(1,6) i;
insert into competition_private.accounts(participant_id,user_id)
select 'test'||i,('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,6) i;
insert into public.season_participants(season_year,participant_id,role)
select pg_temp.yr(),'test'||i,case when i=5 then 'admin' else 'participant' end from generate_series(1,5) i;
set local role authenticated;
select pg_temp.login(1);

create function pg_temp.play(player integer, c text, mark numeric, reviewer integer)
returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.login(player);
  r := public.submit_result(pg_temp.yr(),c,clock_timestamp(),mark,null,null,'',array['test'||reviewer],'{}','{}',gen_random_uuid());
  perform pg_temp.login(reviewer);
  perform public.review_result(pg_temp.yr(),r,true,null,false);
  return r;
end $$;

do $$
declare
  y integer := pg_temp.yr();
  high text;
  low text;
  direct text;
  r text;
  d uuid;
  file text;
  today date := (now() at time zone 'Europe/Madrid')::date;
  stmt text;
begin
  r := public.propose_challenge(y,'Rebutjat','Descripció','esport','Normes','low','s',10);
  perform pg_temp.denied(format('select public.review_challenge(%s,%L,true,null)',y,r));
  perform pg_temp.login(5);
  perform public.review_challenge(y,r,false,'Incomplet');
  perform pg_temp.login(1);
  high := public.propose_challenge(y,'Alt','Descripció','esport','Normes','high','punts',10);
  low := public.propose_challenge(y,'Baix','Descripció','esport','Normes','low','s',20);
  direct := public.propose_challenge(y,'Duel','Descripció','esport','Normes','duel',null,null);
  perform pg_temp.denied(format('select public.propose_challenge(%s,''Quart'',''D'',''esport'',''N'',''high'',''s'',1)',y));
  perform pg_temp.check_that(not exists(select from public.current_challenges where id=high),'proposta sense corona');
  perform pg_temp.login(5);
  perform public.review_challenge(y,high,true,null);
  perform public.review_challenge(y,low,true,null);
  perform public.review_challenge(y,direct,true,null);
  perform pg_temp.check_that((select own_crowns=3 and points=30 from public.season_scores
    where season_year=y and participant_id='test1'),'tres corones');
  perform pg_temp.denied('update public.challenges set rules=''Canvi''');
  perform pg_temp.login(2);
  stmt := format('select public.submit_result(%s,%L,clock_timestamp(),15,null,null,null,',y,high);
  perform pg_temp.denied(stmt || '''{}'',''{}'',''{}'',gen_random_uuid())');
  perform pg_temp.denied(stmt || '''{test2}'',''{}'',''{}'',gen_random_uuid())');
  perform pg_temp.denied(stmt || '''{test6}'',''{}'',''{}'',gen_random_uuid())');
  perform pg_temp.denied(stmt || '''{}'',''{}'',''{javascript:bad}'',gen_random_uuid())');
  perform pg_temp.denied(stmt || '''{}'',''{}'',array_fill(''https://a.com''::text,array[6]),gen_random_uuid())');
  r := public.submit_result(y,high,clock_timestamp(),15,null,null,'','{test3,test4}','{}','{}',gen_random_uuid());
  perform pg_temp.check_that((select record=10 from public.current_challenges where id=high),'pendent');
  perform pg_temp.denied(format('select public.review_result(%s,%L,true,null,false)',y,r));
  perform pg_temp.login(1);
  perform pg_temp.denied(format('select public.review_result(%s,%L,true,null,false)',y,r));
  perform pg_temp.login(3);
  perform pg_temp.denied(format('select public.review_result(%s,%L,false,null,false)',y,r));
  perform public.review_result(y,r,false,'Falta una repetició',false);
  perform pg_temp.check_that((select record=10 from public.current_challenges where id=high),'rebuig');
  perform pg_temp.login(4);
  perform public.review_result(y,r,true,null,false);
  perform pg_temp.check_that((select disputed from public.validations where attempt_id=r),'desacord');
  perform pg_temp.denied(format('select public.review_result(%s,%L,true,null,true)',y,r));
  perform pg_temp.login(5);
  perform public.review_result(y,r,true,'Revisat',true);
  perform pg_temp.check_that((select record=15 and champion_id='test2' from public.current_challenges where id=high),'resolució');
  perform pg_temp.play(3,high,14,4);
  perform pg_temp.play(4,high,14,3);
  perform pg_temp.check_that((select count(*)=2 from public.season_scores
    where season_year=y and participant_id in ('test3','test4') and seconds=1 and permanent=5),'empat al segon lloc');
  perform pg_temp.play(3,high,15,4);
  perform pg_temp.check_that(not exists(select from public.personal_bests where challenge_id=high and place=2),'dos primers');
  perform pg_temp.check_that((select champion_id='test2' from public.current_challenges where id=high),'empat conserva');
  perform pg_temp.play(1,high,18,4);
  perform pg_temp.play(5,high,17,4);
  perform pg_temp.check_that((select conquests=0 from public.season_scores where participant_id='test5'),'millor marca del propietari');
  perform pg_temp.play(2,high,19,4);
  perform pg_temp.play(2,high,20,4);
  perform pg_temp.play(2,low,25,4);
  perform pg_temp.check_that((select conquests=1 and other_crowns=1 and seconds=1 from public.season_scores
    where participant_id='test2'),'recuperació, intent fallit i conquesta única');

  perform pg_temp.login(2);
  file := (public.reserve_proofs(y,'{webp}'))[1];
  perform pg_temp.denied(format('insert into storage.objects(bucket_id,name,owner_id,metadata) values
    (''challenge-proofs'',%L,auth.uid()::text,''{"mimetype":"image/webp","size":2097153}'')',file));
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    values('challenge-proofs',file,auth.uid()::text,'{"mimetype":"image/webp","size":300000}');
  r := public.submit_result(y,low,clock_timestamp(),15,null,null,'','{}',array[file],'{https://youtu.be/a}',gen_random_uuid());
  perform pg_temp.check_that(cardinality(public.release_proofs(y,array[file]))=0,'prova immutable');
  perform pg_temp.denied(format('select public.review_result(%s,%L,true,null,false)',y,r));
  perform pg_temp.login(6);
  perform pg_temp.check_that(not exists(select from public.proofs) and not exists(
    select from storage.objects where name=file),'privacitat');
  perform pg_temp.denied(format('select public.reserve_proofs(%s,''{webp}'')',y));
  perform pg_temp.login(3);
  perform pg_temp.check_that((select count(*)=2 from public.proofs where attempt_id=r),'proves associades');
  perform pg_temp.check_that(exists(select from storage.objects where name=file),'accés del revisor');
  perform pg_temp.denied(format('select public.submit_result(%s,%L,clock_timestamp(),16,null,null,null,
    ''{}'',array[%L],''{}'',gen_random_uuid())',y,low,file));
  perform public.review_result(y,r,true,null,false);
  perform pg_temp.check_that((select record=15 from public.current_challenges where id=low),'marca baixa');
  perform pg_temp.denied(format('select public.proof_usage(%s)',y));
  perform pg_temp.login(5);
  perform pg_temp.check_that(public.proof_usage(y)>=300000,'espai');
  file := (public.reserve_proofs(y,'{webm}'))[1];
  perform pg_temp.denied(format('insert into storage.objects(bucket_id,name,owner_id,metadata) values
    (''challenge-proofs'',%L,auth.uid()::text,''{"mimetype":"video/webm","size":20971521}'')',file));
  perform pg_temp.denied(format('insert into storage.objects(bucket_id,name,owner_id,metadata) values
    (''challenge-proofs'',%L,auth.uid()::text,''{"mimetype":"image/svg+xml","size":512}'')',file));
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    values('challenge-proofs',file,auth.uid()::text,'{"mimetype":"video/webm","size":50000}');
  perform pg_temp.check_that(file=any(public.release_proofs(y,array[file])),'recuperació de pujada fallida');
  perform pg_temp.login(3);
  d := public.request_duel(y,direct,'test1',today);
  perform pg_temp.denied(format('select public.accept_duel(%s,%L)',y,d));
  perform pg_temp.login(1);
  perform public.accept_duel(y,d);
  perform pg_temp.denied(format('select public.submit_result(%s,%L,clock_timestamp(),null,%L,''challenger'',null,''{test1}'',''{}'',''{}'',gen_random_uuid())',y,direct,d));
  r := public.submit_result(y,direct,clock_timestamp(),null,d,'challenger','','{test4}','{}','{https://example.org/a}',gen_random_uuid());
  perform pg_temp.denied(format('select public.review_result(%s,%L,true,null,false)',y,r));
  perform pg_temp.login(3);
  perform pg_temp.denied(format('select public.review_result(%s,%L,true,null,false)',y,r));
  perform pg_temp.denied(format('select public.request_duel(%s,%L,''test1'',%L)',y,direct,today));
  perform pg_temp.login(4);
  perform public.review_result(y,r,true,null,false);
  perform pg_temp.login(2);
  d := public.request_duel(y,direct,'test1',today);
  perform pg_temp.login(1);
  perform public.accept_duel(y,d);
  r := public.submit_result(y,direct,clock_timestamp(),null,d,'challenger','','{test4}','{}','{}',gen_random_uuid());
  perform pg_temp.login(4);
  perform public.review_result(y,r,true,null,false);
  perform pg_temp.check_that((select champion_id='test3' from public.current_challenges where id=direct),'conquesta sense corona');
  perform pg_temp.login(2);
  perform pg_temp.denied(format('select public.request_duel(%s,%L,''test3'',%L)',y,direct,today));
  perform pg_temp.check_that((select conquests=3 and bonuses=1 and permanent=20 and provisional=20 and points=40
    from public.season_scores where participant_id='test2'),'bonificació i total');
  -- El destronat sí que pot tornar a desafiar el campió.
  perform pg_temp.login(1);
  d := public.request_duel(y,direct,'test3',today);
  perform pg_temp.login(3);
  perform public.accept_duel(y,d);
  r := public.submit_result(y,direct,clock_timestamp(),null,d,'challenger','','{test4}','{}','{}',gen_random_uuid());
  perform pg_temp.login(4);
  perform public.review_result(y,r,true,null,false);
  perform pg_temp.check_that((select champion_id='test1' from public.current_challenges where id=direct),'revenja');
  perform pg_temp.login(3);
  perform pg_temp.denied(format('select public.request_duel(%s,%L,''test1'',%L)',y,direct,today));
end $$;

reset role;
-- Simula terminis vençuts sense esperar vuit dies.
insert into public.duels(season_year,id,challenge_id,challenger_id,defender_id,requested_at,scheduled_on,accepted_at)
select season_year,'20000000-0000-4000-8000-000000000001',id,'test4','test1',
  now()-interval '25 hours',(now() at time zone 'Europe/Madrid')::date,null
from public.challenges where owner_id='test1' and kind='duel';
insert into public.duels(season_year,id,challenge_id,challenger_id,defender_id,requested_at,scheduled_on,accepted_at)
select season_year,'20000000-0000-4000-8000-000000000002',id,'test5','test1',
  now()-interval '8 days',(now() at time zone 'Europe/Madrid')::date,now()-interval '169 hours'
from public.challenges where owner_id='test1' and kind='duel';
select pg_temp.denied('update public.challenges set rules=''Canvi'' where owner_id=''test1''');
set local role authenticated;
select pg_temp.login(1);
select pg_temp.denied(format('select public.accept_duel(%s,''20000000-0000-4000-8000-000000000001'')',pg_temp.yr()));
select pg_temp.denied(format('select public.submit_result(%s,%L,clock_timestamp(),null,
  ''20000000-0000-4000-8000-000000000002'',''challenger'',null,''{test2}'',''{}'',''{}'',gen_random_uuid())',
  pg_temp.yr(),id)) from public.challenges where owner_id='test1' and kind='duel';
select pg_temp.login(4);
select public.request_duel(season_year,id,'test1',(now() at time zone 'Europe/Madrid')::date)
from public.challenges where owner_id='test1' and kind='duel';
select pg_temp.login(5);
select public.request_duel(season_year,id,'test1',(now() at time zone 'Europe/Madrid')::date)
from public.challenges where owner_id='test1' and kind='duel';

do $$
declare
  y integer := pg_temp.yr();
  d public.duels;
  r text;
begin
  select * into strict d from public.duels where challenger_id='test5' and accepted_at is null;
  perform pg_temp.login(1);
  perform public.accept_duel(y,d.id);
  r := public.submit_result(y,d.challenge_id,clock_timestamp(),null,d.id,'draw','','{test4}','{}','{}',gen_random_uuid());
  perform pg_temp.login(4);
  perform public.review_result(y,r,true,null,false);
  perform pg_temp.check_that((select champion_id='test1' from public.current_challenges where id=d.challenge_id),'empat en duel');
  perform pg_temp.check_that(not exists(select from public.challenge_activity where id=r),'empat sense conquesta');
  perform pg_temp.login(5);
end $$;

-- Escacs. El Pol (4) és el propietari, en Gon (2) el venç i la Laia (3) venç en Gon.
create function pg_temp.chess(challenger integer, defender integer, outcome text) returns void language plpgsql as $$
declare
  y integer := pg_temp.yr();
  c text := (select id from public.challenges where owner_id='test4' and kind='duel');
  d uuid;
  r text;
begin
  perform pg_temp.login(challenger);
  d := public.request_duel(y,c,'test'||defender,(now() at time zone 'Europe/Madrid')::date);
  perform pg_temp.login(defender);
  perform public.accept_duel(y,d);
  r := public.submit_result(y,c,clock_timestamp(),null,d,outcome,'','{test5}','{}','{}',gen_random_uuid());
  perform pg_temp.login(5);
  perform public.review_result(y,r,true,null,false);
end $$;
select pg_temp.login(4);
select public.propose_challenge(pg_temp.yr(),'Escacs','Partida','habilitat','Sense rellotge','duel',null,null);
select pg_temp.login(5);
select public.review_challenge(season_year,id,true,null) from public.proposals where owner_id='test4';
select pg_temp.chess(2,4,'challenger');
select pg_temp.chess(3,2,'challenger');
select pg_temp.check_that((select champion_id='test3' from public.current_challenges where owner_id='test4'),'Laia campiona');
select pg_temp.check_that(not exists(select from public.challenge_activity a join public.challenges c
  on c.id=a.challenge_id and c.season_year=a.season_year where c.owner_id='test4' and a.participant_id='test3'
  and a.is_conquest),'Laia sense conquesta');
reset role;
-- Simula que ha transcorregut el mes de pausa de la Laia.
update public.duels set requested_at=now()-interval '32 days'
where challenger_id='test3' and challenge_id in (select id from public.challenges where owner_id='test4');
set local role authenticated;
select pg_temp.chess(3,4,'defender');
select pg_temp.check_that((select champion_id='test4' from public.current_challenges where owner_id='test4'),'Pol recupera la corona com a defensor');

reset role;
insert into public.seasons select pg_temp.yr()-2,make_date(pg_temp.yr()-2,1,1),make_date(pg_temp.yr()-2,12,31),10,5
on conflict do nothing;
insert into public.season_participants values(pg_temp.yr()-2,'test5','admin');
set local role authenticated;
select pg_temp.denied(format('select public.review_result(%s,''pendent'',true,null,false)',pg_temp.yr()-2));
select pg_temp.denied(format('select public.propose_challenge(%s,''Tancat'',''D'',''esport'',''N'',''high'',''s'',1)',pg_temp.yr()-2));
rollback;
