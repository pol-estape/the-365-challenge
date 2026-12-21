begin;

-- Una fila per edició i origen del canvi. Ni identificadors d'intents,
-- ni comentaris, ni dades de les proves viatgen pel canal.
create table public.competition_changes (
  id uuid primary key default gen_random_uuid(),
  season_year integer not null references public.seasons(year) on delete cascade,
  source text not null,
  revision uuid not null default gen_random_uuid(),
  unique (season_year, source)
);
alter table public.competition_changes enable row level security;
revoke all on public.competition_changes from public, anon, authenticated;
grant select on public.competition_changes to authenticated;
create policy edition_read on public.competition_changes for select to authenticated
  using (season_year in (select competition_private.my_seasons()));

-- La revisió i el canvi es confirmen en la mateixa transacció.
create function competition_private.signal_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and (tg_op = 'DELETE' or old.season_year <> new.season_year) then
    insert into public.competition_changes (season_year, source)
    values (old.season_year, tg_table_name)
    on conflict (season_year, source) do update set revision = excluded.revision;
  end if;
  if tg_op <> 'DELETE' then
    insert into public.competition_changes (season_year, source)
    values (new.season_year, tg_table_name)
    on conflict (season_year, source) do update set revision = excluded.revision;
  end if;
  return null;
end $$;
revoke all on function competition_private.signal_change() from public, anon, authenticated;

do $$
declare t text;
begin
  -- Un segon vot coincident crea una review sense alterar validations.
  foreach t in array array['proposals','challenges','attempts','duels','reviews','validations','season_participants'] loop
    execute format('create trigger signal_change after insert or update or delete on public.%I
      for each row execute function competition_private.signal_change()', t);
  end loop;
  if not exists (select from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table public.competition_changes;

-- Un únic esdeveniment per resultat oficial, fins i tot si no millora
-- cap marca. La vista del motor continua determinant conquestes i corones.
create view public.season_activity with (security_invoker = true) as
with events as (
  select r.season_year, r.id, r.challenge_id, r.occurred_at, r.record, r.duel_result,
    case when r.duel_result = 'defender' then r.defender_id else r.participant_id end as participant_id,
    case when r.duel_result = 'defender' then r.participant_id else r.defender_id end as rival_id,
    r.owner_id, a.previous_champion_id, a.previous_record,
    coalesce(a.advanced, false) as advanced, coalesce(a.is_conquest, false) as is_conquest,
    coalesce(a.crown_changed, false) as crown_changed
  from public.official_results r
  left join public.challenge_activity a using (season_year, challenge_id, id)
)
select *, crown_changed and (participant_id = owner_id or
  count(*) filter (where crown_changed) over (
    partition by season_year, challenge_id, participant_id order by occurred_at, id
  ) > 1) as recovered
from events;
revoke all on public.season_activity from public, anon, authenticated;
grant select on public.season_activity to authenticated;

commit;
