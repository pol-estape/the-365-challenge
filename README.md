# Communist Medal League

Cada participant defensa un bronze, una plata i un or. Les medalles guanyades es conserven i la corona canvia de mans quan cau el campió. El reglament és a /reglament.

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

A **SQL Editor**, utilitza el rol `postgres`. Executa cada fitxer complet en una consulta separada, només una vegada i en ordre. **Si ja tens la fase 7 aplicada, executa només la sisena migració.** Si et falta alguna fase anterior, comença per la primera que no hagis aplicat. Aplica les migracions abans de desplegar aquesta versió del frontend.

1. [20261221000000_competition.sql](supabase/migrations/20261221000000_competition.sql) — Esquema base, RLS inicial i vistes de la competició.
2. [20261221010000_auth.sql](supabase/migrations/20261221010000_auth.sql) — Rols per temporada, vista `my_competitions` i polítiques d’autenticació.
3. [20261221020000_game.sql](supabase/migrations/20261221020000_game.sql) — Motor del joc, RPC i bucket privat `challenge-proofs` amb polítiques RLS restrictives. Requereix Storage disponible i el nom de bucket lliure.
4. [20261221030000_realtime.sql](supabase/migrations/20261221030000_realtime.sql) — Taula `competition_changes`, disparadors, publicació `supabase_realtime` i vista `season_activity`.
5. [20261221040000_achievements.sql](supabase/migrations/20261221040000_achievements.sql) — Medalles, evolució històrica (`score_history`), notificacions personals amb RLS i comprovació horària.
6. [20261222000000_medal_league.sql](supabase/migrations/20261222000000_medal_league.sql) — Inscripcions de 2027, aprovacions, duels i classificació.
7. [20261224000000_access_history.sql](supabase/migrations/20261224000000_access_history.sql) — Historial privat d’accessos i importació periòdica.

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

#### Activa l’historial de seguretat

En un projecte que ja té la lliga de medalles, aplica només la setena migració des del SQL Editor com a `postgres`. L’importador apunta al projecte de producció de la lliga. Per a altres projectes, adapta la referència de l’URL de l’API abans d’instal·lar-lo i fes servir un token propi de cada projecte.

