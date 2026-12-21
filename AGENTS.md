# The 365 Challenge

The 365 Challenge és una aplicació web per a una competició anual entre amics. Cada participant proposa tres reptes en què destaca. Durant un any, els altres participants poden intentar superar les seves marques i conquerir les seves corones.

## Tecnologies i abast

- React amb JavaScript i JSX, Vite i npm.
- Tailwind CSS amb el connector oficial de Vite, React Router per a la navegació i Lucide React per a les icones.
- La fase 5 incorpora Supabase Auth, PostgreSQL, RPC i Storage privat. Les regles del joc i els permisos s’apliquen al servidor. No exposis claus privilegiades ni l’esquema `competition_private`.
- Conserva les migracions aplicades i afegeix-ne de noves a `supabase/migrations/`. Mantén RLS habilitat. Les proves de base de dades només s’executen en entorns locals aïllats.

## Estructura

El projecte viu a l’arrel del repositori. L’entrada de React és a `src/main.jsx` i les rutes es defineixen a `src/App.jsx`.

| Carpeta | Ús |
| --- | --- |
| `src/components/` | Components reutilitzables de la interfície |
| `src/pages/` | Components vinculats a rutes |
| `src/services/` | Accés a serveis externs i dades remotes quan s’incorporin |
| `src/hooks/` | Hooks reutilitzables de React |
| `src/utils/` | Funcions auxiliars independents de React |
| `src/data/` | Dades estàtiques locals |

## Convencions de desenvolupament

- Escriu en català els textos visibles de la interfície i mantén `lang="ca"` al document HTML.
- Dissenya primer per a mòbil i amplia la disposició amb els punts de ruptura de Tailwind. Fes servir HTML semàntic i etiquetes accessibles quan calgui.
- Fes servir `PascalCase.jsx` per als components i les pàgines. Anomena els hooks amb el prefix `use` i conserva l’estil del codi existent.
- Mantén les pàgines i els components fàcils de llegir. Extreu codi compartit quan hi hagi un ús concret i afegeix dependències només quan el projecte les necessiti.
- Instal·la les dependències de `package-lock.json` amb `npm ci` i verifica els canvis amb `npm test` i `npm run build`. Fes servir `npm run dev` i `npm run preview` per revisar la interfície localment.
- Fes commits o push quan l’usuari ho demani explícitament.
