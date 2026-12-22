begin;

alter table public.seasons add column medal_league boolean not null default false;
alter table public.seasons alter column medal_league set default true;
alter table public.seasons add constraint calendar_year check (not medal_league or
  (starts_on = make_date(year,1,1) and ends_on = make_date(year,12,31)));

create or replace view public.my_competitions with (security_invoker=true) as
select s.year,s.starts_on,s.ends_on,case when not medal_league then 10 end as crown_points,
  case when not medal_league then 5 end as conquest_points,sp.participant_id,sp.role,
  (now() at time zone 'Europe/Madrid')::date as today, medal_league
from public.seasons s join public.season_participants sp on sp.season_year=s.year
where sp.participant_id=(select competition_private.my_participant_id());

-- Les RPC antigues continuen funcionant exclusivament a les edicions anteriors.
alter function competition_private.actor(integer,boolean,boolean) rename to season_member;
create function competition_private.actor(y integer, admin_only boolean default false, planning boolean default false)
returns text language plpgsql security definer set search_path='' as $$
declare who text := competition_private.season_member(y,admin_only,planning);
begin
  if y<=2026 or (select medal_league from public.seasons where year=y) then
    raise exception 'Aquesta operació no està disponible en aquesta edició.';
  end if;
  return who;
end $$;
revoke all on function competition_private.actor from public,anon,authenticated;

create table competition_private.medals (
  season_year integer not null,
  id uuid primary key default gen_random_uuid(),
  leader text not null,
  value integer not null check(value in (2,3,4)),
  title text not null check(length(btrim(title)) between 1 and 100),
  rules text not null check(length(btrim(rules)) between 1 and 5000),
  champion text not null,
  votes text[] not null,
  unique(season_year,leader,value),
  unique(season_year,id),
  foreign key(season_year,leader) references public.season_participants,
  foreign key(season_year,champion) references public.season_participants
);

create table competition_private.matches (
  id bigint generated always as identity primary key,
  season_year integer not null,
  medal uuid not null,
  challenger text not null,
  defender text not null check(defender<>challenger),
  crown boolean not null,
  requested timestamptz not null default clock_timestamp(),
  scheduled timestamptz not null,
  place text not null check(length(btrim(place)) between 1 and 200),
  proposed_by text not null,
  status text not null default 'pending' check(status in ('pending','accepted','finished','declined','expired')),
  winner text check(winner in (challenger,defender)),
  finished timestamptz,
  earned boolean not null default false,
  report jsonb,
  review jsonb,
  transferred boolean not null default false,
  foreign key(season_year,medal) references competition_private.medals(season_year,id),
  foreign key(season_year,challenger) references public.season_participants,
  foreign key(season_year,defender) references public.season_participants
);
create unique index one_medal on competition_private.matches(medal,winner) where earned;
create unique index one_request on competition_private.matches(medal,challenger,crown)
  where status in ('pending','accepted');
alter table competition_private.medals enable row level security;
alter table competition_private.matches enable row level security;
create trigger signal_change after insert or update or delete on competition_private.medals
  for each row execute function competition_private.signal_change();
create trigger signal_change after insert or update or delete on competition_private.matches
  for each row execute function competition_private.signal_change();

create function public.league_medal(y integer, owner_id text, points integer, activity text, instructions text)
returns void language plpgsql security definer set search_path='' as $$
declare who text := competition_private.season_member(y,false,true);
begin
  if not exists(select from public.seasons where year=y and medal_league
      and starts_on > (clock_timestamp() at time zone 'Europe/Madrid')::date)
    then raise exception 'Les activitats es defineixen abans de començar la lliga.'; end if;
  if who is distinct from owner_id and not exists(select from public.season_participants
    where season_year=y and participant_id=who and role='admin')
    then raise exception 'Només el líder o un administrador pot proposar aquesta activitat.'; end if;
  insert into competition_private.medals(season_year,leader,value,title,rules,champion,votes)
    values(y,owner_id,points,btrim(activity),btrim(instructions),owner_id,array[who])
    on conflict(season_year,leader,value) do update set title=excluded.title,rules=excluded.rules,
      votes=excluded.votes,id=excluded.id;
end $$;

