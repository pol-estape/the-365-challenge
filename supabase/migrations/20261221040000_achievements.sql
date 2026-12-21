begin;

-- La data d'aprovació només es conserva per als reptes proposats des de la fase 5.
create view public.challenge_origins with (security_invoker=true) as
select c.season_year, c.id, c.owner_id, c.category_id, c.kind,
  greatest(s.starts_on::timestamp at time zone 'Europe/Madrid', p.reviewed_at) as opened
from public.challenges c join public.seasons s on s.year=c.season_year
left join public.proposals p on (p.season_year,p.id)=(c.season_year,c.id) and p.state='approved';
revoke all on public.challenge_origins from public,anon,authenticated;
grant select on public.challenge_origins to authenticated;

-- L'historial oficial és l'única font dels assoliments. Una correcció tardana
-- també corregeix la data, el progrés o el desbloqueig. Cap escriptura de punts.
create function public.season_insights(y integer)
returns table(participant_id text, reign_days bigint, longest_reign int, medals jsonb)
language sql stable security invoker set search_path = '' as $$
with bounds as (
  select starts_on::timestamp at time zone 'Europe/Madrid' as start_at,
    least(statement_timestamp(),(ends_on+1)::timestamp at time zone 'Europe/Madrid') as cutoff
  from public.seasons where year=y
), players as (
  select participant_id as pid from public.season_participants where season_year=y
), events as materialized (
  select e.* from public.season_activity e, bounds b
  where e.season_year=y and e.occurred_at <= b.cutoff
), challenges as (
  select c.*, least(c.opened,f.first_event) as since
  from public.challenge_origins c left join (
    select challenge_id,min(occurred_at) first_event from events group by challenge_id
  ) f on f.challenge_id=c.id where c.season_year=y
), limits as (
  select p.pid, count(c.id) as total, count(c.id) filter(where c.owner_id=p.pid) as own,
    count(c.id) filter(where c.owner_id<>p.pid) as others,
    count(distinct c.category_id) filter(where c.owner_id<>p.pid) as categories,
    coalesce(max(n) filter(where c.owner_id<>p.pid),0) as group_size
  from players p left join (
    select *, count(*) over (partition by owner_id) n from challenges
  ) c on true group by p.pid
), changes as (
  select id as challenge_id, owner_id, owner_id as pid, since as t, null::text as eid, null::text as lost_by
  from challenges, bounds where since<=cutoff
  union all
  select challenge_id, owner_id, participant_id, occurred_at, id, previous_champion_id
  from events where crown_changed
), reigns as (
  select pid, t, lead(t,1,cutoff) over (partition by challenge_id order by t,eid nulls first) as until_t
  from changes, bounds
), durations as (
  select pid,t,extract(epoch from (until_t-t))/86400 as days from reigns
), movements as (
  select pid,t,eid,1 as delta,(pid=owner_id)::int as own_delta from changes
  union all
  select lost_by,t,eid,-1,-(lost_by=owner_id)::int from changes where lost_by is not null
), balances as (
  select pid,t,eid,sum(delta) over w as crowns,sum(own_delta) over w as kept,own_delta
  from movements window w as (partition by pid order by t,eid nulls first)
), fortress as (
  select pid,t,kept,lead(t,1,cutoff) over (partition by pid order by t,eid nulls first) as until_t
  from balances,bounds where own_delta<>0
), captures as (
  select e.participant_id as pid,e.occurred_at as t,e.id,e.owner_id,
    row_number() over (partition by e.participant_id,e.owner_id order by e.occurred_at,e.id) as by_owner,
    row_number() over (partition by e.participant_id,c.category_id order by e.occurred_at,e.id) as by_category,
    row_number() over (partition by e.participant_id order by e.occurred_at,e.id) as total
  from events e join challenges c on c.id=e.challenge_id where e.is_conquest
), plays as (
  -- En un duel també compta la participació del defensor. L'empat talla la ratxa.
  select participant_id as pid, occurred_at as t,id,challenge_id,owner_id,is_conquest,
    duel_result is not null as duel,duel_result<>'draw' as won from events
  union all
  select rival_id,occurred_at,id,challenge_id,owner_id,false,true,false from events where rival_id is not null
), duels as (
  select *,count(*) filter(where not won) over (partition by pid order by t,id) as streak
  from plays where duel
), trials as (
  select *,row_number() over w as n,count(*) filter(where is_conquest) over w as wins
  from plays where pid<>owner_id window w as (partition by pid,challenge_id order by t,id)
), approvals as (
  select pid,id,min(t) as t from (
    select validator_id as pid,attempt_id as id,reviewed_at as t
    from public.reviews where season_year=y and decision='approved'
    union all
    select validator_id,attempt_id,validated_at from public.validations where season_year=y
  ) votes join events using(id) group by pid,id
), targets as (
  select l.pid,m.name,m.goal from limits l cross join lateral (values
    ('Primera sang',1),('Conqueridor',least(5,l.total)),('Fortalesa',90),
    ('Destronador',least(3,l.group_size)),('Invicte',5),('La revenja',1),
    ('Multidisciplinari',least(3,l.categories)),('Llarga vida al rei',100),
    ('Àrbitre',10),('Col·leccionista',least(10,l.others)),('Perseverant',6)
  ) m(name,goal)
), milestones(pid,name,n,t) as (
  select pid,'Primera sang',total,t from captures
  union all select pid,'Conqueridor',crowns,t from balances
  union all select f.pid,'Fortalesa',floor(extract(epoch from (until_t-t))/86400),t+interval '2160 hours'
    from fortress f join limits l using(pid) where kept=l.own and l.own>0
  union all select pid,'Destronador',by_owner,t from captures
  union all select pid,'Invicte',row_number() over(partition by pid,streak order by t,id),t from duels where won
  union all select participant_id,'La revenja',1,occurred_at from events where recovered
  union all select pid,'Multidisciplinari',row_number() over(partition by pid order by t,id),t
    from captures where by_category=1
  union all select pid,'Llarga vida al rei',floor(days),t+interval '2400 hours' from durations
  union all select pid,'Àrbitre',row_number() over(partition by pid order by t,id),t from approvals
  union all select pid,'Col·leccionista',total,t from captures
  union all select pid,'Perseverant',case when is_conquest and n>=6 then 6 else least(n,5) end,t
    from trials where wins=0 or (is_conquest and n>=6)
), progress as (
  select g.pid,g.name,g.goal,least(g.goal,coalesce(max(m.n),0)) as reached,
    min(m.t) filter(where m.n>=g.goal and g.goal>0) as earned_at
  from targets g left join milestones m using(pid,name) group by g.pid,g.name,g.goal
), awards as (
  select pid,jsonb_object_agg(name,jsonb_build_object('goal',goal,'progress',reached,'earned_at',earned_at)) as medals
  from progress group by pid
)
select a.pid,coalesce(floor(sum(d.days)),0)::bigint,coalesce(floor(max(d.days)),0)::int,a.medals
from awards a left join durations d using(pid) group by a.pid,a.medals
$$;

