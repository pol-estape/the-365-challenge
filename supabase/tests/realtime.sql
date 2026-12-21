-- Només en una instància local aïllada amb les quatre migracions i el seed.
begin;

do $$
begin
  if not exists (select from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename='competition_changes')
    or exists (select from pg_publication_tables where pubname='supabase_realtime'
      and (schemaname in ('storage','competition_private') or tablename in
        ('attempts','validations','reviews','proofs','witnesses','duels','proposals','challenges')))
    or not (select relrowsecurity from pg_class where oid='public.competition_changes'::regclass)
    or has_table_privilege('anon','public.competition_changes','SELECT')
    or has_table_privilege('authenticated','public.competition_changes','INSERT,UPDATE,DELETE,TRUNCATE')
    or has_function_privilege('authenticated','competition_private.signal_change()','EXECUTE')
  then raise exception 'Publicació o permisos incorrectes'; end if;
end $$;

insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');
insert into competition_private.accounts values
  ('pol','00000000-0000-4000-8000-000000000001'),
  ('gon','00000000-0000-4000-8000-000000000002');
insert into public.seasons values (2027,'2027-01-01','2027-12-31',10,5);
insert into public.season_participants values (2027,'gon','participant'), (2027,'uro','participant'),
  (2027,'max','participant');
insert into public.challenges values
  (2027,'nou','gon',1,'esport','Nou','D','N','record','s',false,15),
  (2027,'duel','gon',2,'esport','Duel','D','N','duel',null,null,null);
insert into public.attempts(season_year,id,challenge_id,kind,participant_id,occurred_at,evidence,record)
values (2027,'nou','nou','record','gon','2027-01-02','privat',13),
       (2026,'sense-millora','tetris','record','pol','2026-12-24','privat',1);
insert into public.attempts(season_year,id,challenge_id,kind,participant_id,occurred_at,evidence,defender_id,duel_result)
values (2027,'empat','duel','duel','uro','2027-01-02','privat','gon','draw'),
       (2027,'roba','duel','duel','uro','2027-01-03','privat','gon','challenger'),
       (2027,'recupera','duel','duel','uro','2027-02-05','privat','gon','defender');
insert into public.validations(season_year,attempt_id,validator_id,decision,validated_at)
select season_year,id,'max','approved',occurred_at + interval '1 hour' from public.attempts where season_year=2027;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":false}';
do $$
begin
  if exists (select from public.competition_changes where season_year=2027)
    or exists (select from public.season_activity where season_year=2027 or id='sense-millora')
    or not exists (select from public.competition_changes where season_year=2026 and source='attempts')
  then raise exception 'Filtració entre edicions o resultat pendent publicat'; end if;
end $$;

reset role;
insert into public.validations(season_year,attempt_id,validator_id,decision,validated_at)
values (2026,'sense-millora','gon','approved','2026-12-25');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","is_anonymous":false}';
do $$
begin
  if (select count(distinct season_year) from public.competition_changes where source='validations') <> 2
    or (select count(*) from public.season_activity where season_year=2026) <> 15
    or (select count(*) from public.season_activity where season_year=2026 and is_conquest) <> 12
    or not exists (select from public.season_activity where id='sense-millora' and not advanced)
    or (select count(*) from public.season_activity where season_year=2027) <> 4
    or not exists (select from public.season_activity where id='empat' and not advanced and not is_conquest)
    or not exists (select from public.season_activity where id='roba' and crown_changed and is_conquest and not recovered)
    or not exists (select from public.season_activity where id='recupera' and recovered and participant_id='gon' and rival_id='uro')
  then raise exception 'Revisions o activitat incorrectes'; end if;
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","is_anonymous":true}';
do $$
begin
  if exists (select from public.competition_changes) or exists (select from public.season_activity)
  then raise exception 'Accés anònim inesperat'; end if;
end $$;

rollback;
