begin;

-- Propostes separades perquè només un repte aprovat tingui una corona.
create table public.proposals (
  season_year integer not null,
  id text primary key default gen_random_uuid()::text,
  owner_id text not null,
  category_id text not null references public.categories(id),
  title text not null check (btrim(title) <> ''),
  description text not null check (btrim(description) <> ''),
  rules text not null check (btrim(rules) <> ''),
  mode text not null check (mode in ('high','low','duel')),
  unit text,
  initial_record numeric,
  state text not null default 'pending' check (state in ('pending','approved','rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  reason text,
  foreign key (season_year, owner_id) references public.season_participants,
  foreign key (season_year, reviewed_by) references public.season_participants,
  check (case when mode = 'duel' then unit is null and initial_record is null
              else nullif(btrim(unit),'') is not null and initial_record is not null
                   and initial_record >= 0 and initial_record < 'Infinity' end)
);

create table public.duels (
  season_year integer not null,
  id uuid primary key default gen_random_uuid(),
  challenge_id text not null,
  challenger_id text not null,
  defender_id text not null check (challenger_id <> defender_id),
  requested_at timestamptz not null default clock_timestamp(),
  scheduled_on date not null,
  accepted_at timestamptz,
  attempt_id text,
  foreign key (season_year, challenge_id) references public.challenges,
  foreign key (season_year, challenger_id) references public.season_participants,
  foreign key (season_year, defender_id) references public.season_participants,
  foreign key (season_year, attempt_id) references public.attempts,
  unique (season_year, attempt_id)
);
create index duels_player_idx on public.duels(season_year,challenge_id,challenger_id,requested_at);
create index proposals_owner_idx on public.proposals(season_year,owner_id,state);

alter table public.attempts add column comments text, add column submitted_by text,
  add foreign key (season_year, submitted_by) references public.season_participants;
alter table public.validations add column disputed boolean not null default false,
  add column resolved boolean not null default false;

create table public.witnesses (
  season_year integer not null,
  attempt_id text not null,
  participant_id text not null,
  primary key (season_year, attempt_id, participant_id),
  foreign key (season_year, attempt_id) references public.attempts,
  foreign key (season_year, participant_id) references public.season_participants
);

create table public.reviews (
  season_year integer not null,
  attempt_id text not null,
  validator_id text not null,
  decision text not null check (decision in ('approved','rejected')),
  notes text,
  resolution boolean not null,
  reviewed_at timestamptz not null default clock_timestamp(),
  primary key (season_year, attempt_id, validator_id, resolution),
  foreign key (season_year, attempt_id) references public.attempts,
  foreign key (season_year, validator_id) references public.season_participants,
  check (decision = 'approved' or nullif(btrim(notes),'') is not null)
);

create table public.proofs (
  season_year integer not null,
  attempt_id text not null,
  position smallint not null check (position between 1 and 5),
  url text,
  path text unique,
  mime text,
  bytes bigint,
  primary key (season_year, attempt_id, position),
  foreign key (season_year, attempt_id) references public.attempts,
  check (num_nonnulls(url,path) = 1)
);

do $$
declare t text;
begin
  foreach t in array array['proposals','duels','witnesses','reviews','proofs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy edition_read on public.%I for select to authenticated
      using (season_year in (select competition_private.my_seasons()))', t);
  end loop;
end $$;

-- El catàleg també ha de funcionar en una edició sense reptes.
alter policy member_read on public.categories using (exists (select competition_private.my_seasons()));
create policy game_read on public.attempts for select to authenticated using (
  submitted_by is not null and season_year in (select competition_private.my_seasons())
);
create policy game_read on public.validations for select to authenticated using (
  season_year in (select competition_private.my_seasons()) and exists (
    select from public.reviews r where (r.season_year,r.attempt_id) = (validations.season_year,validations.attempt_id)
  )
);

-- Les mutacions de la mateixa edició comparteixen un bloqueig transaccional.
create function competition_private.actor(y integer, admin_only boolean default false, planning boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.my_participant_id();
  s public.seasons;
  today date;
begin
  if not exists (select from public.season_participants
    where season_year = y and participant_id = who and (not admin_only or role = 'admin'))
    then raise exception 'No tens permís en aquesta edició.'; end if;
  select * into strict s from public.seasons where year = y for update;
  today := (clock_timestamp() at time zone 'Europe/Madrid')::date;
  if today > s.ends_on or (not planning and today < s.starts_on)
    then raise exception 'Fora del període de competició.'; end if;
  return who;
end $$;

create function public.propose_challenge(y integer, title text, description text, category text,
  rules text, mode text, unit text, initial numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.actor(y,false,true);
  proposal text;
begin
  if (select count(*) from public.challenges where season_year=y and owner_id=who)
     + (select count(*) from public.proposals where season_year=y and owner_id=who and state='pending') >= 3
    then raise exception 'Ja tens tres reptes aprovats o pendents.'; end if;
  insert into public.proposals(season_year,owner_id,title,description,category_id,rules,mode,unit,initial_record)
  values (y,who,btrim(title),btrim(description),category,btrim(rules),mode,btrim(unit),initial)
  returning id into proposal;
  return proposal;
end $$;

create function public.review_challenge(y integer, proposal text, approve boolean, reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.actor(y,true,true);
  p public.proposals;
  free_slot smallint;
begin
  select * into p from public.proposals where season_year=y and id=proposal and state='pending';
  if not found or approve is null then raise exception 'Proposta no disponible.'; end if;
  if approve then
    select min(i) into free_slot from generate_series(1,3) i
    where not exists (select from public.challenges where season_year=y and owner_id=p.owner_id and slot=i);
    if free_slot is null then raise exception 'No hi caben més reptes.'; end if;
    insert into public.challenges(season_year,id,owner_id,slot,category_id,title,description,rules,
      kind,unit,higher_is_better,initial_record)
    values (y,p.id,p.owner_id,free_slot,p.category_id,p.title,p.description,p.rules,
      case when p.mode='duel' then 'duel' else 'record' end,p.unit,
      case when p.mode <> 'duel' then p.mode='high' end,p.initial_record);
  elsif nullif(btrim(reason),'') is null then raise exception 'Indica el motiu del rebuig.';
  end if;
  update public.proposals set state=case when approve then 'approved' else 'rejected' end,
    reviewed_by=who, reviewed_at=clock_timestamp(), reason=review_challenge.reason where id=p.id;
end $$;

create function competition_private.freeze_rules() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select from public.seasons where year=old.season_year
    and starts_on <= (clock_timestamp() at time zone 'Europe/Madrid')::date)
    then raise exception 'Les normes ja estan tancades.'; end if;
  return new;
end $$;
create trigger freeze_rules before update of rules, kind, higher_is_better, initial_record, unit, owner_id
on public.challenges for each row execute function competition_private.freeze_rules();

-- L'ordre és el de la prova, no el d'arribada de les confirmacions.
create view public.official_results with (security_invoker=true) as
select a.*, c.owner_id, c.higher_is_better, c.initial_record,
  case when c.higher_is_better then a.record else -a.record end as merit
from public.attempts a
join public.validations v on (v.season_year,v.attempt_id)=(a.season_year,a.id)
join public.challenges c on (c.season_year,c.id)=(a.season_year,a.challenge_id)
join public.seasons s on s.year=a.season_year
where v.decision='approved' and not v.disputed and v.validated_at>=a.occurred_at
  and (a.occurred_at at time zone 'Europe/Madrid')::date between s.starts_on and s.ends_on;

create or replace view public.challenge_activity with (security_invoker=true) as
with recursive ordered as (
  select a.*, row_number() over timeline as step,
    case when duel_result='defender' then defender_id else participant_id end as scorer,
    case duel_result when 'defender' then participant_id when 'challenger' then defender_id end as defeated,
    max(merit) filter (where participant_id=owner_id) over timeline as owner_best
  from public.official_results a
  window timeline as (partition by season_year,challenge_id order by occurred_at,id)
), progression as (
  select season_year, id as challenge_id, 0::bigint as step, owner_id as champion_id,
    initial_record as record, null::text as previous_champion_id, null::numeric as previous_record,
    false as advanced, false as beat_owner
  from public.challenges
  union all
  select p.season_year,p.challenge_id,a.step,
    case when r.advanced then a.scorer else p.champion_id end,
    case when r.advanced then a.record else p.record end,
    p.champion_id,p.record,r.advanced,
    a.scorer<>a.owner_id and case when a.kind='duel'
      then coalesce(a.defeated=a.owner_id,false)
      else a.merit > greatest(a.owner_best,case when a.higher_is_better then a.initial_record else -a.initial_record end)
    end
  from progression p join ordered a on (a.season_year,a.challenge_id,a.step)=(p.season_year,p.challenge_id,p.step+1)
  cross join lateral (select case when a.kind='duel'
    then coalesce(a.defeated=p.champion_id,false)
    when a.higher_is_better then a.record>p.record else a.record<p.record end as advanced) r
), events as (
  select p.season_year,p.challenge_id,a.id,a.occurred_at,a.scorer as participant_id,a.record,
    p.previous_champion_id,p.previous_record,
    p.beat_owner and count(*) filter (where p.beat_owner) over
      (partition by p.season_year,p.challenge_id,a.scorer order by p.step)=1 as is_conquest,
    p.advanced,p.previous_champion_id<>p.champion_id as crown_changed
  from progression p join ordered a using(season_year,challenge_id,step)
)
select * from events where advanced or is_conquest;

create or replace view public.current_challenges with (security_invoker=true) as
select c.*, coalesce(e.participant_id,c.owner_id) as champion_id, coalesce(e.record,c.initial_record) as record
from public.challenges c left join (
  select distinct on (season_year,challenge_id) season_year,challenge_id,participant_id,record
  from public.challenge_activity where advanced
  order by season_year,challenge_id,occurred_at desc,id desc
) e on (e.season_year,e.challenge_id)=(c.season_year,c.id);

-- Una sola marca per persona, inclosa la marca fundacional del propietari.
create view public.personal_bests with (security_invoker=true) as
with marks as (
  select season_year, id as challenge_id, owner_id as participant_id, owner_id, initial_record as record,
    case when higher_is_better then initial_record else -initial_record end as merit,
    '-infinity'::timestamptz as occurred_at, '' as id
  from public.challenges where kind='record'
  union all
  select season_year,challenge_id,participant_id,owner_id,record,merit,occurred_at,id
  from public.official_results where kind='record'
), best as (
  select distinct on (season_year,challenge_id,participant_id) *
  from marks order by season_year,challenge_id,participant_id,merit desc,occurred_at,id
)
select season_year,challenge_id,participant_id,owner_id,record,
  rank() over (partition by season_year,challenge_id order by merit desc) as place
from best;

create or replace view public.season_scores with (security_invoker=true) as
with crowns as (
  select season_year,champion_id as participant_id,count(*) as total,
    count(*) filter (where owner_id=champion_id) as own
  from public.current_challenges group by season_year,champion_id
), per_owner as (
  select a.season_year,a.participant_id,c.owner_id,count(distinct a.challenge_id) as n
  from public.challenge_activity a join public.challenges c on (c.season_year,c.id)=(a.season_year,a.challenge_id)
  where a.is_conquest group by a.season_year,a.participant_id,c.owner_id
), conquered as (
  select season_year,participant_id,sum(n)::bigint as total,count(*) filter (where n=3) as bonuses
  from per_owner group by season_year,participant_id
), seconds as (
  select season_year,participant_id,count(*) as total from public.personal_bests
  where place=2 and participant_id<>owner_id group by season_year,participant_id
), totals as (
  select sp.season_year,sp.participant_id,coalesce(c.total,0) as crowns,coalesce(q.total,0) as conquests,
    coalesce(c.own,0) as own_crowns,coalesce(q.bonuses,0) as bonuses,coalesce(b.total,0) as seconds
  from public.season_participants sp left join crowns c using(season_year,participant_id)
  left join conquered q using(season_year,participant_id)
  left join seconds b using(season_year,participant_id)
), scores as (
  select *, 5*(conquests+bonuses) as permanent, 10*crowns+2*seconds as provisional from totals
)
select season_year,participant_id,crowns,conquests,permanent+provisional as points,
  own_crowns,crowns-own_crowns as other_crowns,bonuses,seconds,permanent,provisional,
  rank() over (partition by season_year order by permanent+provisional desc,crowns desc,conquests desc) as position
from scores;

create or replace view public.my_competitions with (security_invoker=true) as
select s.year,s.starts_on,s.ends_on,10 as crown_points,5 as conquest_points,sp.participant_id,sp.role,
  (now() at time zone 'Europe/Madrid')::date as today
from public.seasons s join public.season_participants sp on sp.season_year=s.year
where sp.participant_id=(select competition_private.my_participant_id());

revoke all on public.official_results,public.personal_bests from public,anon,authenticated;
grant select on public.official_results,public.personal_bests to authenticated;

-- Una reserva només es pot vincular una vegada o abandonar. La neteja
-- usa l'API de Storage i mai modifica directament storage.objects.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('challenge-proofs','challenge-proofs',false,20971520,
  array['image/webp','image/jpeg','video/mp4','video/webm']);

create table competition_private.uploads (
  path text primary key,
  season_year integer not null,
  uploader text not null,
  created_at timestamptz not null default clock_timestamp(),
  state text not null default 'open' check (state in ('open','linked','abandoned')),
  foreign key (season_year,uploader) references public.season_participants
);
alter table competition_private.uploads enable row level security;
create index uploads_cleanup_idx on competition_private.uploads(season_year,uploader,state);
revoke all on competition_private.uploads from public, anon, authenticated;

create function public.reserve_proofs(y integer, extensions text[])
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.actor(y);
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

create function public.release_proofs(y integer, paths text[])
returns text[] language plpgsql security definer set search_path = '' as $$
declare who text := competition_private.my_participant_id();
begin
  if not exists (select from public.season_participants where season_year=y and participant_id=who)
    then raise exception 'Sense accés.'; end if;
  perform from public.seasons where year=y for update;
  update competition_private.uploads set state='abandoned'
    where uploader=who and season_year=y and state='open'
    and (path=any(paths) or created_at < now() - interval '24 hours');
  return array(select u.path from competition_private.uploads u
    join storage.objects o on o.bucket_id='challenge-proofs' and o.name=u.path
    where u.season_year=y and u.uploader=who and u.state='abandoned');
end $$;

create function competition_private.proof_access(filename text, operation text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from competition_private.uploads u
    where u.path=filename and u.season_year in (select competition_private.my_seasons())
    and ((operation='read' and u.state='linked')
      or (u.uploader=competition_private.my_participant_id() and
        (operation='read' or (operation='insert' and u.state='open')
          or (operation='delete' and u.state='abandoned'))))
  )
$$;

create function competition_private.valid_file(filename text, meta jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce((meta->>'size')::bigint between 1 and
    case when meta->>'mimetype' like 'image/%' then 2097152 else 20971520 end
    and split_part(filename,'.',2) = case meta->>'mimetype'
      when 'image/webp' then 'webp' when 'image/jpeg' then 'jpg'
      when 'video/mp4' then 'mp4' when 'video/webm' then 'webm' end, false)
$$;

-- Les polítiques restrictives també protegeixen el bucket si n'hi ha de
-- permissives per a altres aplicacions. Storage pot fer una comprovació
-- prèvia sense metadades. La vinculació sempre les exigeix.
create policy proof_read on storage.objects for select to authenticated
  using (bucket_id='challenge-proofs' and competition_private.proof_access(name,'read'));
create policy proof_insert on storage.objects for insert to authenticated
  with check (bucket_id='challenge-proofs' and competition_private.proof_access(name,'insert'));
create policy proof_remove on storage.objects for delete to authenticated
  using (bucket_id='challenge-proofs' and competition_private.proof_access(name,'delete'));
create policy private_anon on storage.objects as restrictive for all to anon
  using (bucket_id<>'challenge-proofs') with check (bucket_id<>'challenge-proofs');
create policy private_read on storage.objects as restrictive for select to authenticated
  using (bucket_id<>'challenge-proofs' or competition_private.proof_access(name,'read'));
create policy private_insert on storage.objects as restrictive for insert to authenticated
  with check (bucket_id<>'challenge-proofs' or (competition_private.proof_access(name,'insert')
    and (metadata->>'size' is null or competition_private.valid_file(name,metadata))));
create policy private_remove on storage.objects as restrictive for delete to authenticated
  using (bucket_id<>'challenge-proofs' or competition_private.proof_access(name,'delete'));
create policy private_immutable on storage.objects as restrictive for update to authenticated
  using (bucket_id<>'challenge-proofs') with check (bucket_id<>'challenge-proofs');

create function public.proof_usage(y integer) returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select from public.season_participants where season_year=y
      and participant_id=competition_private.my_participant_id() and role='admin')
    then raise exception 'Només per a administradors.'; end if;
  return (select coalesce(sum((metadata->>'size')::bigint),0)
          from storage.objects where bucket_id='challenge-proofs');
end $$;

create function competition_private.attach_proofs(y integer, result_id text, who text, files text[], links text[])
returns void language plpgsql set search_path = '' as $$
declare
  item text;
  idx integer := 0;
  meta jsonb;
begin
  foreach item in array files loop
    update competition_private.uploads set state='linked' where path=item and uploader=who and season_year=y and state='open';
    if not found then raise exception 'Reserva de prova no disponible.'; end if;
    select metadata into meta from storage.objects
      where bucket_id='challenge-proofs' and name=item and owner_id=auth.uid()::text;
    if not competition_private.valid_file(item,meta) then raise exception 'Fitxer absent, massa gran o incompatible.'; end if;
    idx := idx+1;
    insert into public.proofs(season_year,attempt_id,position,path,mime,bytes)
      values (y,result_id,idx,item,meta->>'mimetype',(meta->>'size')::bigint);
  end loop;
  foreach item in array links loop
    if item is null or item !~* '^https?://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'
      or substring(lower(item) from '^https?://[^/:?#]+:([0-9]+)')::integer > 65535
      or position(chr(92) in item)>0 then raise exception 'Enllaç HTTP o HTTPS no vàlid.'; end if;
    idx := idx+1;
    insert into public.proofs(season_year,attempt_id,position,url) values (y,result_id,idx,item);
  end loop;
end $$;

create view public.duel_schedule with (security_invoker=true) as
select d.*, t.deadline, now() > t.deadline as expired,
  case when d.attempt_id is not null then
    ((d.requested_at at time zone 'Europe/Madrid')::date + interval '1 month')::date end as next_request_on
from public.duels d join public.seasons s on s.year=d.season_year
cross join lateral (
  select least(
    coalesce(d.accepted_at + interval '168 hours', d.requested_at + interval '24 hours'),
    ((s.ends_on + 1)::timestamp at time zone 'Europe/Madrid') - interval '1 microsecond'
  ) as deadline
) t;
revoke all on public.duel_schedule from public,anon,authenticated;
grant select on public.duel_schedule to authenticated;

create function competition_private.on_pause(y integer, challenge text, player text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from public.duel_schedule where season_year=y and challenge_id=challenge and challenger_id=player
      and next_request_on > (now() at time zone 'Europe/Madrid')::date
  )
$$;

create function public.request_duel(y integer, challenge text, rival text, proposed date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.actor(y);
  duel_id uuid;
begin
  if rival=who or not exists (select from public.current_challenges c where season_year=y and id=challenge
      and kind='duel' and rival in (champion_id,owner_id)
      and not (who=champion_id and rival=owner_id and exists (
        select from public.challenge_activity e where e.season_year=y and e.challenge_id=challenge
          and e.participant_id=who and e.is_conquest)))
    then raise exception 'Només pots desafiar el campió o el propietari.'; end if;
  if not exists (select from public.seasons where year=y and proposed between
    (clock_timestamp() at time zone 'Europe/Madrid')::date and
    least(ends_on,((clock_timestamp()+interval '192 hours') at time zone 'Europe/Madrid')::date))
    then raise exception 'Proposa una data dins la temporada.'; end if;
  if competition_private.on_pause(y,challenge,who) or exists (
    select from public.duel_schedule d
    where d.season_year=y and d.challenge_id=challenge
      and d.challenger_id=who and d.defender_id=rival
      and d.attempt_id is null and d.deadline>=clock_timestamp()
  ) then raise exception 'Ja hi ha un duel obert o encara no ha passat un mes des de la sol·licitud del duel jugat.'; end if;
  insert into public.duels(season_year,challenge_id,challenger_id,defender_id,scheduled_on)
    values(y,challenge,who,rival,proposed) returning id into duel_id;
  return duel_id;
end $$;

create function public.accept_duel(y integer, duel uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare who text := competition_private.actor(y);
begin
  update public.duels set accepted_at=clock_timestamp()
  where season_year=y and id=duel and defender_id=who and accepted_at is null
    and not competition_private.on_pause(y,challenge_id,challenger_id)
    and requested_at+interval '24 hours' >= clock_timestamp()
    and scheduled_on between (clock_timestamp() at time zone 'Europe/Madrid')::date
      and ((clock_timestamp()+interval '168 hours') at time zone 'Europe/Madrid')::date;
  if not found then raise exception 'No pots acceptar aquest duel o la data ja ha passat.'; end if;
end $$;

create function public.submit_result(y integer, challenge text, happened timestamptz, mark numeric,
  duel uuid, outcome text, comments text, witnesses text[], files text[], links text[], request_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.actor(y);
  player text := who;
  c public.challenges;
  d public.duels;
  day_played date := (happened at time zone 'Europe/Madrid')::date;
  result_id text := request_id::text;
  witness text;
begin
  if exists (select from public.attempts where season_year=y and id=result_id and submitted_by=who
             and challenge_id=challenge) then return 'already_registered'; end if;
  select * into c from public.challenges where season_year=y and id=challenge;
  if not found or happened > clock_timestamp() or not exists
    (select from public.seasons where year=y and day_played between starts_on and ends_on)
    then raise exception 'Repte o data fora de la competició.'; end if;
  if witnesses is null or files is null or links is null or cardinality(files)+cardinality(links)>5
    or cardinality(witnesses)+cardinality(files)+cardinality(links)=0
    then raise exception 'Cal un testimoni o una prova. Màxim de cinc proves.'; end if;

  if c.kind='duel' then
    select * into d from public.duels where season_year=y and id=duel and challenge_id=challenge;
    if not found or who not in (d.challenger_id,d.defender_id) or d.accepted_at is null
       or d.attempt_id is not null or happened < d.accepted_at or day_played <> d.scheduled_on
       or happened > d.accepted_at+interval '168 hours'
       or competition_private.on_pause(y,challenge,d.challenger_id)
       or exists (select from public.duels other where other.season_year=y and other.challenge_id=challenge
         and other.requested_at>d.requested_at and other.challenger_id=d.challenger_id and other.defender_id=d.defender_id)
       or outcome is null or mark is not null
      then raise exception 'Revisa els rivals, la data acordada i l’estat del duel.'; end if;
    player := d.challenger_id;
  elsif duel is not null or outcome is not null or mark is null or mark<0 or mark>='Infinity'
    then raise exception 'Marca no vàlida.'; end if;

  insert into public.attempts(season_year,id,challenge_id,kind,participant_id,occurred_at,evidence,
      record,defender_id,duel_result,comments,submitted_by)
    values(y,result_id,challenge,c.kind,player,happened,'Vegeu testimonis i proves',
      mark,d.defender_id,outcome,btrim(comments),who);
  if duel is not null then update public.duels set attempt_id=result_id where id=duel; end if;
  foreach witness in array witnesses loop
    if witness=player or witness=d.defender_id or not exists (
      select from public.season_participants where season_year=y and participant_id=witness)
      then raise exception 'Cal un testimoni neutral de l’edició.'; end if;
    insert into public.witnesses values(y,result_id,witness);
  end loop;
  perform competition_private.attach_proofs(y,result_id,who,files,links);
  return result_id;
end $$;

create function public.review_result(y integer, result_id text, approve boolean, reason text, resolve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  who text := competition_private.actor(y,resolve);
  a public.attempts;
  v public.validations;
  vote text := case when approve then 'approved' else 'rejected' end;
begin
  select * into a from public.attempts where season_year=y and id=result_id;
  if not found or who=a.participant_id or who=a.defender_id or approve is null or resolve is null
    then raise exception 'Només pot validar un participant neutral.'; end if;
  if (not approve or resolve) and nullif(btrim(reason),'') is null then raise exception 'Indica el motiu de la decisió.'; end if;
  select * into v from public.validations where season_year=y and attempt_id=result_id;
  if coalesce(v.disputed,false) <> resolve or v.resolved
    then raise exception 'Revisa l’estat actual del resultat.'; end if;
  if not resolve and not exists (select from public.witnesses where season_year=y
      and attempt_id=result_id and participant_id=who)
    and not exists (select from public.proofs where season_year=y and attempt_id=result_id)
    then raise exception 'Cal ser testimoni o revisar una prova.'; end if;

  insert into public.reviews(season_year,attempt_id,validator_id,decision,notes,resolution)
    values (y,result_id,who,vote,btrim(reason),resolve);
  if v.attempt_id is null or resolve then
    insert into public.validations(season_year,attempt_id,validator_id,decision,validated_at,notes,resolved)
      values (y,result_id,who,vote,clock_timestamp(),btrim(reason),resolve)
    on conflict (season_year,attempt_id) do update set validator_id=who, decision=vote,
      validated_at=clock_timestamp(),notes=btrim(reason),disputed=false,resolved=true;
  elsif v.decision <> vote then
    update public.validations set disputed=true where season_year=y and attempt_id=result_id;
  end if;
end $$;

-- Cap funció interna de mutació queda executable des de l'API.
revoke all on function competition_private.actor, competition_private.freeze_rules,
  competition_private.attach_proofs, competition_private.proof_access, competition_private.valid_file,
  competition_private.on_pause
  from public, anon, authenticated;
grant execute on function competition_private.proof_access, competition_private.valid_file to authenticated;

revoke all on function public.propose_challenge, public.review_challenge, public.request_duel,
  public.accept_duel, public.reserve_proofs, public.release_proofs, public.proof_usage,
  public.submit_result, public.review_result from public, anon, authenticated;
grant execute on function public.propose_challenge, public.review_challenge, public.request_duel,
  public.accept_duel, public.reserve_proofs, public.release_proofs, public.proof_usage,
  public.submit_result, public.review_result to authenticated;

commit;