revoke all on function public.season_insights from public,anon,authenticated;
grant execute on function public.season_insights to authenticated;

-- Un punt per dia amb activitat o altes. Recalculem els segons llocs
-- només els dies que canvia alguna marca en aquell repte.
create function public.score_history(y integer)
returns table(participant_id text, history jsonb)
language sql stable security invoker set search_path = '' as $$
with events as materialized (
  select *, (occurred_at at time zone 'Europe/Madrid')::date as day
  from public.season_activity where season_year=y and occurred_at<=statement_timestamp()
), origins as (
  select c.id,c.owner_id,least((c.opened at time zone 'Europe/Madrid')::date,min(e.day)) as day
  from public.challenge_origins c left join events e on e.challenge_id=c.id
  where c.season_year=y group by c.id,c.owner_id,c.opened
), marks as (
  select o.day,c.id,c.owner_id as pid,c.owner_id,
    case when c.higher_is_better then c.initial_record else -c.initial_record end as merit
  from origins o join public.challenges c on c.season_year=y and c.id=o.id where c.kind='record'
  union all
  select e.day,e.challenge_id,e.participant_id,e.owner_id,case when c.higher_is_better then e.record else -e.record end
  from events e join public.challenges c on c.season_year=y and c.id=e.challenge_id where c.kind='record'
), bests as (
  select day,id,pid,owner_id,max(max(merit)) over w as best,lead(day) over w as next_day
  from marks group by day,id,pid,owner_id window w as (partition by id,pid order by day)
), dates as (
  select id,day,lead(day) over (partition by id order by day) as next_day from marks group by id,day
), places as (
  select d.day,d.next_day,b.pid,b.owner_id,rank() over (partition by d.id,d.day order by b.best desc) as place
  from dates d join bests b on d.id=b.id and d.day>=b.day and (b.next_day is null or d.day<b.next_day)
), seconds as (
  select * from places where place=2 and pid<>owner_id
), deltas(day,pid,crowns,conquests,extra) as (
  select day,owner_id,1,0,0 from origins
  union all select day,participant_id,1,0,0 from events where crown_changed
  union all select day,previous_champion_id,-1,0,0 from events where crown_changed
  union all select day,participant_id,0,1,
    case when row_number() over(partition by participant_id,owner_id order by occurred_at,id)=3 then 5 else 0 end
    from events where is_conquest
  union all select day,pid,0,0,2 from seconds
  union all select next_day,pid,0,0,-2 from seconds where next_day is not null
), calendar as (
  select day from events union select day from origins
  union select starts_on from public.seasons where year=y
), scores as (
  select p.participant_id as pid,c.day,
    sum(coalesce(sum(d.crowns),0)) over w as crowns,
    sum(coalesce(sum(d.conquests),0)) over w as conquests,
    sum(coalesce(sum(10*d.crowns+5*d.conquests+d.extra),0)) over w as points
  from public.season_participants p cross join calendar c
  left join deltas d on d.pid=p.participant_id and d.day=c.day
  where p.season_year=y and c.day<=(statement_timestamp() at time zone 'Europe/Madrid')::date
  group by p.participant_id,c.day window w as (partition by p.participant_id order by c.day)
), ranked as (
  select *,rank() over(partition by day order by points desc,crowns desc,conquests desc) as position from scores
)
select pid,jsonb_agg(jsonb_build_object('day',day,'points',points,'position',position) order by day)
from ranked group by pid
$$;

