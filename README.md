# The 365 Challenge

Competició anual entre amics. Cada participant proposa tres reptes i pot conquerir les corones dels altres durant la temporada.

La fase 7 afegeix medalles, estadístiques personals, rivalitats, mapa de conquestes, notificacions internes i palmarès. Cal una sessió de Supabase Auth amb perfil vinculat i inscripció. PostgreSQL comprova la identitat, el rol, l’edició i els terminis en cada operació. El navegador només pot llegir les taules autoritzades i invocar les RPC del joc.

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

A **SQL Editor**, utilitza el rol `postgres`. Executa cada fitxer complet en una consulta separada, només una vegada i en ordre. **Si ja tens la fase 6, executa només el pas 5.** Si tens la fase 5, comença al pas 4. Si tens la fase 4, comença al pas 3. Si tens la fase 3, comença al pas 2. Aplica les migracions abans de desplegar aquesta versió del frontend.

1. En un projecte nou de Supabase amb PostgreSQL 15 o posterior, executa [20261221000000_competition.sql](supabase/migrations/20261221000000_competition.sql) una sola vegada.
2. Executa [20261221010000_auth.sql](supabase/migrations/20261221010000_auth.sql) una sola vegada. Afegeix els rols per temporada, la vista `my_competitions` i les polítiques de lectura. Les inscripcions existents reben el rol `participant`.
3. Executa [20261221020000_game.sql](supabase/migrations/20261221020000_game.sql). Afegeix el motor i el bucket privat `challenge-proofs` amb les polítiques RLS. Requereix Supabase amb Storage disponible i el nom de bucket lliure. Tot el fitxer forma una transacció. Les vistes recalculen les dades anteriors amb el barem de fase 5. No es reescriuen els intents ni les decisions antigues.
4. Executa [20261221030000_realtime.sql](supabase/migrations/20261221030000_realtime.sql). Afegeix la taula d’avisos, els disparadors, la publicació i la vista d’activitat. Conserva les regles, les dades i les polítiques existents.
5. Executa [20261221040000_achievements.sql](supabase/migrations/20261221040000_achievements.sql). Calcula les medalles i l’evolució històrica, crea la bústia personal amb RLS i reconstrueix els avisos de medalles i canvis de corona. Els avisos de sol·licituds, proves i decisions comencen amb les noves operacions.
6. Opcionalment, només en una base de proves sense dades reals, executa [seed.sql](supabase/seed.sql). Crea l’edició de 2026 amb 10 participants i 30 reptes. No crea usuaris d’Auth. Si ja l’havies carregat, conserva les dades existents. Tots els participants de demostració tenen les tres places ocupades. Per provar propostes, inscriu un perfil nou o prepara una edició oberta amb places lliures.

La migració activa `pg_cron` quan està disponible i programa la comprovació al minut 7 de cada hora. Comprova que la consulta següent retorna una fila activa al projecte Supabase. Si el servidor no té l’extensió, la migració emet un avís. En aquest cas cal programar `select competition_private.check_time_awards()` cada hora amb el planificador de la base de dades i el rol `postgres`. Sense planificador, el perfil continua calculant el progrés en cada consulta, però l’avís temporal pot trigar fins a la pròxima operació del joc.

```sql
select jobname, schedule, active from cron.job where jobname = 'challenge-365-awards';
```

Amb Realtime operatiu al projecte, la migració configura [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes) sense haver de marcar taules a mà. No calen claus noves. Per comprovar-ho, aquesta consulta ha d’incloure `public.competition_changes`. És l’única taula que la fase 6 afegeix a la publicació. No hi afegeixis les taules del joc ni les de Storage.

```sql
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime';
```

Mantén [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) activat i deixa `competition_private` fora dels esquemes exposats a la Data API.

#### Si la fase 7 falla amb `42P01` perquè falta `public.season_activity`

La vista es crea a la fase 6. Comprova que ets al projecte correcte. Si la fase 5 està instal·lada, executa [restore_phase6.sql](supabase/repairs/restore_phase6.sql) al SQL Editor com a `postgres`. Aquest fitxer de recuperació manual completa els elements de Realtime que falten i es pot repetir. Quan les columnes `activitat`, `revisions` i `disparador` tinguin valor, torna a executar [20261221040000_achievements.sql](supabase/migrations/20261221040000_achievements.sql) sencer en una consulta nova. No repeteixis la migració original de Realtime després de la reparació ni tornis a carregar el seed.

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
- Els membres d’una edició poden consultar-ne les propostes, els duels, els resultats nous, les proves i les decisions. Els intents antics sense autor de registre conserven els permisos de la fase 4. El catàleg de categories és compartit entre usuaris inscrits. Una instal·lació sense seed necessita almenys una fila a `categories` amb identificador, nom i color.
- Les vistes amb `security_invoker` apliquen RLS. `official_results` exclou resultats pendents, rebutjats o en desacord. `challenge_activity` reconstrueix els canvis per data i identificador de l’intent. `current_challenges` determina el campió i el rècord. `personal_bests` i `season_scores` calculen les posicions, les corones i els punts. Els camps històrics de puntuació de `seasons` es conserven per compatibilitat. Les vistes de joc utilitzen el barem nou.
- L’aplicació obre per defecte la temporada més recent disponible i permet canviar entre les autoritzades. Si la primera càrrega falla, mostra un error amb opció de reintent.

