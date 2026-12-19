# The 365 Challenge

The 365 Challenge és una competició anual entre amics. Cada participant proposa tres reptes en què destaca. Durant un any, la resta pot intentar superar les seves marques i conquerir les seves corones.

La primera versió del frontend inclou el tauler de classificació, els reptes, els perfils dels participants, l’historial de conquestes i el reglament. Les dades fictícies són a `src/data/competition.js`. La base de dades, l’autenticació i el desplegament estan previstos per a fases posteriors.

## Execució local

Necessites Node.js 22.22.0 o posterior i npm. Obre un terminal d’Orca a l’arrel del repositori i executa:

```sh
npm ci
npm run dev
```

Obre `http://localhost:5173` o l’adreça que Vite indiqui al terminal. Pots iniciar l’aplicació amb la configuració local per defecte.

## Compilació de producció

```sh
npm run build
npm run preview
```

La compilació es desa a `dist/`. La previsualització local sol estar disponible a `http://localhost:4173`.