1. A [Access Tokens](https://supabase.com/dashboard/account/tokens), crea un [token limitat](https://supabase.com/docs/guides/platform/personal-access-tokens) al projecte de la lliga amb l’únic permís **Logs → Read only**.
2. Desa’l a [Vault](https://supabase.com/dashboard/project/ohljlefzhhecgzomrtpf/integrations/vault/secrets) amb el nom `cml_logs_read`. Mantén-lo fora de Git, dels fitxers de configuració del navegador i del text de les consultes SQL. Quan caduqui, substitueix el valor del mateix secret.
3. Comprova que **Cron** tingui la tasca `cml-access-history`. Requereix les extensions `pg_cron`, `supabase_vault` i `http`. Cada cinc minuts consulta els [registres d’Auth i API Gateway](https://supabase.com/docs/guides/observability/advanced-log-filtering) amb un minut de marge i deu minuts de solapament. La primera consulta cobreix fins a 23 hores disponibles. Si falta el secret o hi ha un error, la pantalla n’informa. L’historial de la lliga s’acumula durant 30 dies, independentment de la retenció dels logs originals.
4. A **Administració → Seguretat**, comprova l’hora de l’última importació. Només hi tenen accés els administradors de l’edició vigent o de la propera si encara no ha començat. La consulta retorna 50 esdeveniments per pàgina, sense correus, identificadors d’Auth, enllaços ni tokens. Les IP es mostren només dins de l’historial. Una coincidència d’IP amb un inici de sessió pot correspondre a una xarxa compartida. Una alerta de freqüència indica cinc intents fallits, bloquejos o recuperacions en una hora des de la mateixa IP.

### 3. Separa les dades de prova de les dades reals

- **Recomanat (màxima seguretat):** crea **dos projectes separats de Supabase** (tots dos dins del pla gratuït si tens espai, o un projecte local aïllat amb `supabase start` per a proves i un únic projecte remot per a la competició real).
  - Projecte de **proves / staging**: aplica les 7 migracions + `seed.sql` + comptes ficticis. Fes-lo servir a `.env.local` i, si vols, a l’entorn *Preview* de Vercel.
  - Projecte de **producció (real)**: aplica **només les 7 migracions**, **mai executis `supabase/seed.sql`**. Crea manualment les categories, la temporada real, els perfils i els comptes reals.
- **Si has de reutilitzar un sol projecte:** evita barrejar participants o reptes de prova dins la mateixa temporada (`season_year`). No esborris dades existents a la brava ni executis SQL destructiu sobre una temporada real. Quan comencis la competició real, crea una temporada nova amb el seu any real i inscriu-hi només els comptes reals.

### 4. Crea els comptes dels participants i vincula’ls

1. A **Authentication → Users → Add user → Create new user**, crea un compte per a cada participant amb el seu correu real, una contrasenya inicial aleatòria i única (cada participant en podrà triar una de pròpia des de `/recuperar`) i marca la confirmació del correu si no utilitzes invitació per SMTP. Copia l’**UID** de cada compte.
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
values (2027, '2027-01-01', '2027-12-31', 0, 0)
on conflict (year) do nothing;

insert into public.participants (id, name, username, initials, color, bio)
values
  ('pol', 'Pol', 'pol', 'PO', 'blue', ''),
  ('gon', 'Gon', 'gon', 'GO', 'gold', '')
on conflict (id) do nothing;

insert into public.season_participants (season_year, participant_id, role)
values
  (2027, 'pol', 'admin'),
  (2027, 'gon', 'participant')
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

La sisena migració obre el 2027 amb els participants i rols de l’edició anterior, sense traslladar reptes ni resultats. Si el 2027 ja existeix, hi afegeix les inscripcions que falten sense sobreescriure els rols existents. Les dades anteriors es conserven a la base de dades i queden fora de la web. Si la web indica que la temporada està pendent d’activació, comprova que s’hagi aplicat la sisena migració al projecte de producció.

Els comptes ja vinculats mantenen el correu i la contrasenya. El gestor del projecte Supabase s’encarrega de les altes i dels vincles. Els participants poden restablir la seva contrasenya amb **Has oblidat la contrasenya?** i l’enllaç que reben per correu. El rol d’administrador de la lliga no permet gestionar comptes d’Auth.

Per a una edició nova, insereix l’any a `public.seasons` de l’1 de gener al 31 de desembre amb `medal_league=true` i posa a zero els camps antics `crown_points` i `conquest_points`. Inscriu els membres a `public.season_participants` abans de votar. A **Reptes**, cada líder o administrador redacta les tres activitats. Tots els inscrits han d’aprovar cada activitat abans de l’1 de gener. Editar-la reinicia les aprovacions.

A **Duels**, la contrapart accepta la cita o proposa un canvi. El líder registra el guanyador tan bon punt acaba el duel amb una prova privada, un enllaç o un testimoni neutral. A **Validacions**, un tercer participant ha de confirmar el resultat abans del tancament. Sense prova, només poden validar els testimonis seleccionats. Les denegacions requereixen un motiu i permeten una correcció o una resolució administrativa neutral. L’hora del registre determina FIRST, la immunitat de 48 hores del defensor per activitat i el desempat per última medalla. Les hores són de Madrid. KING es calcula en consultar la classificació després del tancament. El líder només puntua per una activitat pròpia si acaba amb la corona i no rep FIRST ni una medalla de desempat per defensar-la.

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

- Rewrites compatibles amb React Router (evita errors 404 en recarregar o obrir rutes directament com `/reptes` o `/nova-contrasenya`, sense interferir amb `/assets/`, `/icons/`, `/sw.js`, `/manifest.webmanifest`, `/offline.html` o `/favicon.png`).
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

## Funcionament de la lliga

- **Tauler** mostra el progrés de les propostes i els vots pendents abans de començar. El canvi de temporada depèn de la data del servidor en hora peninsular.
- **Duels** permet acordar cites per medalles i corones. El líder registra el resultat amb una prova o un testimoni neutral. A **Validacions**, un tercer revisa el resultat.
- **Rivalitats**, **Historial** i **Palmarès** mostren el mapa de conquestes, l’activitat i els guanyadors de les edicions tancades de la lliga de medalles.
- **Administració** permet als administradors neutrals resoldre desacords i consultar l’espai de les proves.

## Validació

1. Obre `/reptes` en una finestra privada. Ha d’aparèixer `/login`. Entra amb un compte vinculat i comprova que tornes al repte. Recarrega la pàgina (sense error 404).
2. Comprova que un compte sense vincular veu l’avís de manca d’accés, sense dades de la competició.
3. Des de `/login`, prem **Has oblidat la contrasenya?**. Obre l’enllaç al [mateix navegador i dispositiu](https://supabase.com/docs/guides/auth/sessions/pkce-flow), desa la contrasenya nova, tanca sessió i comprova l’accés.
4. Executa `npm test` i `npm run build` (cobreix proves, Realtime, estadístiques, service worker, manifest, `vercel.json`, variables d’entorn i bloqueig offline).
5. En una base **local aïllada** amb les set migracions i el seed sense vincles previs, executa [league.sql](supabase/tests/league.sql), [access_history.sql](supabase/tests/access_history.sql) i [access_sync.sql](supabase/tests/access_sync.sql) com a `postgres`. Les proves utilitzen comptes temporals i una resposta HTTP simulada i acaben amb `rollback`.
6. Comprova amb dos comptes locals que la proposta, l’aprovació i la cita es veuen en directe. Verifica amb `npm run preview` la instal·lació de la PWA i el bloqueig d’escriptures fora de línia.