## Actualitzacions en directe

- Cada pestanya manté un canal per a l’edició activa. En canviar de temporada o tancar sessió es cancel·len les lectures pendents, els temporitzadors i la subscripció. La política RLS de `competition_changes` comprova la inscripció al servidor mitjançant `my_seasons()`. El filtre del canal redueix el trànsit.
- Cada transacció actualitza una revisió per edició i taula afectada. El canal només escolta altes i actualitzacions d’aquests avisos. Les files contenen l’any, el nom de la taula i dos UUID opacs. Els canvis a `attempts` i `reviews` cobreixen també els testimonis i les proves vinculats per les RPC. Els fitxers només es carreguen quan s’obren.
- El client agrupa els avisos durant 180 ms i consulta els permisos i les revisions oficials. Una sol·licitud de duel actualitza `duel_schedule`. Una validació actualitza els intents, els reptes, les marques, l’activitat i `season_scores`. La puntuació i la posició provenen d’aquesta última vista. Els empats es mostren per ordre alfabètic. Les animacions respecten la preferència de moviment reduït.
- `season_activity` combina els resultats oficials amb els canvis del motor. Cada intent validat apareix una sola vegada, inclosos els empats i les marques que no superen el rècord. L’ordre és del més nou al més antic per data de la prova i identificador. Una validació tardana apareix a la data de la prova. Un desacord retira el resultat mentre no es resolgui.
- L’indicador de la capçalera mostra **Connectat**, **Reconnectant**, **Sense connexió** o **Error de connexió**. Si es perd la connexió, es conserven les últimes dades en memòria amb un avís. En reconnectar es torna a llegir tota l’edició. En tornar a una pestanya en segon pla es comproven les revisions i l’accés.

### Limitacions

Cal connexió per a la primera càrrega i per desar canvis. No hi ha cua d’escriptures fora de línia. Els reintents automàtics tenen una espera màxima de 30 segons. Si persisteix l’error, comprova la publicació, el servei Realtime i l’accés WebSocket del navegador.

La subscripció cobreix les operacions del joc, els avisos i les inscripcions de l’edició activa. Els canvis manuals de perfils, categories, vincles d’Auth o dates de temporada i l’espai de Storage no generen avisos propis. A **Validacions → Actualitza** pots forçar una lectura completa de l’edició. Si es revoca una inscripció, RLS impedeix rebre nous avisos d’aquella edició. Les dades ja carregades es retiren quan es torna a comprovar l’accés.

Les consultes afectades es rellegeixen per edició, amb paginació. Per a competicions amb molts intents caldrà mesurar el cost de les vistes i del volum de metadades de validació.

## Fase 7

- **Tauler** compta els dies fins al tancament amb `today` i `ends_on` de Supabase. Inclou l’últim dia de Madrid. La pestanya activa torna a consultar el servidor en canviar de dia.
- **Participants → Perfil** mostra punts, corones, conquestes, intents, duels i marques. Les dues persones d’un duel acumulen un intent. Els empats entren al denominador del percentatge de victòries. Sense duels, es mostra un guió. Els intents antics sense autor de registre respecten els permisos anteriors i el recompte visible pot ser inferior per a un participant que per a un administrador.
- **Evolució** mostra la situació al final de cada dia amb activitat, amb una taula accessible i un filtre dels últims set dies amb dades. La RPC `score_history` reconstrueix els punts i els desempats des de l’inici amb les decisions oficials actuals. Una validació tardana pot canviar el passat. El sistema no conserva instantànies de com es veia el tauler abans de corregir un resultat ni les dates d’inscripció. Per als reptes antics sense data d’aprovació es pren l’inici de temporada. Si hi ha un resultat oficial anterior a l’aprovació, compta des d’aquell primer resultat.
- **Participants → Rivalitats** compara dos membres de la mateixa edició. Les corones robades compten canvis directes de titular entre els rivals. Les conquestes es compten una vegada per repte del propietari original. El mapa permet obrir els reptes de cada parella.
- **Campana → Notificacions** permet obrir el repte, l’intent o la sala de trofeus i marcar un avís o tota la bústia de l’edició com a llegida. Una prova avisa els revisors neutrals una vegada per intent. Si ja són testimonis, reben l’avís de testimoni. La RPC `read_notifications` només modifica la lectura del destinatari autenticat. Realtime reutilitza `competition_changes`. Mantén `notifications` fora de la publicació. No hi ha push ni enviaments externs.
- **Historial → Palmarès** permet triar entre edicions pròpies tancades. Mostra tots els guanyadors en cas d’empat, la classificació final, les conquestes, els rècords i els reconeixements.

