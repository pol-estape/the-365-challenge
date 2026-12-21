-- Només en una base local de proves amb les dues migracions i seed.sql.
-- Les identitats i canvis de prova es descarten al final.
begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003');
insert into competition_private.accounts (participant_id, user_id) values
  ('pol', '00000000-0000-4000-8000-000000000001'),
  ('gon', '00000000-0000-4000-8000-000000000002');
update public.season_participants set role = 'admin'
where season_year = 2026 and participant_id = 'pol';
insert into public.seasons values (2027, '2027-01-01', '2027-12-31', 10, 5);
insert into public.season_participants values (2027, 'gon', 'admin');
insert into public.attempts (season_year, id, challenge_id, kind, participant_id, occurred_at, evidence, record)
values (2026, 'pendent', 'tetris', 'record', 'pol', '2026-12-20', 'prova', 300000),
       (2026, 'rebutjat', 'tetris', 'record', 'pol', '2026-12-20', 'prova', 400000);
insert into public.validations (season_year, attempt_id, validator_id, decision)
values (2026, 'rebutjat', 'gon', 'rejected');

set local role anon;
do $$
begin
  perform * from public.seasons;
  raise exception 'Accés anònim inesperat';
exception when insufficient_privilege then null;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":false}';
do $$
begin
  if (select count(*) from public.my_competitions where participant_id = 'pol' and role = 'admin') <> 1
     or exists (select from public.seasons where year = 2027)
     or exists (select from public.season_scores where season_year = 2027)
     or (select count(*) from public.attempts) <> 16
     or (select count(*) from public.validations) <> 15
     or (select sum(points) from public.season_scores) is distinct from 2800 then
    raise exception 'Permisos o puntuació incorrectes per a l’administrador';
  end if;
end $$;

-- El rol d’administrador de 2027 i les metadades editables no donen permisos el 2026.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","is_anonymous":false,"user_metadata":{"role":"admin"}}';
do $$
declare
  statement text;
begin
  if (select count(*) from public.my_competitions where participant_id = 'gon') <> 2
     or (select role from public.my_competitions where year = 2026) is distinct from 'participant'
     or (select count(*) from public.attempts) <> 14
     or (select count(*) from public.validations) <> 14
     or (select count(*) from public.challenge_activity where is_conquest) <> 13
     or (select sum(points) from public.season_scores where season_year = 2026) is distinct from 2800 then
    raise exception 'Permisos o puntuació incorrectes per al participant';
  end if;

  foreach statement in array array[
    'select * from competition_private.accounts',
    'update competition_private.accounts set participant_id = ''pol''',
    'update public.season_participants set role = ''admin''',
    'update public.seasons set crown_points = 999',
    'update public.challenges set initial_record = 999',
    'update public.attempts set record = 999',
    'delete from public.validations',
    'insert into public.validations default values'
  ] loop
    begin
      execute statement;
      raise exception 'Operació indeguda permesa: %', statement;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","is_anonymous":false}';
do $$
begin
  if exists (select from public.my_competitions)
     or exists (select from public.seasons)
     or exists (select from public.season_participants)
     or exists (select from public.participants)
     or exists (select from public.categories)
     or exists (select from public.challenges)
     or exists (select from public.attempts)
     or exists (select from public.validations)
     or exists (select from public.current_challenges)
     or exists (select from public.season_scores)
     or exists (select from public.challenge_activity) then
    raise exception 'Un compte sense vincle ha rebut dades';
  end if;
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":true}';
do $$
begin
  if exists (select from public.seasons) or exists (select from public.my_competitions) then
    raise exception 'Una sessió anònima ha rebut dades';
  end if;
end $$;

rollback;
