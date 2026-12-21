begin;

-- El rol pertany a la inscripció. Un administrador pot ser participant
-- en una altra edició, i no té cap privilegi fora de les seves edicions.
alter table public.season_participants
  add column role text not null default 'participant'
  check (role in ('participant', 'admin'));

create function competition_private.my_participant_id()
returns text
language sql stable security definer
set search_path = ''
as $$
  select participant_id
  from competition_private.accounts
  where user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') = 'false'
$$;

revoke all on function competition_private.my_participant_id() from public, anon, authenticated;
grant execute on function competition_private.my_participant_id() to authenticated;

-- La funció existent continua evitant la recursió de la política d'inscripcions.
create or replace function competition_private.my_seasons()
returns setof integer
language sql stable security definer
set search_path = ''
as $$
  select season_year from public.season_participants
  where participant_id = (select competition_private.my_participant_id())
$$;

create view public.my_competitions with (security_invoker = true) as
select s.*, sp.participant_id, sp.role
from public.seasons s
join public.season_participants sp on sp.season_year = s.year
where sp.participant_id = (select competition_private.my_participant_id());

revoke all on public.my_competitions from public, anon, authenticated;
grant select on public.my_competitions to authenticated;

-- Només els administradors de l'edició poden revisar intents pendents
-- o rebutjats. Les vistes oficials només necessiten decisions aprovades.
alter policy member_read on public.validations using (
  season_year in (select competition_private.my_seasons())
  and (decision = 'approved' or season_year in (
    select year from public.my_competitions where role = 'admin'
  ))
);

alter policy member_read on public.attempts using (
  season_year in (select competition_private.my_seasons())
  and (
    season_year in (select year from public.my_competitions where role = 'admin')
    or exists (
      select 1 from public.validations v
      where v.season_year = attempts.season_year and v.attempt_id = attempts.id
        and v.decision = 'approved'
    )
  )
);

-- Cap rol del navegador pot alterar vincles, rols o resultats.
revoke all on competition_private.accounts from public, anon, authenticated;
revoke insert, update, delete, truncate, references, trigger
  on public.seasons, public.participants, public.season_participants,
     public.categories, public.challenges, public.attempts, public.validations,
     public.challenge_activity, public.current_challenges, public.season_scores
  from public, anon, authenticated;

commit;