### Sala de trofeus

La RPC `season_insights` calcula les onze medalles amb l’historial oficial. El perfil mostra la primera data en què es va assolir cada fita i el millor progrés. Els desacords, les correccions i els canvis en els reptes disponibles poden modificar el resultat. Les medalles no sumen punts. Només es desen els avisos, amb una clau única per edició, destinatari, tipus i esdeveniment.

| Medalla | Condició |
| --- | --- |
| Primera sang | Primera conquesta de l’edició del participant. |
| Conqueridor | Cinc corones simultànies o totes les disponibles si n’hi ha menys. |
| Fortalesa | Totes les corones pròpies disponibles, fins a tres, durant 90 dies seguits. |
| Destronador | Tres reptes d’un rival. Si cap rival en té tres, s’aplica el màxim que ofereix un mateix rival. |
| Invicte | Cinc victòries seguides en duel. Un empat o una derrota talla la ratxa. |
| La revenja | Recuperar una corona perduda. |
| Multidisciplinari | Conquestes en tres categories o totes les categories alienes disponibles si n’hi ha menys. |
| Llarga vida al rei | Conservar una mateixa corona durant 100 dies seguits. |
| Àrbitre | Aprovar deu resultats oficials diferents, incloses les validacions antigues. |
| Col·leccionista | Conquerir deu reptes diferents o tots els aliens si n’hi ha menys. |
| Perseverant | Cinc intents oficials sense conquesta en un mateix repte i una conquesta posterior. |

Cap llindar zero desbloqueja una medalla. Els regnats s’aturen a la pèrdua de la corona o al tancament de l’edició. Es compten períodes complets de 24 hores. El total suma la durada de cada corona abans d’arrodonir a la baixa i pot superar la durada de l’edició. Una millora del campió conserva el regnat.

## Guia de la competició

- **Reptes** permet proposar una marca alta, baixa o un duel. Les propostes pendents i els reptes aprovats ocupen tres places com a màxim. L’administrador revisa les propostes a **Administració**. Rebutjar-ne una allibera la plaça. Les normes d’un repte aprovat queden protegides a partir del primer dia.
- A la fitxa del repte, registra una marca o proposa una data al campió o al propietari original. Els temps amb unitat interna `time` s’introdueixen en segons. El rival accepta la data en 24 hores. Des de l’acceptació hi ha una setmana per jugar. Si el termini venç es pot fer una altra sol·licitud. Qualsevol dels dos pot registrar el resultat, un sol cop. Després de jugar, el reptador ha d’esperar un mes des de la data de sol·licitud per tornar a desafiar en aquell repte, encara que canviï el rival. El destronat pot demanar la revenja. Un campió que ja té la conquesta no pot desafiar el propietari original.
- A **Validacions** filtra per testimoni, proves, duels, repte o estat. Només pot votar un testimoni seleccionat o un participant que revisi les proves, sempre aliè als competidors. El rebuig exigeix motiu. Un vot favorable valida el resultat. Un altre revisor pot discrepar des de la llista de validats o rebutjats. Dos vots oposats suspenen el resultat i només un administrador neutral pot resoldre el desacord. Cal un segon administrador si el primer és competidor. Cada vot i resolució conserva autor, hora i motiu.
- Una conquesta val 5 punts permanents per superar la millor marca del propietari en aquell moment o vèncer-lo en duel. Completar els seus tres reptes suma 5 punts més. Cada corona val 10 punts provisionals. Un segon lloc en un repte mesurable aliè en val 2. Els segons empatats puntuen tots i dos primers deixen desert el segon lloc. Un empat de marca conserva el campió. **Historial** separa els canvis de corona de les conquestes. El perfil desglossa els punts.
- Les RPC serialitzen les operacions per edició i es tanquen al final de l’últim dia a Europa/Madrid, incloses les validacions. El desempat general prioritza corones i després conquestes. Si persisteix, es comparteix posició.

## Proves i Storage

La migració crea el bucket i les polítiques. No cal crear-los a mà. A **Storage**, comprova que `challenge-proofs` sigui privat i que el límit global del projecte admeti almenys 20 MB si vols acceptar vídeos d’aquesta mida. Evita polítiques generals que obrin l’accés. No cal cap clau nova al frontend.