create function public.league_vote(y integer, target uuid)
returns void language plpgsql security definer set search_path='' as $$
declare who text := competition_private.season_member(y,false,true);
begin
  update competition_private.medals set votes=array_append(votes,who)
    where season_year=y and id=target and not who=any(votes)
    and (clock_timestamp() at time zone 'Europe/Madrid')::date < make_date(y,1,1);
  if not found then raise exception 'No es pot aprovar aquesta proposta.'; end if;
end $$;

create function public.league_match(y integer, operation text, target uuid default null,
  for_crown boolean default false, game bigint default null, meeting timestamp default null,
  venue text default null, victor text default null)
returns void language plpgsql security definer set search_path='' as $$
declare
  who text := competition_private.season_member(y);
  m competition_private.medals;
  g competition_private.matches;
  rival text;
  instant timestamptz := clock_timestamp();
  appointment timestamptz := meeting at time zone 'Europe/Madrid';
begin
  if not exists(select from public.seasons where year=y and medal_league)
    then raise exception 'Edició incorrecta.'; end if;
  if operation in ('request','offer') and (meeting is null or appointment<=instant
    or extract(year from meeting)<>y or appointment at time zone 'Europe/Madrid' <> meeting
    or coalesce(btrim(venue),'')='')
    then raise exception 'Tria un lloc i una hora futura dins de la temporada.'; end if;
  if operation='request' then
    select * into m from competition_private.medals where id=target and season_year=y;
    if not found or exists(select from public.season_participants where season_year=y and not participant_id=any(m.votes))
      then raise exception 'Cal l’aprovació de tot el grup.'; end if;
    rival := case when for_crown then m.champion else m.leader end;
    if who=rival or for_crown is distinct from (who=m.leader or exists(
        select from competition_private.matches where medal=m.id and winner=who and earned))
      then raise exception 'No pots optar a aquest repte.'; end if;
    insert into competition_private.matches(season_year,medal,challenger,defender,crown,scheduled,place,proposed_by)
      values(y,m.id,who,rival,for_crown,appointment,btrim(venue),who);
    return;
  end if;

  select * into g from competition_private.matches where season_year=y and id=game;
  if not found or g.status not in ('pending','accepted') then raise exception 'Repte no disponible.'; end if;
  select * into strict m from competition_private.medals where id=g.medal;
  if operation='decline' and g.status='pending' and who=g.defender and exists(
    select from competition_private.matches where medal=g.medal and defender=who and report is not null
      and review->>'decision' is distinct from 'rejected'
      and (report->>'at')::timestamptz>instant-interval '48 hours') then
    update competition_private.matches set status='declined' where id=game;
  elsif operation='offer' and who in (g.challenger,g.defender) and g.status='pending' then
    update competition_private.matches set scheduled=appointment,place=btrim(venue),proposed_by=who where id=game;
  elsif operation='accept' and g.status='pending' and who in (g.challenger,g.defender)
    and who<>g.proposed_by and g.scheduled>instant then
    update competition_private.matches set status='accepted' where id=game;
  else
    raise exception 'Acció no permesa o cita caducada. Revisa el repte.';
  end if;
end $$;

create or replace function public.reserve_proofs(y integer, extensions text[])
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.season_member(y);
  ext text;
  paths text[] := '{}';
  filename text;
begin
  if cardinality(extensions) not between 1 and 5 then raise exception 'Màxim de cinc proves.'; end if;
  foreach ext in array extensions loop
    if ext not in ('webp','jpg','mp4','webm') then raise exception 'Format incompatible.'; end if;
    filename := y || '/' || who || '/' || gen_random_uuid() || '.' || ext;
    insert into competition_private.uploads(path,season_year,uploader) values (filename,y,who);
    paths := array_append(paths,filename);
  end loop;
  return paths;
end $$;


-- El líder declara el resultat. Només una validació neutral el fa oficial.
create function public.league_submit(y integer, game bigint, victor text, request_id uuid,
  witnesses text[], files text[], links text[], comments text)
returns text language plpgsql security definer set search_path='' as $$
declare
  who text := competition_private.season_member(y);
  g competition_private.matches;
  item text;
  meta jsonb;
  evidence jsonb := '[]';
  instant timestamptz := clock_timestamp();
