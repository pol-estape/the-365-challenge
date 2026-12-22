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
update public.seasons set medal_league=true where year=pg_temp.yr();
insert into public.seasons
select yr,make_date(yr,1,1),make_date(yr,12,31),0,0,true
from (values(pg_temp.yr()+1),(pg_temp.yr()-1)) s(yr) on conflict do nothing;
insert into public.season_participants(season_year,participant_id)
select pg_temp.yr()+delta,'test'||i from generate_series(1,3) i cross join (values(-1),(1)) d(delta);
insert into competition_private.medals(season_year,leader,value,title,rules,champion,votes)
select pg_temp.yr(),'test1',v,'Joc','Guanya el primer','test1',array_agg(participant_id)
from public.season_participants cross join generate_series(2,3) v where season_year=pg_temp.yr() group by v;

create function pg_temp.target(v int) returns uuid language sql as $$
  select (m->>'id')::uuid from jsonb_array_elements(public.league_state(pg_temp.yr())->'medals') m
  where (m->>'value')::int=v
$$;
create function pg_temp.ask(v int,c boolean) returns void language sql as $$
  select public.league_match(pg_temp.yr(),'request',pg_temp.target(v),c,
    meeting=>(clock_timestamp() at time zone 'Europe/Madrid')+interval '1 minute',venue=>'Club')