- Es poden combinar testimonis i fins a cinc proves per resultat. El navegador converteix JPEG, PNG i WebP a WebP o JPEG, amb un màxim de 1920 píxels, un objectiu de 500 KB i un límit final de 2 MB. Vídeos MP4 i WebM fins a 20 MB, preferiblement a 720p. El bucket limita formats i mida. La RPC verifica la reserva, l’autor, l’extensió, el MIME i la mida de Storage. No hi ha transcodificació ni inspecció binària al servidor.
- Els enllaços HTTP/HTTPS només es desen com a URL. La privacitat i l’accés al contingut extern depenen del servei d’origen. Les proves de Storage només es carreguen quan s’obren, amb URL signada de cinc minuts. Es pot renovar l’accés. Els vídeos no es reprodueixen automàticament.
- Les pujades es reserven abans d’enviar els fitxers. Si falla el registre o es cancel·la, el client abandona les reserves i intenta retirar els fitxers mitjançant l’API de Storage. Si es perd la connexió o es tanca la pestanya, en tornar a carregar l’edició el mateix usuari recupera la neteja pendent i abandona reserves obertes fa més de 24 hores. No hi ha cap tasca de neteja en segon pla. Les proves vinculades no es poden substituir ni eliminar des de l’aplicació.
- **Administració** mostra l’ocupació total del bucket en totes les edicions i avisa en superar 800 MB. L’accés a cada prova segueix restringit als membres de la seva edició.

## Validació

1. Obre `/reptes/tetris` en una finestra privada. Ha d’aparèixer `/login`. Entra amb Pol i comprova que tornes al repte. Recarrega la pàgina i comprova que la sessió es manté.
2. Amb les dades de prova, comprova al tauler els 10 participants, 30 corones, 12 conquestes i 364 punts totals. L’activitat té 14 millores, incloses una recuperació de corona pròpia i una millora del campió. Revisa els perfils, el reglament i l’historial.
3. Tanca la sessió i prova el botó de retrocés. Torna a entrar amb Gon i comprova el perfil i el rol. El tercer compte ha de veure l’avís de manca d’accés, sense dades de la competició.
4. Des de `/login`, prem **Has oblidat la contrasenya?**. Obre l’enllaç al [mateix navegador i dispositiu](https://supabase.com/docs/guides/auth/sessions/pkce-flow), desa la contrasenya nova, tanca la sessió i comprova que hi pots tornar a entrar.
5. Executa `npm test` i `npm run build`. Les proves del client simulen el canal i les lectures de dos comptes, inclosos els avisos repetits, les respostes tardanes, les desconnexions i el canvi d’edició. També cobreixen les pujades, els errors i les posicions compartides.
6. **Només en una base local aïllada** amb les cinc migracions i el seed sense vincles previs, executa [permissions.sql](supabase/tests/permissions.sql), [game.sql](supabase/tests/game.sql), [realtime.sql](supabase/tests/realtime.sql) i [achievements.sql](supabase/tests/achievements.sql) com a `postgres`. Simulen identitats amb RLS i acaben amb `rollback`. La darrera prova comprova les medalles, dates, regnats, classificació reconstruïda, duplicats i permisos de lectura. La prova de Storage simula les metadades dins la transacció.
7. En una còpia local descartable anomenada `game` seguida de dígits, configura `PGPORT`, `PGUSER` i, si escau, `PGPASSWORD`. Amb el client Node `pg` disponible a `NODE_PATH`, executa `node supabase/tests/concurrency.cjs game123` adaptant el nom. Obre connexions simultànies a 127.0.0.1 i deixa les dades de prova a la còpia.
8. En un Supabase de prova, comprova amb comptes diferents l’enviament real d’una foto i un vídeo, la cancel·lació, l’accés signat i la denegació fora de l’edició. Contrasta l’espai amb el panell i prova dues valoracions oposades i una resolució neutral.
9. En un Supabase local aïllat amb Realtime, obre dos perfils de navegador en una edició activa. Envia una marca superior al rècord des del primer amb el segon com a testimoni. Comprova que apareix a **Validacions** del segon, valida-la i compara posicions, punts, corones i activitat en tots dos perfils sense recarregar. Prova també una sol·licitud de duel i un rebuig. Confirma a la pestanya de xarxa que no es descarreguen proves.
10. Desconnecta un navegador mentre l’altre fa un canvi. Comprova l’avís i que el primer recupera el canvi una sola vegada en reconnectar. Canvia d’edició i tanca sessió. Verifica que s’abandona el canal anterior i que no arriben avisos d’una edició sense inscripció.