begin
  select * into g from competition_private.matches where season_year=y and id=game;
  if not found or not exists(select from competition_private.medals where id=g.medal and leader=who)
    then raise exception 'Només el líder pot registrar el duel.'; end if;
  if g.report->>'id'=request_id::text then return 'already_registered'; end if;
  if g.status<>'accepted' or g.scheduled>instant or victor is null or victor not in(g.challenger,g.defender)
    or request_id is null or length(comments)>2000 then raise exception 'Resultat no disponible.'; end if;
  if exists(select from competition_private.matches where medal=g.medal and report is not null and review is null)
    then raise exception 'Primer cal validar el duel anterior de la mateixa activitat.'; end if;
  if witnesses is null or files is null or links is null or cardinality(files)+cardinality(links)>5
    or cardinality(witnesses)+cardinality(files)+cardinality(links)=0
    then raise exception 'Cal un testimoni neutral o una prova. Màxim cinc proves.'; end if;
  if exists(select from unnest(witnesses) w where w in (g.challenger,g.defender) or not exists(
    select from public.season_participants where season_year=y and participant_id=w))
    then raise exception 'El testimoni ha de ser un tercer participant.'; end if;
  foreach item in array files loop
    update competition_private.uploads set state='linked' where path=item and uploader=who and season_year=y and state='open';
    if not found then raise exception 'Reserva de prova no disponible.'; end if;
    select metadata into meta from storage.objects where bucket_id='challenge-proofs' and name=item and owner_id=auth.uid()::text;
    if not competition_private.valid_file(item,meta) then raise exception 'Fitxer absent o incompatible.'; end if;
    evidence:=evidence||jsonb_build_object('path',item,'mime',meta->>'mimetype','bytes',meta->>'size');
  end loop;
  foreach item in array links loop
    if item is null or item !~* '^https?://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'
      or substring(lower(item) from '^https?://[^/:?#]+:([0-9]+)')::integer > 65535
      or position(chr(92) in item)>0 then raise exception 'Enllaç HTTP o HTTPS no vàlid.'; end if;
    evidence:=evidence||jsonb_build_object('url',item);
  end loop;
  update competition_private.matches set review=null,report=jsonb_build_object(
    'id',request_id,'victor',victor,'at',instant,'witnesses',witnesses,'proofs',evidence,'comments',comments)
    where id=game;
  insert into public.notifications(season_year,participant_id,kind,subject)
    select y,participant_id,case when participant_id=any(witnesses) then 'witness' else 'proof' end,
      game||':'||request_id from public.season_participants where season_year=y
      and participant_id not in(g.challenger,g.defender) and (participant_id=any(witnesses) or evidence<>'[]');
  return 'submitted';
end $$;

create function public.league_review(y integer, game bigint, submission uuid, approve boolean, reason text)
returns void language plpgsql security definer set search_path='' as $$
declare
  who text := competition_private.season_member(y);
  g competition_private.matches;
  m competition_private.medals;
  victor text;
  took boolean;
  resolution boolean;
begin
  select * into g from competition_private.matches where season_year=y and id=game;
  if not found or g.status<>'accepted' or g.report is null or submission is null
    or g.report->>'id'<>submission::text or who in(g.challenger,g.defender) or approve is null
    then raise exception 'Cal una validació neutral del resultat pendent.'; end if;
  resolution:=g.review is not null;
  if resolution then
    if g.review->>'decision'<>'rejected' or not exists(select from public.season_participants
      where season_year=y and participant_id=who and role='admin') or exists(
        select from competition_private.matches where medal=g.medal and id<>game and
          ((report is not null and review is null) or finished>(g.report->>'at')::timestamptz))
      then raise exception 'No es pot resoldre aquest desacord.'; end if;
  elsif not ((g.report->'witnesses') ? who) and jsonb_array_length(g.report->'proofs')=0
    then raise exception 'Cal ser testimoni o revisar una prova.'; end if;
  if (not approve or resolution) and nullif(btrim(reason),'') is null then raise exception 'Indica el motiu.'; end if;
  select * into strict m from competition_private.medals where id=g.medal;
  victor:=g.report->>'victor';
  took:=approve and victor=g.challenger and g.defender=m.champion;
  update competition_private.matches set
    review=jsonb_build_object('by',who,'reason',reason,'decision',case when approve then 'approved' else 'rejected' end,
      'at',clock_timestamp(),'resolved',resolution),
    status=case when approve then 'finished' else 'accepted' end,
    finished=case when approve then (g.report->>'at')::timestamptz end,
    winner=case when approve then victor end,
    earned=approve and not g.crown and victor=g.challenger,transferred=took where id=game;
  if took then
    update competition_private.medals set champion=victor where id=m.id;
    update competition_private.matches set status='expired'
      where medal=m.id and crown and status in ('pending','accepted');
    insert into public.notifications(season_year,participant_id,kind,subject) values(y,g.defender,'lost',game||':'||submission);
    if victor=m.leader or exists(select from competition_private.matches where medal=m.id and id<>game and transferred and winner=victor) then
      insert into public.notifications(season_year,participant_id,kind,subject) values(y,victor,'recovered',game||':'||submission);
    end if;
  end if;
  insert into public.notifications(season_year,participant_id,kind,subject)
    select y,participant_id,case when approve then 'approved' else 'rejected' end,game||':'||submission||':'||resolution
    from public.season_participants where season_year=y and participant_id in(g.challenger,g.defender,m.leader);
