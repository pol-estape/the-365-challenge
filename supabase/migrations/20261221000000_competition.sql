-- PostgreSQL 15+ amb Supabase Auth. Executa la migració una sola vegada.
begin;

create table public.seasons (
  year integer primary key check (year between 1 and 9999),
  starts_on date not null,
  ends_on date not null,
  crown_points integer not null check (crown_points >= 0),
  conquest_points integer not null check (conquest_points >= 0),
  check (starts_on <= ends_on and extract(year from starts_on) = year
         and extract(year from ends_on) = year)
);

create table public.participants (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null check (btrim(name) <> ''),
  username text not null unique check (username ~ '^[a-z0-9_]+$'),
  initials text not null,
  color text not null,
  bio text not null default ''
);

-- Els UUID d'Auth queden fora de l'API i de les dades de demostració.
create schema competition_private;
revoke all on schema competition_private from public, anon, authenticated;

create table competition_private.accounts (
  participant_id text primary key references public.participants(id),
  user_id uuid not null unique references auth.users(id) on delete cascade
);

create table public.season_participants (
  season_year integer references public.seasons(year),
  participant_id text references public.participants(id),
  primary key (season_year, participant_id)
);

create index season_participants_person_idx
  on public.season_participants (participant_id, season_year);

create table public.categories (
  id text primary key,
  name text not null unique,
  color text not null
);

create table public.challenges (
  season_year integer not null,
  id text not null check (id ~ '^[a-z0-9-]+$'),
  owner_id text not null,
  slot smallint not null check (slot between 1 and 3),
  category_id text not null references public.categories(id),
  title text not null check (btrim(title) <> ''),
  description text not null,
  rules text not null check (btrim(rules) <> ''),
  kind text not null check (kind in ('record', 'duel')),
  unit text,
  higher_is_better boolean,
  initial_record numeric check (initial_record >= 0 and initial_record < 'Infinity'),
  primary key (season_year, id),
  foreign key (season_year, owner_id)
    references public.season_participants (season_year, participant_id),
  unique (season_year, owner_id, slot),
  unique (season_year, id, kind),
  check (
    (kind = 'record' and unit is not null and btrim(unit) <> ''
      and higher_is_better is not null and initial_record is not null)
    or (kind = 'duel' and unit is null and higher_is_better is null and initial_record is null)
  )
);

create index challenges_category_idx on public.challenges (category_id);

-- Un duel és un intent amb defensor i resultat en lloc d'una marca.
create table public.attempts (
  season_year integer not null,
  id text not null default gen_random_uuid()::text,
  challenge_id text not null,
  kind text not null,
  participant_id text not null,
  occurred_at timestamptz not null,
  evidence text not null check (btrim(evidence) <> ''),
  record numeric check (record >= 0 and record < 'Infinity'),
  defender_id text,
  duel_result text check (duel_result in ('challenger', 'defender', 'draw')),
  primary key (season_year, id),
  foreign key (season_year, challenge_id, kind)
    references public.challenges (season_year, id, kind),
  foreign key (season_year, participant_id)
    references public.season_participants (season_year, participant_id),
  foreign key (season_year, defender_id)
    references public.season_participants (season_year, participant_id),
  check (extract(year from occurred_at at time zone 'Europe/Madrid') = season_year),
  check (
    (kind = 'record' and record is not null and defender_id is null and duel_result is null)
    or (kind = 'duel' and record is null and defender_id is not null
      and defender_id <> participant_id and duel_result is not null)
  )
);

create index attempts_timeline_idx on public.attempts (season_year, challenge_id, occurred_at, id);
create index attempts_participant_idx on public.attempts (season_year, participant_id);
create index attempts_defender_idx on public.attempts (season_year, defender_id) where defender_id is not null;

-- Una sola decisió de grup per intent. L'absència de decisió indica que està pendent.
create table public.validations (
  season_year integer not null,
  attempt_id text not null,
  validator_id text not null,
  decision text not null check (decision in ('approved', 'rejected')),
  validated_at timestamptz not null default now(),
  notes text,
  primary key (season_year, attempt_id),
  foreign key (season_year, attempt_id) references public.attempts (season_year, id),
  foreign key (season_year, validator_id)
    references public.season_participants (season_year, participant_id)
);

create index validations_validator_idx on public.validations (season_year, validator_id);

alter table competition_private.accounts enable row level security;
alter table public.seasons enable row level security;
alter table public.participants enable row level security;
alter table public.season_participants enable row level security;
alter table public.categories enable row level security;
alter table public.challenges enable row level security;
alter table public.attempts enable row level security;
alter table public.validations enable row level security;