revoke all on function public.score_history from public,anon,authenticated;
grant execute on function public.score_history to authenticated;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  season_year integer not null,
  participant_id text not null,
  kind text not null check (kind in ('lost','recovered','duel','witness','proof','approved','rejected','medal')),
  subject text not null,
  challenge_id text,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  foreign key (season_year,participant_id) references public.season_participants on delete cascade,
  foreign key (season_year,challenge_id) references public.challenges on delete cascade,
  unique(season_year,participant_id,kind,subject)
);
alter table public.notifications enable row level security;
revoke all on public.notifications from public,anon,authenticated;
grant select on public.notifications to authenticated;
create policy inbox on public.notifications for select to authenticated using (
  participant_id=(select competition_private.my_participant_id())
  and season_year in (select competition_private.my_seasons())
);
create trigger signal_change after insert or update or delete on public.notifications
  for each row execute function competition_private.signal_change();

create function public.read_notifications(y integer, notification_id uuid default null)
returns void language sql security definer set search_path='' as $$
  select 1 from public.seasons where year=y and year in (select competition_private.my_seasons()) for update;
  update public.notifications set read_at=statement_timestamp()
  where season_year=y and participant_id=(select competition_private.my_participant_id())
    and season_year in (select competition_private.my_seasons())
    and read_at is null and (notification_id is null or id=notification_id)
$$;
revoke all on function public.read_notifications from public,anon,authenticated;
grant execute on function public.read_notifications to authenticated;

create function competition_private.notify_request() returns trigger
language plpgsql security definer set search_path='' as $$
declare a public.attempts;
begin
  if tg_table_name='duels' then
    insert into public.notifications(season_year,participant_id,kind,subject,challenge_id)
    values(new.season_year,new.defender_id,'duel',new.id::text,new.challenge_id) on conflict do nothing;
    return null;
  end if;
  select * into strict a from public.attempts where season_year=new.season_year and id=new.attempt_id;
  if tg_table_name='witnesses' then
    insert into public.notifications(season_year,participant_id,kind,subject,challenge_id)
    values(a.season_year,new.participant_id,'witness',a.id,a.challenge_id) on conflict do nothing;
  elsif tg_table_name='proofs' then
    insert into public.notifications(season_year,participant_id,kind,subject,challenge_id)
    select a.season_year,p.participant_id,'proof',a.id,a.challenge_id from public.season_participants p
    where p.season_year=a.season_year and p.participant_id<>a.participant_id
      and p.participant_id is distinct from a.defender_id
      and not exists(select from public.witnesses w where (w.season_year,w.attempt_id,w.participant_id)
        =(a.season_year,a.id,p.participant_id))
    on conflict do nothing;
  elsif not new.disputed and a.submitted_by is not null then
    insert into public.notifications(season_year,participant_id,kind,subject,challenge_id)
    select a.season_year,p.participant_id,new.decision,a.id,a.challenge_id from public.season_participants p
    where p.season_year=a.season_year and p.participant_id in (a.participant_id,a.defender_id)
    on conflict do nothing;
  end if;
  return null;