end $$;

create function competition_private.league_invite() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.notifications(season_year,participant_id,kind,subject)
    values(new.season_year,case when new.proposed_by=new.defender then new.challenger else new.defender end,
      'duel',new.id||':'||gen_random_uuid());
  return null;
end $$;
revoke all on function competition_private.league_invite from public,anon,authenticated;
create trigger league_invite after insert or update of scheduled on competition_private.matches
  for each row execute function competition_private.league_invite();

-- Una sola instantània per a la classificació, el calendari i les col·leccions.
create function public.league_state(y integer)
returns jsonb language sql stable security definer set search_path='' as $$
with edition as (
  select ends_on < (now() at time zone 'Europe/Madrid')::date as closed
  from public.seasons where year=y and medal_league and year in (select competition_private.my_seasons())
), members as (
  select participant_id from public.season_participants where season_year=y
), games as (
  select * from competition_private.matches where season_year=y
), awards as (
  select g.medal,g.winner,g.finished,m.value,
    (row_number() over(partition by medal order by finished,g.id)=1)::int as first_bonus,
    case when e.closed and m.champion=g.winner then m.value else 0 end as king_bonus
  from games g join competition_private.medals m on m.id=g.medal cross join edition e where g.earned
), defenses as (
  -- El líder no guanya una medalla pròpia ni competeix per FIRST.
  select leader,sum(2*value) as defense_points
  from competition_private.medals m cross join edition e
  where season_year=y and e.closed and champion=leader
    and not exists(select from members where not participant_id=any(m.votes))
  group by leader
), totals as (
  select participant_id,count(a.medal) as medals,max(a.finished) as last_medal,
    coalesce(defense_points,0) as defense_points,
    coalesce(sum(value+first_bonus+king_bonus),0)+coalesce(defense_points,0) as points
  from members left join awards a on winner=participant_id left join defenses on leader=participant_id
  group by participant_id,defense_points
), ranking as (
  select *,rank() over(order by points desc,medals desc,last_medal asc) as position from totals
)
select jsonb_build_object(
  'as_of',now(),'ranking',(select jsonb_agg(r order by position,participant_id) from ranking r),
  'medals',coalesce((select jsonb_agg(m order by leader,value) from competition_private.medals m where season_year=y),'[]'),
  'awards',coalesce((select jsonb_agg(a order by finished) from awards a),'[]'),
  'matches',coalesce((select jsonb_agg(g order by coalesce(finished,requested) desc,id desc) from games g),'[]')
) from edition
$$;

revoke all on function public.league_medal,public.league_vote,public.league_match,public.league_state,public.league_submit,public.league_review
  from public,anon,authenticated;
grant execute on function public.league_medal,public.league_vote,public.league_match,public.league_state,public.league_submit,public.league_review
  to authenticated;

-- Conserva les inscripcions i rols que ja s’hagin creat per al 2027.
insert into public.seasons(year,starts_on,ends_on,crown_points,conquest_points)
select 2027,'2027-01-01','2027-12-31',0,0 where exists(select from public.seasons where year in (2026,2027))
on conflict(year) do update set medal_league=true,starts_on=excluded.starts_on,ends_on=excluded.ends_on;

insert into public.season_participants(season_year,participant_id,role)
select 2027,participant_id,role from public.season_participants where season_year=2026
on conflict do nothing;
commit;