-- Evita recórrer la política de season_participants i no accepta cap UUID del client.
create function competition_private.my_seasons()
returns setof integer
language sql stable security definer
set search_path = ''
as $$
  select sp.season_year
  from competition_private.accounts a
  join public.season_participants sp using (participant_id)
  where a.user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') = 'false'
$$;

revoke all on competition_private.accounts from public, anon, authenticated;
revoke all on function competition_private.my_seasons() from public, anon, authenticated;
grant usage on schema competition_private to authenticated;
grant execute on function competition_private.my_seasons() to authenticated;

create policy member_read on public.seasons for select to authenticated
  using (year in (select competition_private.my_seasons()));
create policy member_read on public.season_participants for select to authenticated
  using (season_year in (select competition_private.my_seasons()));
create policy member_read on public.participants for select to authenticated
  using (id in (select participant_id from public.season_participants));
create policy member_read on public.categories for select to authenticated
  using (id in (select category_id from public.challenges));
create policy member_read on public.challenges for select to authenticated
  using (season_year in (select competition_private.my_seasons()));
create policy member_read on public.attempts for select to authenticated
  using (season_year in (select competition_private.my_seasons()));
create policy member_read on public.validations for select to authenticated
  using (season_year in (select competition_private.my_seasons()));

-- Reconstrueix l'evolució a partir dels intents validats, sense desar còpies
-- de les corones. En cas de coincidència temporal, l'id fixa l'ordre.
create view public.challenge_activity with (security_invoker = true) as
with recursive approved as (
  select a.*, row_number() over (
    partition by a.season_year, a.challenge_id order by a.occurred_at, a.id
  ) as step
  from public.attempts a
  join public.validations v on (v.season_year, v.attempt_id) = (a.season_year, a.id)
  join public.seasons s on s.year = a.season_year
  where v.decision = 'approved' and v.validated_at >= a.occurred_at
    and (a.occurred_at at time zone 'Europe/Madrid')::date between s.starts_on and s.ends_on
), progression as (
  select season_year, id as challenge_id, higher_is_better, 0::bigint as step,
         owner_id as champion_id, initial_record as record,
         null::text as previous_champion_id, null::numeric as previous_record,
         false as advanced
  from public.challenges
  union all
  select p.season_year, p.challenge_id, p.higher_is_better, a.step,
         case when result.advanced then a.participant_id else p.champion_id end,
         case when result.advanced then a.record else p.record end,
         p.champion_id, p.record, result.advanced
  from progression p
  join approved a on a.season_year = p.season_year and a.challenge_id = p.challenge_id
    and a.step = p.step + 1
  cross join lateral (
    select case
      when a.kind = 'duel' then a.defender_id = p.champion_id and a.duel_result = 'challenger'
      when p.higher_is_better then a.record > p.record
      else a.record < p.record
    end as advanced
  ) result
)
select p.season_year, p.challenge_id, a.id, a.occurred_at, a.participant_id, p.record,
       p.previous_champion_id, p.previous_record,
       p.champion_id <> p.previous_champion_id as is_conquest
from progression p
join approved a using (season_year, challenge_id, step)
where p.advanced;

create view public.current_challenges with (security_invoker = true) as
select c.*, coalesce(last_event.participant_id, c.owner_id) as champion_id,
       coalesce(last_event.record, c.initial_record) as record
from public.challenges c
left join (
  select distinct on (season_year, challenge_id) season_year, challenge_id, participant_id, record
  from public.challenge_activity
  order by season_year, challenge_id, occurred_at desc, id desc
) last_event on (last_event.season_year, last_event.challenge_id) = (c.season_year, c.id);

-- Cada canvi de titular és una sola conquesta. Agreguem abans d'unir per
-- evitar que les files de corones multipliquin les de conquestes.
create view public.season_scores with (security_invoker = true) as
with crowns as (
  select season_year, champion_id as participant_id, count(*) as total
  from public.current_challenges group by season_year, champion_id
), conquests as (
  select season_year, participant_id, count(*) as total
  from public.challenge_activity where is_conquest group by season_year, participant_id
)
select sp.season_year, sp.participant_id,
       coalesce(c.total, 0) as crowns, coalesce(q.total, 0) as conquests,
       coalesce(c.total, 0) * s.crown_points + coalesce(q.total, 0) * s.conquest_points as points
from public.season_participants sp
join public.seasons s on s.year = sp.season_year
left join crowns c using (season_year, participant_id)
left join conquests q using (season_year, participant_id);

revoke all on public.seasons, public.participants, public.season_participants,
  public.categories, public.challenges, public.attempts, public.validations,
  public.challenge_activity, public.current_challenges, public.season_scores
  from public, anon, authenticated;

grant select on public.seasons, public.participants, public.season_participants,
  public.categories, public.challenges, public.attempts, public.validations,
  public.challenge_activity, public.current_challenges, public.season_scores
  to authenticated;

commit;
