# The 365 Challenge

Competició anual entre amics. Cada participant proposa tres reptes i pot conquerir les corones dels altres durant la temporada.

L’aplicació és una **PWA** (Progressive Web App) preparada per desplegar-se a **Vercel** amb **Supabase** (Auth, PostgreSQL, RPC, Realtime i Storage privat). Cal una sessió de Supabase Auth amb perfil vinculat i inscripció. PostgreSQL comprova la identitat, el rol, l’edició i els terminis en cada operació. El navegador només pot llegir les taules autoritzades i invocar les RPC del joc.

## Configuració al Dashboard de Supabase

### 1. Restringeix l’accés

Al [Dashboard de Supabase](https://supabase.com/dashboard), obre el projecte i entra a **Authentication → Sign In / Providers**.

- Mantén activat el proveïdor **Email** amb contrasenya.
- Desactiva **Allow new users to sign up** i **Allow anonymous sign-ins**. Desa els canvis. Aquest pas [tanca el registre públic a Auth](https://supabase.com/docs/guides/auth/general-configuration). La interfície no ofereix registre i RLS exigeix una inscripció fins i tot si ja existeix el compte.
- A **Authentication → URL Configuration**, configura **Site URL** i **Redirect URLs** amb les [adreces de retorn permeses](https://supabase.com/docs/guides/auth/redirect-urls) per a la recuperació de contrasenya:
  - **Producció (recomanat com a Site URL):** `https://el-teu-domini.vercel.app`
  - **Redirect URLs:**
    - `https://el-teu-domini.vercel.app/nova-contrasenya`
    - Si fas servir desplegaments de previsualització de Vercel: `https://el-teu-projecte-*.vercel.app/nova-contrasenya` (o l’URL exacta del desplegament)
    - Per al desenvolupament local: `http://localhost:5173/nova-contrasenya`
    - Per a la previsualització local (`npm run preview`): `http://localhost:4173/nova-contrasenya`
- Per enviar correus de recuperació a tots els participants (externs a l’equip del projecte de Supabase), configura un [servidor SMTP propi](https://supabase.com/docs/guides/auth/auth-smtp). Amb el servei integrat només arriben correus a adreces de l’equip del projecte i amb límits molt baixos.

### 2. Aplica les migracions

A **SQL Editor**, utilitza el rol `postgres`. Executa cada fitxer complet en una consulta separada, només una vegada i en ordre. **Si ja tens la fase 7 aplicada, no cal executar cap migració nova.** Si et falta alguna fase anterior, comença per la primera que no hagis aplicat. Aplica les migracions abans de desplegar aquesta versió del frontend.

1. [20261221000000_competition.sql](supabase/migrations/20261221000000_competition.sql) — Esquema base, RLS inicial i vistes de la competició.
2. [20261221010000_auth.sql](supabase/migrations/20261221010000_auth.sql) — Rols per temporada, vista `my_competitions` i polítiques d’autenticació.
3. [20261221020000_game.sql](supabase/migrations/20261221020000_game.sql) — Motor del joc, RPC i bucket privat `challenge-proofs` amb polítiques RLS restrictives. Requereix Storage disponible i el nom de bucket lliure.
4. [20261221030000_realtime.sql](supabase/migrations/20261221030000_realtime.sql) — Taula `competition_changes`, disparadors, publicació `supabase_realtime` i vista `season_activity`.
5. [20261221040000_achievements.sql](supabase/migrations/20261221040000_achievements.sql) — Medalles, evolució històrica (`score_history`), notificacions personals amb RLS i comprovació horària.

Comprova al SQL Editor que `pg_cron` i `supabase_realtime` estan configurats:

```sql
-- Ha de retornar una fila activa per a la comprovació horària de medalles temporals
select jobname, schedule, active from cron.job where jobname = 'challenge-365-awards';

-- Només ha d'incloure public.competition_changes (no taules del joc, notificacions ni Storage)
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime';
```

Si `pg_cron` no està disponible al projecte, programa `select competition_private.check_time_awards()` cada hora amb el planificador del servidor i rol `postgres`.

Mantén [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) activat a totes les taules i deixa `competition_private` fora dels esquemes exposats a la Data API.

#### Si la fase 7 falla amb `42P01` perquè falta `public.season_activity`

La vista es crea a la fase 6. Si la fase 5 està instal·lada, executa [restore_phase6.sql](supabase/repairs/restore_phase6.sql) al SQL Editor com a `postgres` i, quan les columnes `activitat`, `revisions` i `disparador` tinguin valor, torna a executar [20261221040000_achievements.sql](supabase/migrations/20261221040000_achievements.sql) sencer en una consulta nova. No repeteixis la migració original de Realtime després de la reparació ni tornis a carregar el seed.

### 3. Separa les dades de prova de les dades reals

- **Recomanat (màxima seguretat):** crea **dos projectes separats de Supabase** (tots dos dins del pla gratuït si tens espai, o un projecte local aïllat amb `supabase start` per a proves i un únic projecte remot per a la competició real).
  - Projecte de **proves / staging**: aplica les 5 migracions + `seed.sql` + comptes ficticis. Fes-lo servir a `.env.local` i, si vols, a l’entorn *Preview* de Vercel.
  - Projecte de **producció (real)**: aplica **només les 5 migracions**, **mai executis `supabase/seed.sql`**. Crea manualment les categories, la temporada real, els perfils i els comptes reals.
- **Si has de reutilitzar un sol projecte:** evita barrejar participants o reptes de prova dins la mateixa temporada (`season_year`). No esborris dades existents a la brava ni executis SQL destructiu sobre una temporada real. Quan comencis la competició real, crea una temporada nova amb el seu any real i inscriu-hi només els comptes reals.

### 4. Crea els comptes dels participants i vincula’ls

1. A **Authentication → Users → Add user → Create new user**, crea un compte per a cada participant amb el seu correu real, una contrasenya inicial única (que haurà de canviar des de `/recuperar` o al primer accés) i marca la confirmació del correu si no utilitzes invitació per SMTP. Copia l’**UID** de cada compte.
2. Si encara no tens categories (en un projecte nou sense seed), crea-les una sola vegada:

```sql
insert into public.categories (id, name, color)
values
  ('esport', 'Esport', 'green'),
  ('videojocs', 'Videojocs', 'violet'),
  ('habilitat', 'Habilitat', 'blue')
on conflict (id) do nothing;
```

3. Crea els perfils a `public.participants`, la temporada a `public.seasons`, les inscripcions a `public.season_participants` i els vincles a `competition_private.accounts` dins una transacció (substitueix els valors i els UID):

```sql
begin;

insert into public.seasons (year, starts_on, ends_on, crown_points, conquest_points)
values (2026, '2026-01-01', '2026-12-31', 10, 5)
on conflict (year) do nothing;

insert into public.participants (id, name, username, initials, color, bio)
values
  ('pol', 'Pol', 'pol', 'PO', 'blue', ''),
  ('gon', 'Gon', 'gon', 'GO', 'gold', '')
on conflict (id) do nothing;

insert into public.season_participants (season_year, participant_id, role)
values
  (2026, 'pol', 'admin'),
  (2026, 'gon', 'participant')
on conflict (season_year, participant_id) do nothing;

insert into competition_private.accounts (participant_id, user_id)
values
  ('pol', '<UID_DEL_POL>'::uuid),
  ('gon', '<UID_DEL_GON>'::uuid);

commit;
```

*(Els identificadors `id` han de seguir `^[a-z0-9-]+$` i els `username` han de seguir `^[a-z0-9_]+$`. Un compte i un participant només poden formar part d’un únic vincle, que es reutilitza en temporades futures.)*

4. Comprova els vincles creats (sense exposar UUID fora del SQL Editor):

```sql
select sp.season_year, sp.participant_id, p.name, sp.role,
       a.user_id is not null as vinculat
from public.season_participants sp
join public.participants p on p.id = sp.participant_id
left join competition_private.accounts a using (participant_id)
order by sp.season_year desc, p.name;
```

*(Si vols provar la denegació d’accés, crea un compte d’Auth addicional sense afegir-lo a `competition_private.accounts`.)*

### 5. Prepara una nova edició de la competició

El canvi d’edició conserva intacte tot l’historial i el **Palmarès** de les temporades anteriors.

1. Afegeix la nova temporada a `public.seasons` (les dates han de coincidir amb l’any `year` i el motor del joc sempre aplica 10 punts per corona, 5 per conquesta, 5 per completar els tres reptes d’un rival i 2 per segon lloc):

```sql
begin;

insert into public.seasons (year, starts_on, ends_on, crown_points, conquest_points)
values (2027, '2027-01-01', '2027-12-31', 10, 5);

-- Inscriu els participants existents (reutilitzen el seu vincle d’Auth) i assigna l’administrador
insert into public.season_participants (season_year, participant_id, role)
values
  (2027, 'pol', 'admin'),
  (2027, 'gon', 'participant');

commit;
```

2. Si s’incorpora algun participant nou, crea el seu compte a Supabase Auth, afegeix la fila a `public.participants`, vincula’l a `competition_private.accounts` i inscriu-lo a `public.season_participants`.
3. Opcionalment, designa un segon administrador neutral (`role = 'admin'`) per poder resoldre desacords si el primer participa en l’intent.
4. Abans de començar l’edició (o durant la temporada), cada participant pot proposar fins a **3 reptes** des de **Reptes → + Proposa un repte** i l’administrador els aprova o rebutja a **Administració**. Quan arriba el primer dia (`starts_on`), les normes dels reptes aprovats queden protegides automàticament.
5. Els participants podran alternar entre l’edició nova i les anteriors amb el selector de temporada de la capçalera i consultar les edicions tancades a **Historial → Palmarès**.

## Execució local

Necessites Node.js 22.22.0 o posterior i npm. A **Supabase → Connect**, copia **Project URL** i **Publishable key**. A l’arrel del repositori crea `.env.local` a partir de `.env.example`.

```dotenv
VITE_SUPABASE_URL=https://el-teu-projecte.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_substitueix_aquest_valor
```

Vite exposa les variables `VITE_*` al navegador. Fes servir **exclusivament** la [clau publicable](https://supabase.com/docs/guides/getting-started/api-keys) (`sb_publishable_...`). No hi posis mai claus secretes (`sb_secret_...`), `service_role` ni credencials de PostgreSQL. Git ignora `.env.local`. Reinicia Vite si canvies les variables.

```sh
npm ci
npm run dev
```

Obre [l’aplicació local](http://localhost:5173). Per comprovar la compilació de producció (incloent-hi el service worker), executa:

```sh
npm test
npm run build
npm run preview
```

La previsualització de `dist/` sol estar disponible a `http://localhost:4173`. *(El service worker només es registra en compilacions de producció com `npm run preview` o Vercel, no a `npm run dev`.)*

## Desplegament a Vercel

El projecte inclou [vercel.json](vercel.json) amb:

- Rewrites compatibles amb React Router (evita errors 404 en recarregar o obrir rutes directament com `/reptes/tetris` o `/nova-contrasenya`, sense interferir amb `/assets/`, `/icons/`, `/sw.js`, `/manifest.webmanifest`, `/offline.html` o `/favicon.png`).
- Capçaleres de seguretat (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` i `Content-Security-Policy` preparada per a `*.supabase.co`).
- Capçaleres de memòria cau adequades: `max-age=0, must-revalidate` per a `sw.js`, `index.html`, `offline.html` i `manifest.webmanifest`, i `immutable` durant un any per a `/assets/*` (noms amb hash).

### Passos per desplegar

1. Verifica que totes les migracions estan aplicades al projecte real de Supabase i que no hi ha dades de prova barrejades.
2. Accedeix a [Vercel](https://vercel.com) (pla gratuït Hobby suficient) i importa el repositori de Git.
3. Comprova la configuració del projecte:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Node.js Version:** `22.x` (o superior)
4. A **Settings → Environment Variables**, afegeix les dues variables (només la clau publicable):
   - `VITE_SUPABASE_URL` → URL HTTPS del projecte Supabase (sense barra final)
   - `VITE_SUPABASE_PUBLISHABLE_KEY` → clau `sb_publishable_...`
   - Configura els valors de **Production** apuntant al projecte real de Supabase i, opcionalment, els de **Preview** apuntant a un projecte de proves separat.
5. Llença el desplegament (o espera al desplegament automàtic).
6. Copia el domini definitiu (`https://el-teu-projecte.vercel.app`) i actualitza **Site URL** i **Redirect URLs** a **Supabase → Authentication → URL Configuration** amb `/nova-contrasenya`.
7. Si utilitzes un **domini personalitzat de Supabase** diferent de `*.supabase.co`, afegeix-lo a `img-src`, `media-src` i `connect-src` dins la `Content-Security-Policy` de `vercel.json`.

### Actualitzar la web després de modificar el codi

1. Comprova els canvis localment amb `npm test` i `npm run build`.
2. Si el canvi inclou una migració nova de Supabase, afegeix-la a `supabase/migrations/` i aplica-la **abans** de publicar el frontend.
3. Fes el commit i el push a la branca connectada a Vercel (o desplega manualment). Vercel tornarà a executar `npm run build` i generarà un nou `dist/sw.js` amb una versió (hash) actualitzada.
4. Quan els participants tornin a obrir la web (o tornin a la pestanya / recuperin connexió), el service worker detectarà la nova versió i mostrarà el banner **«Hi ha una nova versió disponible de The 365 Challenge»** amb el botó **«Actualitza ara»** per aplicar-la sense perdre una sessió ni interrompre una pujada en curs.

## Aplicació web progressiva (PWA) i funcionament fora de línia

- **Manifest i icones:** `public/manifest.webmanifest` amb `display: standalone`, `lang: ca`, color de tema `#f4f7fc`, icona SVG original i icones PNG per a Android (`192`, `512`, *any* i *maskable*) i iOS (`apple-touch-icon.png` de `180×180`).
- **Service worker (`src/sw.js` → `dist/sw.js`):** només emmagatzema recursos estàtics de la compilació (`index.html`, `offline.html`, manifest, icones i `/assets/*`). **Mai** emmagatzema consultes autenticades, dades privades, URL signades, fotografies o vídeos de prova, peticions no-GET, peticions amb `Authorization`/`Range` ni peticions a altres orígens (Supabase).
- **Sense connexió:**
  - Les navegacions fan servir estratègia *network-first* amb fallback a l’app shell (o `public/offline.html`).
  - L’aplicació mostra un avís clar de manca de connexió i adverteix que les últimes dades en memòria poden estar desactualitzades.
  - Els formularis de registre, propostes, duels, validacions, resolucions i lectura de notificacions queden bloquejats mentre no hi hagi connexió. No hi ha cua d’escriptures fora de línia.

### Instal·lar la PWA

- **Android (Chrome / Edge / Samsung Internet):** obre l’URL HTTPS del projecte. Quan aparegui el banner **«Instal·la The 365 Challenge»**, prem **Instal·la**. Si l’has tancat o el navegador no mostra el diàleg automàtic (p. ex. Firefox), obre el menú del navegador (**⋮**) i selecciona **«Instal·la l’aplicació»** o **«Afegeix a la pantalla d’inici»**.
- **iOS / iPadOS (Safari):** obre l’URL HTTPS a **Safari** (si ets a Chrome/Firefox en iOS, obre-la primer a Safari). Toca la icona **Compartir** i selecciona **«Afegeix a la pantalla d’inici»**. Prem **Afegeix**.

*(Per instal·lar i registrar el service worker en un dispositiu real cal HTTPS — o `localhost` en proves locals.)*

## Permisos, seguretat i proves

- `competition_private.accounts` relaciona el compte amb el perfil. `my_competitions` retorna les edicions i el rol propis sense revelar els UID d’Auth. El navegador no pot editar vincles, inscripcions ni rols.
- Totes les taules públiques tenen RLS activat i escriptura directa revocada. Totes les vistes fan servir `security_invoker = true`.
- Totes les mutacions passen per RPC que verifiquen identitat, rol, edició, terminis i regles del joc al servidor.
- El bucket `challenge-proofs` és **privat**, limita formats (`webp`, `jpeg`, `mp4`, `webm`) i mides (2 MB foto / 20 MB vídeo), i aplica polítiques RLS restrictives contra lectura anònima, lectura fora d’edició, substitució i esborrat de proves vinculades.
- Les proves audiovisuals només es carreguen sota demanda mitjançant URL signades de 5 minuts, sense reproducció automàtica.

## Actualitzacions en directe

- Cada pestanya manté un únic canal WebSocket per a l’edició activa subscrit només a `public.competition_changes` (files amb any, nom de taula i UUID opacs).
- Els avisos s’agrupen durant 180 ms i només es rellegeixen les vistes afectades.
- En perdre connexió, canviar d’edició o tancar sessió es netegen les consultes pendents, els temporitzadors i la subscripció.
- L’indicador de la capçalera mostra **Connectat**, **Reconnectant…**, **Sense connexió** o **Error de connexió**. A **Validacions → Actualitza** pots forçar una lectura completa de l’edició.

## Medalles, estadístiques, palmarès i guia de joc

- **Tauler** mostra els dies fins al tancament (hora de Madrid) i la classificació oficial.
- **Reptes** permet proposar reptes (fins a 3 places entre pendents i aprovats), registrar marques (els temps amb unitat `time` s’introdueixen en segons) i gestionar duels (24 h per acceptar, 7 dies per jugar, 1 mes de pausa des de la sol·licitud).
- **Validacions** filtra per testimonis, proves, duels, repte o estat. Un vot favorable valida; un rebuig exigeix motiu; dos vots oposats obren desacord per a un administrador neutral.
- **Participants → Perfil** desglossa punts (5 per conquesta, 5 per completar els tres reptes d’un rival, 10 per corona vigent, 2 per segon lloc en repte mesurable aliè), estadístiques, evolució (`score_history`) i les 11 medalles (`season_insights`).
- **Participants → Rivalitats** compara dos membres i mostra el mapa de conquestes.
- **Campana → Notificacions** gestiona els avisos propis mitjançant `read_notifications` (sense push extern).
- **Historial → Palmarès** mostra les edicions tancades amb classificació final, guanyadors, conquestes, rècords i medalles.
- **Administració** mostra les propostes pendents, els desacords i l’espai del bucket `challenge-proofs` (avís als 800 MB).

## Validació

1. Obre `/reptes/tetris` en una finestra privada. Ha d’aparèixer `/login`. Entra amb un compte vinculat i comprova que tornes al repte. Recarrega la pàgina (sense error 404).
2. Comprova que un compte sense vincular veu l’avís de manca d’accés, sense dades de la competició.
3. Des de `/login`, prem **Has oblidat la contrasenya?**. Obre l’enllaç al [mateix navegador i dispositiu](https://supabase.com/docs/guides/auth/sessions/pkce-flow), desa la contrasenya nova, tanca sessió i comprova l’accés.
4. Executa `npm test` i `npm run build` (cobreix proves, Realtime, estadístiques, service worker, manifest, `vercel.json`, variables d’entorn i bloqueig offline).
5. **Només en una base local aïllada** amb les cinc migracions i `seed.sql` sense vincles previs, executa [permissions.sql](supabase/tests/permissions.sql), [game.sql](supabase/tests/game.sql), [realtime.sql](supabase/tests/realtime.sql) i [achievements.sql](supabase/tests/achievements.sql) com a `postgres`.
6. En una còpia local descartable `game<dígits>`, amb `PGPORT`, `PGUSER` i `pg` a `NODE_PATH`, executa `node supabase/tests/concurrency.cjs game123`.
7. Amb `npm run preview` o un desplegament de prova a Vercel, verifica en mòbil (Android i iOS) la instal·lació de la PWA, l’avís offline, el bloqueig d’escriptures sense connexió i l’actualització de versió del service worker.
8. En un Supabase de prova, comprova amb comptes diferents la pujada real d’una foto i un vídeo, la cancel·lació, l’accés signat, la denegació fora de l’edició, dues valoracions oposades i la resolució neutral.
9. En dos navegadors en directe, comprova la sincronització Realtime sense recarregar, la desconnexió/reconnexió i que no es descarreguen proves automàticament a la pestanya de xarxa.
