# The 365 Challenge

Competició anual entre amics. Cada participant proposa tres reptes i pot conquerir les corones dels altres durant la temporada.

La fase 4 incorpora Supabase Auth i lectures privades de Supabase. Totes les pantalles de la competició requereixen sessió, perfil vinculat i inscripció. El navegador no modifica resultats. El motor complet del joc i Realtime queden per a fases posteriors.

## Configuració al Dashboard de Supabase

### 1. Restringeix l’accés

Al [Dashboard de Supabase](https://supabase.com/dashboard), obre el projecte i entra a **Authentication → Sign In / Providers**.

- Mantén activat el proveïdor **Email** amb contrasenya.
- Desactiva **Allow new users to sign up** i **Allow anonymous sign-ins**. Desa els canvis. Aquest pas [tanca el registre públic a Auth](https://supabase.com/docs/guides/auth/general-configuration). La interfície no ofereix registre i RLS exigeix una inscripció fins i tot si ja existeix el compte.
- A **Authentication → URL Configuration**, configura **Site URL** amb l’origen de l’aplicació, per exemple `http://localhost:5173`. Afegeix a **Redirect URLs** les [adreces de retorn permeses](https://supabase.com/docs/guides/auth/redirect-urls) per a la recuperació.
  - `http://localhost:5173/nova-contrasenya` per al desenvolupament.
  - `http://localhost:4173/nova-contrasenya` per a la previsualització.
  - L’URL HTTPS del domini definitiu amb el mateix camí quan es publiqui. Si utilitzes un altre port o host, registra l’adreça exacta.
- Per enviar correus de recuperació a persones externes a l’equip del projecte, configura un [servidor SMTP propi](https://supabase.com/docs/guides/auth/auth-smtp). Amb el servei integrat, utilitza una adreça de l’equip per a la prova.

### 2. Aplica les migracions

A **SQL Editor**, utilitza el rol `postgres`. Executa cada fitxer complet en una consulta separada. Si la fase 3 ja està instal·lada, executa **només la segona migració**.

1. En un projecte nou de Supabase amb PostgreSQL 15 o posterior, executa [20261221000000_competition.sql](supabase/migrations/20261221000000_competition.sql) una sola vegada.
2. Executa [20261221010000_auth.sql](supabase/migrations/20261221010000_auth.sql) una sola vegada. Afegeix els rols per temporada, la vista `my_competitions` i les polítiques de lectura. Les inscripcions existents reben el rol `participant`.
3. Opcionalment, només en una base de proves sense dades reals, executa [seed.sql](supabase/seed.sql). Crea l’edició de 2026 amb 10 participants i 30 reptes. No crea usuaris d’Auth. Si ja l’havies carregat, conserva les dades existents.

Mantén [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) activat i deixa `competition_private` fora dels esquemes exposats a la Data API.

### 3. Crea i vincula els usuaris de prova

A **Authentication → Users → Add user → Create new user**, crea dos comptes amb correus diferents, contrasenyes úniques i confirmació automàtica per a les proves. Copia l’UID de cada compte. Crea un tercer compte sense vincular per provar la denegació d’accés.

A **SQL Editor**, consulta els identificadors disponibles.

```sql
select sp.season_year, sp.participant_id, p.name, sp.role,
       a.user_id is not null as vinculat
from public.season_participants sp
join public.participants p on p.id = sp.participant_id
left join competition_private.accounts a using (participant_id)
order by sp.season_year desc, p.name;
```

Amb les dades de prova, substitueix els dos marcadors pels UID d’Auth corresponents i executa aquesta transacció. Si uses altres dades, adapta els identificadors i l’any. Tria perfils sense vincle. Cada usuari i cada participant només poden formar part d’un vincle.

```sql
begin;

insert into competition_private.accounts (participant_id, user_id)
values
  ('pol', '<UID_DEL_PRIMER_USUARI>'::uuid),
  ('gon', '<UID_DEL_SEGON_USUARI>'::uuid);

update public.season_participants
set role = 'admin'
where season_year = 2026 and participant_id = 'pol';

commit;
```

Torna a executar la consulta de comprovació. Pol ha de tenir el rol `admin` el 2026 i Gon ha de conservar `participant`. Si encara no hi ha perfils o inscripcions, crea primer l’edició a `seasons`, els perfils a `participants` i les files corresponents a `season_participants`. El vincle es fa per UID i es reutilitza en temporades posteriors.

## Execució local

Necessites Node.js 22.22.0 o posterior i npm. A **Connect** copia **Project URL** i **Publishable key**. A l’arrel del repositori crea `.env.local` a partir de `.env.example`. Si ja existeix, conserva les altres variables i comprova que els noms comencin per `VITE_`.

```dotenv
VITE_SUPABASE_URL=https://el-teu-projecte.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_substitueix_aquest_valor
```

Vite exposa les variables `VITE_*` al navegador. Fes servir exclusivament la [clau publicable](https://supabase.com/docs/guides/getting-started/api-keys). No hi posis claus secretes, `service_role` ni credencials de PostgreSQL. Git ignora `.env.local`. Reinicia Vite si canvies la configuració.

```sh
npm ci
npm run dev
```

Obre [l’aplicació local](http://localhost:5173). Per comprovar la compilació de producció, executa `npm run build` i després `npm run preview`. La previsualització de `dist/` sol estar disponible a `http://localhost:4173`.

## Permisos i dades

- `competition_private.accounts` relaciona el compte amb el perfil. La vista `my_competitions` retorna les edicions i el rol propis sense revelar els UID d’Auth. El navegador no pot editar vincles, inscripcions ni rols. Les metadades editables del compte no atorguen permisos.
- Un participant veu els perfils amb qui comparteix edició, els reptes, els intents aprovats i els resultats oficials. Un administrador pot consultar també els intents pendents i rebutjats de les edicions que administra. Cap dels dos pot escriure a les taules de la competició des del navegador.
- Les vistes amb `security_invoker` apliquen els permisos de qui fa la consulta. `current_challenges` retorna el campió i la marca, `challenge_activity` mostra les millores aprovades i `season_scores` calcula corones, conquestes i punts. El reglament llegeix les dates i els valors de puntuació de l’edició.
- L’aplicació obre per defecte la temporada més recent disponible i permet canviar entre les autoritzades. Recarrega la pàgina per actualitzar les dades després d’un canvi al Dashboard. Una consulta fallida mostra un error amb opció de reintent.

## Validació

1. Obre `/reptes/tetris` en una finestra privada. Ha d’aparèixer `/login`. Entra amb Pol i comprova que tornes al repte. Recarrega la pàgina i comprova que la sessió es manté.
2. Amb les dades de prova, comprova al tauler els 10 participants, 30 corones i 13 conquestes. L’activitat té 14 millores perquè una és del mateix campió. Revisa els perfils, el reglament i l’historial.
3. Tanca la sessió i prova el botó de retrocés. Torna a entrar amb Gon i comprova el perfil i el rol. El tercer compte ha de veure l’avís de manca d’accés, sense dades de la competició.
4. Des de `/login`, prem **Has oblidat la contrasenya?**. Obre l’enllaç al [mateix navegador i dispositiu](https://supabase.com/docs/guides/auth/sessions/pkce-flow), desa la contrasenya nova, tanca la sessió i comprova que hi pots tornar a entrar.
5. Per provar RLS, executa [permissions.sql](supabase/tests/permissions.sql) **només en una base local de proves** amb les dues migracions i el seed sense vincles previs. Executa’l complet com a `postgres`. Simula tres identitats i dues temporades, comprova la denegació de lectures i escriptures i acaba amb `rollback`. Les consultes ordinàries com a `postgres` no serveixen per validar RLS.