end $$;

create trigger notify_duel after insert on public.duels for each row execute function competition_private.notify_request();
create trigger notify_witness after insert on public.witnesses for each row execute function competition_private.notify_request();
create trigger notify_proof after insert on public.proofs for each row when (new.position=1)
  execute function competition_private.notify_request();
create trigger notify_result after insert or update on public.validations for each row execute function competition_private.notify_request();

-- Un desacord o una validació retroactiva poden retirar fites o canviar-ne la data.
create function competition_private.sync_awards(y integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform from public.seasons where year=y for update;
  with awards as materialized (
    select i.participant_id,m.key as subject,(m.value->>'earned_at')::timestamptz as earned
    from public.season_insights(y) i cross join lateral jsonb_each(i.medals) m
    where m.value->>'earned_at' is not null
  ), obsolete as (
    delete from public.notifications n where n.season_year=y and kind='medal'
      and not exists(select from awards a where (a.participant_id,a.subject)=(n.participant_id,n.subject))
  )
  insert into public.notifications(season_year,participant_id,kind,subject,created_at)
  select y,participant_id,'medal',subject,earned from awards
  on conflict(season_year,participant_id,kind,subject) do update set created_at=excluded.created_at
    where notifications.created_at<>excluded.created_at;
end $$;

create function competition_private.sync_transfers(y integer) returns void
language sql security definer set search_path='' as $$
  with transfers as materialized (
    select id,challenge_id,previous_champion_id,participant_id,recovered,occurred_at
    from public.season_activity where season_year=y and crown_changed
  ), alerts as (
    select previous_champion_id as pid,'lost' as kind,id,challenge_id,occurred_at from transfers
    union all
    select participant_id,'recovered',id,challenge_id,occurred_at from transfers where recovered
  ), obsolete as (
    delete from public.notifications n where season_year=y and kind in ('lost','recovered')
      and not exists(select from alerts a where (a.pid,a.kind,a.id)=(n.participant_id,n.kind,n.subject))
  )
  insert into public.notifications(season_year,participant_id,kind,subject,challenge_id,created_at)
  select y,pid,kind,id,challenge_id,occurred_at from alerts on conflict do nothing
$$;

create function competition_private.sync_results() returns trigger
language plpgsql security definer set search_path='' as $$
declare y integer;
begin
  for y in select distinct season_year from changed order by season_year loop
    if tg_table_name='validations' then
      perform competition_private.sync_transfers(y);
    elsif tg_table_name='reviews' then
      if not exists (select from changed r join public.validations v using(season_year,attempt_id)
        where r.season_year=y and r.decision='approved' and v.decision='approved' and not v.disputed)
      then continue; end if;
    end if;
    perform competition_private.sync_awards(y);
  end loop;
  return null;
end $$;

-- La primera decisió arriba després del vot. Un segon vot coincident no
-- modifica validations però pot desbloquejar Àrbitre.
create trigger award_insert after insert on public.validations referencing new table as changed
  for each statement execute function competition_private.sync_results();
create trigger award_update after update on public.validations referencing new table as changed
  for each statement execute function competition_private.sync_results();
create trigger award_vote after insert on public.reviews referencing new table as changed
  for each statement execute function competition_private.sync_results();
create trigger award_challenge after update on public.proposals referencing new table as changed
  for each statement execute function competition_private.sync_results();

create function competition_private.check_time_awards() returns void
language plpgsql security definer set search_path='' as $$
declare y integer;
begin
  for y in select year from public.seasons where
    (statement_timestamp() at time zone 'Europe/Madrid')::date between starts_on and ends_on+1 order by year
  loop
    perform competition_private.sync_awards(y);
  end loop;
end $$;
revoke all on function competition_private.notify_request,competition_private.sync_awards,competition_private.sync_transfers,
  competition_private.sync_results,competition_private.check_time_awards from public,anon,authenticated;

do $$
declare y integer;
begin
  for y in select year from public.seasons order by year loop
    perform competition_private.sync_awards(y);
    perform competition_private.sync_transfers(y);
  end loop;
  if exists(select from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('challenge-365-awards','7 * * * *','select competition_private.check_time_awards()');
  else
    raise warning 'Sense pg_cron. Programa competition_private.check_time_awards() al servidor.';
  end if;
end $$;
commit;
