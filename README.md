# The 365 Challenge

The 365 Challenge és una competició anual entre amics. Cada participant proposa tres reptes en què destaca. Durant un any, la resta pot intentar superar les seves marques i conquerir les seves corones.

La fase 3 incorpora l’esquema PostgreSQL i els serveis de lectura de Supabase. El tauler, els reptes, els perfils, l’historial i el reglament continuen fent servir `src/data/competition.js`, fins i tot si configures Supabase. L’autenticació i el tancament definitiu de la classificació queden per a fases posteriors.

## Execució local

Necessites Node.js 22.22.0 o posterior i npm. Des de l’arrel del repositori, executa les ordres següents.

```sh
npm ci
npm run dev
```

Obre `http://localhost:5173` o l’adreça que Vite indiqui al terminal. Per veure la demostració pots ometre tota la configuració de Supabase.

## Preparar el projecte de Supabase

Fes servir el projecte de desenvolupament amb PostgreSQL 15 o posterior. Comprova que encara no hi hagis creat les taules de la competició. La migració pressuposa els rols i l’esquema `auth` de Supabase.

1. Obre el projecte al [tauler de Supabase](https://supabase.com/dashboard) i entra a **SQL Editor**. Crea una consulta amb **New query** i fes servir el rol `postgres`.
2. Copia tot el contingut de [20261221000000_competition.sql](supabase/migrations/20261221000000_competition.sql), enganxa’l a l’editor i prem **Run**. Executa aquesta migració una sola vegada. Si falla, revisa l’error abans de continuar.
3. En una altra consulta, enganxa tot el contingut de [seed.sql](supabase/seed.sql) i prem **Run**. Fes-ho només si vols carregar la demostració en una base sense dades reals de la competició. Els identificadors fixos permeten repetir la càrrega sense duplicar files ni sobreescriure les existents.
4. Per comprovar el resultat, executa aquesta consulta al mateix editor amb el rol `postgres`.

```sql
select count(*) as participants, sum(crowns) as corones,
       sum(conquests) as conquestes, sum(points) as punts
from public.season_scores
where season_year = 2026;
```

La demostració ha de donar **10 participants, 30 corones, 13 conquestes i 2.800 punts**. Dels 14 intents aprovats, l’últim de Tetris millora la marca del mateix campió. Els noms d’usuari, l’assignació dels reptes i els resultats són provisionals. La càrrega no crea comptes d’Auth.

## Configurar les variables d’entorn

1. Al tauler del projecte, obre **Connect** i copia **Project URL** i **Publishable key**. La [guia oficial de React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs) indica on trobar aquests valors.
2. A l’arrel, al costat de `package.json`, copia `.env.example` a `.env.local`. Si ja tens el fitxer, edita’l conservant les altres variables. En PowerShell pots crear-lo amb `if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }`.
3. Substitueix els valors d’exemple pels del teu projecte.

```dotenv
VITE_SUPABASE_URL=https://el-teu-projecte.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_substitueix_aquest_valor
```

4. Reinicia `npm run dev` si ja estava en marxa. Git ignora `.env.local`. Ho pots verificar amb `git check-ignore -v .env.local`.

Vite exposa les variables `VITE_*` al navegador. Utilitza exclusivament la [clau publicable](https://supabase.com/docs/guides/getting-started/api-keys). No hi posis cap clau secreta, cap clau `service_role` ni la contrasenya de PostgreSQL.

## Model, accés i serveis

- `seasons` defineix el calendari i el valor de cada corona i conquesta. `season_participants` inscriu els perfils de `participants` en cada edició. Cada propietari té tres places per a reptes a `challenges`.
- `attempts` recull la prova i la marca o el resultat del duel. `validations` recull una única decisió del grup per intent. Sense decisió, l’intent queda pendent. L’ordre és el de la prova, amb l’identificador com a desempat. El calendari fa servir `Europe/Madrid`.
- `challenge_activity` mostra les millores aprovades. Filtra per `is_conquest = true` per veure només els canvis de corona. `current_challenges` retorna el campió i la marca vigents. `season_scores` calcula els totals de lectura sense emmagatzemar punts ni conquestes per duplicat.
- Els 30 reptes de demostració són de marca. Com a criteri provisional per als duels, només canvia la corona quan el desafiant venç el campió vigent. Un empat manté la corona.
- Totes les taules tenen [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) i les vistes fan servir `security_invoker`. El navegador no pot escriure. Les lectures requereixen una sessió no anònima, un vincle amb un participant i la inscripció a l’edició. Deixa `competition_private` fora dels esquemes exposats a l’API.
- Quan s’incorpori l’autenticació, una operació administrativa vincularà cada perfil amb un usuari real mitjançant `competition_private.accounts(participant_id, user_id)`, on `user_id` referencia `auth.users.id`. Ara aquesta taula queda buida. La clau publicable sola no dona accés a les dades.
- `src/services/supabase.js` crea el client en la primera consulta. `src/services/competition.js` prepara les lectures d’edicions, participants, categories, reptes, intents amb validacions, activitat i puntuacions. Les pàgines encara no criden aquests serveis.

## Compilació de producció

```sh
npm run build
npm run preview
```

La compilació es desa a `dist/`. La previsualització local sol estar disponible a `http://localhost:4173`.