$$;
create function pg_temp.latest() returns bigint language sql as $$
  select (public.league_state(pg_temp.yr())#>>'{matches,0,id}')::bigint
$$;
create function pg_temp.play(player int,defense int,c boolean,victory int) returns void language plpgsql as $$
declare g bigint;
begin
  perform pg_temp.login(player);
  perform pg_temp.ask(2,c);
  g:=pg_temp.latest();
  perform pg_temp.denied('select public.league_match(pg_temp.yr(),''accept'',game=>pg_temp.latest())');
  perform pg_temp.login(defense);
  perform public.league_match(pg_temp.yr(),'accept',game=>g);
  update competition_private.matches set scheduled=now()-interval '1 minute' where id=g;
  perform pg_temp.login(1);
  perform pg_temp.denied('select public.league_match(pg_temp.yr(),''finish'',game=>pg_temp.latest(),victor=>''test2'')');
  perform pg_temp.denied('select public.league_submit(pg_temp.yr(),pg_temp.latest(),''test'||victory||''',gen_random_uuid(),''{}'',''{}'',''{}'','''')');
  perform pg_temp.denied('select public.league_submit(pg_temp.yr(),pg_temp.latest(),''test'||victory||''',gen_random_uuid(),array[''test'||player||'''],''{}'',''{}'','''')');
  if c then
    perform public.league_submit(pg_temp.yr(),g,'test'||victory,gen_random_uuid(),'{}','{}',array['https://example.org/prova'],'');
  else
    perform public.league_submit(pg_temp.yr(),g,'test'||victory,gen_random_uuid(),array['test4'],'{}','{}','');
    perform pg_temp.login(5);
    perform pg_temp.denied('select public.league_review(pg_temp.yr(),pg_temp.latest(),(public.league_state(pg_temp.yr())#>>''{matches,0,report,id}'')::uuid,true,null)');
  end if;
  perform pg_temp.check_that((select winner is null and not earned and not transferred from competition_private.matches where id=g),'sense punts abans de validar');
  perform pg_temp.login(player);
  perform pg_temp.denied('select public.league_review(pg_temp.yr(),pg_temp.latest(),(public.league_state(pg_temp.yr())#>>''{matches,0,report,id}'')::uuid,true,null)');
  perform pg_temp.login(4);
  perform public.league_review(pg_temp.yr(),g,(select (report->>'id')::uuid from competition_private.matches where id=g),true,null);
  perform pg_temp.login(1);
end $$;
set local role authenticated;
select pg_temp.login(6);
select pg_temp.check_that(public.league_state(pg_temp.yr()) is null,'privacitat');
select pg_temp.login(1);
select public.league_medal(pg_temp.yr()+1,'test1',2,'Escacs','Mat');
select pg_temp.login(2);
select public.league_vote(pg_temp.yr()+1,(public.league_state(pg_temp.yr()+1)#>>'{medals,0,id}')::uuid);
select pg_temp.denied('select pg_temp.ask(2,true)');
select pg_temp.denied('select public.request_duel(pg_temp.yr(),''x'',''test1'',current_date)');
reset role;
select pg_temp.play(2,1,false,2);
select pg_temp.check_that(public.league_state(pg_temp.yr())#>>'{ranking,0,points}'='3','FIRST sense KING');

select pg_temp.login(3);
select pg_temp.ask(3,false);
select pg_temp.login(1);
select pg_temp.denied('select public.league_match(pg_temp.yr(),''decline'',game=>pg_temp.latest())');
select pg_temp.login(3);
select pg_temp.ask(2,false);
select pg_temp.login(1);
select public.league_match(pg_temp.yr(),'decline',game=>pg_temp.latest());
select pg_temp.play(3,1,false,3);
select pg_temp.check_that((select champion='test2' from competition_private.medals where id=pg_temp.target(2)),'medalla sense corona');
select pg_temp.play(3,2,true,3);
select pg_temp.play(1,3,true,1);
select pg_temp.check_that((select champion='test1' from competition_private.medals where id=pg_temp.target(2)),'recuperació');
select pg_temp.check_that(jsonb_array_length(public.league_state(pg_temp.yr())->'awards')=2,'es conserven les medalles');
select pg_temp.login(2);
select pg_temp.denied('select pg_temp.ask(2,false)');

-- Temporada tancada. El líder conserva la plata, perd l’or i no obté FIRST.
insert into competition_private.medals(season_year,leader,value,title,rules,champion,votes)
select pg_temp.yr()-1,'test1',v,'Joc','Mat',case when v=4 then 'test2' else 'test1' end,array_agg(participant_id)
from public.season_participants cross join generate_series(3,4) v where season_year=pg_temp.yr()-1 group by v;
insert into competition_private.matches(season_year,medal,challenger,defender,crown,scheduled,place,proposed_by,status,winner,finished,earned,transferred)
select season_year,id,'test2','test1',false,now(),'Club','test2','finished','test2',now()-interval '1 year',true,true
from competition_private.medals where season_year=pg_temp.yr()-1 and value=4;
select pg_temp.check_that(public.league_state(pg_temp.yr()-1)#>>'{ranking,0,points}'='9','or + FIRST + KING');
select pg_temp.check_that(public.league_state(pg_temp.yr()-1)#>>'{ranking,1,points}'='6','plata defensada');
-- Mateixa puntuació, primer dues medalles i després la data de l’última.
insert into competition_private.medals(season_year,leader,value,title,rules,champion,votes)
select pg_temp.yr(),'test5',v,'Joc','Mat','test5',array_agg(participant_id)
from public.season_participants cross join generate_series(2,4) v where season_year=pg_temp.yr() group by v;
insert into competition_private.matches(season_year,medal,challenger,defender,crown,scheduled,place,proposed_by,status,winner,finished,earned)
select season_year,id,player,'test5',false,now(),'Club',player,'finished',player,now()+delta*interval '1 minute',true
from competition_private.medals join (values
 (2,'test3',1),(4,'test4',2),(4,'test1',3),(2,'test2',4),(3,'test1',5)
) s(v,player,delta) on v=value
where season_year=pg_temp.yr() and leader='test5';
-- test1 suma 8. Amb 5 punts, test3 i test2 tenen dues medalles i test4 només una.
select pg_temp.check_that(public.league_state(pg_temp.yr())#>>'{ranking,3,participant_id}'='test4','desempat per quantitat');
select pg_temp.check_that(public.league_state(pg_temp.yr())#>>'{ranking,1,participant_id}'='test3','desempat per data');
rollback;
