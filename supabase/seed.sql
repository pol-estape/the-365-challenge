-- Dades de demostració de src/data/competition.js. No es creen comptes d’Auth.
begin;

insert into public.seasons (year, starts_on, ends_on, crown_points, conquest_points, medal_league)
values
  (2026, '2026-01-01', '2026-12-31', 50, 100, false)
on conflict (year) do nothing;

insert into public.participants (id, name, username, initials, color, bio)
values
  ('pol', 'Pol', 'pol', 'PO', 'blue', ''),
  ('gon', 'Gon', 'gon', 'GO', 'gold', ''),
  ('paulito', 'Paulito', 'paulito', 'PA', 'violet', ''),
  ('antoni', 'Antoni', 'antoni', 'AN', 'green', ''),
  ('bbio', 'Bbio', 'bbio', 'BB', 'red', ''),
  ('uro', 'Uró', 'uro', 'UR', 'pink', ''),
  ('brunini', 'Brunini', 'brunini', 'BR', 'blue', ''),
  ('jampru', 'Jampru', 'jampru', 'JA', 'violet', ''),
  ('llucia', 'Llucia', 'llucia', 'LL', 'green', ''),
  ('max', 'Max', 'max', 'MA', 'gold', '')
on conflict (id) do nothing;

insert into public.season_participants (season_year, participant_id)
values
  (2026, 'pol'),
  (2026, 'gon'),
  (2026, 'paulito'),
  (2026, 'antoni'),
  (2026, 'bbio'),
  (2026, 'uro'),
  (2026, 'brunini'),
  (2026, 'jampru'),
  (2026, 'llucia'),
  (2026, 'max')
on conflict (season_year, participant_id) do nothing;

insert into public.categories (id, name, color)
values
  ('esport', 'Esport', 'green'),
  ('videojocs', 'Videojocs', 'violet'),
  ('habilitat', 'Habilitat', 'blue')
on conflict (id) do nothing;

-- Reptes i propietaris provisionals. Les marques de temps són en segons.
insert into public.challenges (season_year, id, owner_id, slot, category_id, title, kind, unit, higher_is_better, initial_record,
  description, rules)
values
  (2026, 'cursa-5-km', 'gon', 1, 'esport', 'Cursa de 5 km', 'record', 'time', false, 1235,
    'Completa cinc quilòmetres de cursa en el mínim temps possible.',
    'Fes el recorregut a l’aire lliure o en pista. Comparteix una activitat enregistrada que mostri la distància i el temps transcorregut.'),
  (2026, 'dominades', 'gon', 2, 'esport', 'Dominades seguides', 'record', 'rep.', true, 16,
    'Enllaça el màxim de dominades en un sol intent.',
    'Comença amb els braços estesos i supera la barra amb la barbeta a cada repetició. L’intent s’acaba quan deixes anar la barra.'),
  (2026, 'tetris', 'gon', 3, 'videojocs', 'Marató de Tetris', 'record', 'pts', true, 184200,
    'Aconsegueix la màxima puntuació en una partida del mode Marató.',
    'Juga en mode Marató des del nivell 1. Comparteix una captura amb la puntuació final.'),
  (2026, 'cub-de-rubik', 'paulito', 1, 'habilitat', 'Cub de Rubik 3×3', 'record', 'time', false, 32,
    'Resol un cub de Rubik 3×3 tan de pressa com puguis.',
    'Fes servir una barreja aleatòria i disposa de fins a 15 segons d’inspecció. Enregistra l’intent complet.'),
  (2026, 'escacs-rapid', 'paulito', 2, 'habilitat', 'Escacs ràpids', 'record', 'victòries', true, 5,
    'Encadena victòries en partides ràpides d’escacs.',
    'Juga partides de 10 minuts en la mateixa plataforma. Una derrota o unes taules posen fi a la ratxa.'),
  (2026, 'salt-a-corda', 'paulito', 3, 'esport', 'Salts a corda', 'record', 'salts', true, 146,
    'Completa el màxim de salts a corda en 60 segons.',
    'Compta un salt per cada volta completa de la corda. Enregistra el minut sencer amb el cronòmetre visible.'),
  (2026, 'mario-kart', 'pol', 1, 'videojocs', 'Contrarellotge de Mario Kart', 'record', 'time', false, 105,
    'Marca la millor volta individual a l’Estadi Mario Kart.',
    'Juga a Mario Kart 8 Deluxe en mode Contrarellotge a 150 cc. Comparteix la pantalla final amb el temps de la volta.'),
  (2026, 'planxa', 'pol', 2, 'esport', 'Planxa abdominal', 'record', 'time', true, 205,
    'Mantén la posició de planxa el màxim temps possible.',
    'Recolza els avantbraços i mantén el cos alineat. Atura el cronòmetre quan perdis la posició.'),
  (2026, 'tirs-lliures', 'pol', 3, 'esport', 'Tirs lliures', 'record', 'cistelles', true, 16,
    'Encistella el màxim de tirs lliures en una sèrie de vint.',
    'Fes vint llançaments des de la línia de tir lliure a una cistella reglamentària.'),
  (2026, 'geografia', 'antoni', 1, 'videojocs', 'Repte de geografia', 'record', 'pts', true, 21470,
    'Identifica cinc ubicacions del món i suma la puntuació més alta.',
    'Juga un mapa mundial de cinc rondes amb un límit de dos minuts per ronda. Comparteix el resum final.'),
  (2026, 'mecanografia', 'antoni', 2, 'habilitat', 'Mecanografia', 'record', 'ppm', true, 92,
    'Escriu el màxim de paraules per minut en una prova de mecanografia.',
    'Fes una prova de 60 segons amb el diccionari català i un mínim del 95 % de precisió.'),
  (2026, 'cursa-1-km', 'antoni', 3, 'esport', 'Cursa d’1 km', 'record', 'time', false, 236,
    'Completa un quilòmetre de cursa en el mínim temps possible.',
    'Fes la prova a l’aire lliure o en pista amb la distància i el temps transcorregut enregistrats.'),
  (2026, 'bloc', 'bbio', 1, 'esport', 'Circuit de bloc', 'record', 'blocs', true, 10,
    'Completa el màxim de blocs del circuit acordat en una hora.',
    'Escala al rocòdrom amb les normes del centre. Cada bloc compta una sola vegada i cal que un participant en validi el resultat.'),
  (2026, 'dards', 'bbio', 2, 'habilitat', 'Dards, millor sèrie', 'record', 'pts', true, 112,
    'Suma la millor puntuació possible amb tres dards.',
    'Fes els tres llançaments des de la línia reglamentària i comparteix una foto de la diana.'),
  (2026, 'rocket-league', 'bbio', 3, 'videojocs', 'Gols a Rocket League', 'record', 'gols', true, 6,
    'Marca el màxim de gols en un partit d’un contra un.',
    'Juga un partit casual estàndard de cinc minuts i comparteix el marcador final.'),
  (2026, 'sudoku', 'uro', 1, 'habilitat', 'Sudoku contrarellotge', 'record', 'time', false, 312,
    'Resol el sudoku acordat pel grup en el mínim temps possible.',
    'El cronòmetre comença en obrir el tauler i s’atura quan totes les caselles són correctes.'),
  (2026, 'pinball', 'uro', 2, 'videojocs', 'Rècord de pinball', 'record', 'pts', true, 289000,
    'Aconsegueix la millor puntuació en una partida de pinball.',
    'Fes servir la taula acordada pel grup, amb tres boles per partida, i comparteix el marcador final.'),
  (2026, 'squats', 'uro', 3, 'esport', 'Esquats en un minut', 'record', 'rep.', true, 42,
    'Completa tants esquats com puguis en 60 segons.',
    'Compta només repeticions completes i enregistra l’intent sencer.'),
  (2026, 'flexions', 'brunini', 1, 'esport', 'Flexions en un minut', 'record', 'rep.', true, 34,
    'Completa el màxim de flexions en 60 segons.',
    'Mantén el cos recte, baixa fins a tocar el coixí amb el pit i estén els braços. Grava el minut sencer de perfil.'),
  (2026, 'memoria', 'brunini', 2, 'habilitat', 'Parelles de cartes', 'record', 'time', false, 74,
    'Troba les dotze parelles en el mínim temps possible.',
    'Barreja les 24 cartes de la baralla acordada i posa-les de cap per avall. Gira’n dues per torn i grava tota la partida.'),
  (2026, 'buscamines', 'brunini', 3, 'videojocs', 'Buscamines', 'record', 'time', false, 98,
    'Resol un tauler de dificultat intermèdia tan de pressa com puguis.',
    'Juga en un tauler de 16 × 16 amb 40 mines. Comparteix una captura amb el tauler resolt i el temps final.'),
  (2026, 'natacio', 'jampru', 1, 'esport', 'Natació de 100 m', 'record', 'time', false, 93,
    'Neda cent metres lliures en el mínim temps possible.',
    'Surt des de dins de l’aigua i completa quatre llargs de 25 metres. Cal que un participant cronometri la prova.'),
  (2026, 'malabars', 'jampru', 2, 'habilitat', 'Malabars amb tres pilotes', 'record', 'recepcions', true, 68,
    'Encadena recepcions sense deixar caure cap pilota.',
    'Fes una cascada amb tres pilotes. Compta les recepcions fins a la primera caiguda i grava la sèrie sencera.'),
  (2026, 'solitari', 'jampru', 3, 'videojocs', 'Solitari clàssic', 'record', 'time', false, 156,
    'Acaba una partida de solitari en el mínim temps possible.',
    'Juga al Klondike robant una carta cada cop, sense pistes ni moviments desfets. Comparteix l’enregistrament de la partida.'),
  (2026, 'salt-horitzontal', 'llucia', 1, 'esport', 'Salt horitzontal', 'record', 'cm', true, 187,
    'Salta tan lluny com puguis des de parat.',
    'Impulsa’t amb els dos peus des de la línia. Mesura fins al taló més proper a la sortida i grava el salt i la mesura.'),
  (2026, 'trencaclosques', 'llucia', 2, 'habilitat', 'Trencaclosques de 100 peces', 'record', 'time', false, 812,
    'Completa el trencaclosques del grup en el mínim temps possible.',
    'Comença amb les peces separades i de cara amunt. Grava la prova des que toques la primera peça fins que encaixes l’última.'),
  (2026, 'bitlles', 'llucia', 3, 'esport', 'Bitlles', 'record', 'pts', true, 158,
    'Aconsegueix la puntuació més alta en una partida de bitlles.',
    'Juga deu rondes sense barreres laterals. Fes una foto del marcador final amb el resultat de cada ronda.'),
  (2026, 'tocs-pilota', 'max', 1, 'esport', 'Tocs de pilota', 'record', 'tocs', true, 53,
    'Mantén la pilota en l’aire amb els peus.',
    'Fes servir una pilota de futbol de talla 5. Grava la sèrie fins que la pilota toqui a terra o una altra part del cos.'),
  (2026, 'avions-paper', 'max', 2, 'habilitat', 'Avions de paper', 'record', 'cm', true, 765,
    'Fes volar un avió de paper tan lluny com puguis.',
    'Plega un sol full A4 sense adhesius. Llança’l en un espai interior i grava la distància fins al primer contacte amb el terra.'),
  (2026, 'serp', 'max', 3, 'videojocs', 'La serp', 'record', 'fruites', true, 47,
    'Recull el màxim de fruites en una partida.',
    'Juga a la versió acordada pel grup, amb velocitat normal i parets actives. Comparteix la pantalla del resultat final.')
on conflict (season_year, id) do nothing;

-- Les hores i les proves són simulades.
insert into public.attempts (season_year, id, challenge_id, kind, participant_id, record, occurred_at, evidence)
values
  (2026, 'c01', 'cub-de-rubik', 'record', 'pol', 29, '2026-08-03 12:00:00+00', 'Prova fictícia c01'),
  (2026, 'c02', 'rocket-league', 'record', 'antoni', 8, '2026-09-10 12:00:00+00', 'Prova fictícia c02'),
  (2026, 'c13', 'tetris', 'record', 'uro', 195500, '2026-09-26 12:00:00+00', 'Prova fictícia c13'),
  (2026, 'c03', 'pinball', 'record', 'paulito', 341000, '2026-10-05 12:00:00+00', 'Prova fictícia c03'),
  (2026, 'c04', 'dominades', 'record', 'bbio', 19, '2026-10-21 12:00:00+00', 'Prova fictícia c04'),
  (2026, 'c05', 'pinball', 'record', 'gon', 382500, '2026-11-02 12:00:00+00', 'Prova fictícia c05'),
  (2026, 'c06', 'bloc', 'record', 'gon', 12, '2026-11-13 12:00:00+00', 'Prova fictícia c06'),
  (2026, 'c14', 'tetris', 'record', 'gon', 207700, '2026-11-26 12:00:00+00', 'Prova fictícia c14'),
  (2026, 'c07', 'geografia', 'record', 'gon', 23680, '2026-12-02 12:00:00+00', 'Prova fictícia c07'),
  (2026, 'c08', 'squats', 'record', 'paulito', 51, '2026-12-11 12:00:00+00', 'Prova fictícia c08'),
  (2026, 'c09', 'mario-kart', 'record', 'antoni', 99, '2026-12-15 12:00:00+00', 'Prova fictícia c09'),
  (2026, 'c10', 'tirs-lliures', 'record', 'paulito', 18, '2026-12-17 12:00:00+00', 'Prova fictícia c10'),
  (2026, 'c11', 'cursa-5-km', 'record', 'pol', 1132, '2026-12-18 12:00:00+00', 'Prova fictícia c11'),
  (2026, 'c12', 'tetris', 'record', 'gon', 218450, '2026-12-19 12:00:00+00', 'Prova fictícia c12')
on conflict (season_year, id) do nothing;

-- Un altre participant recull la decisió del grup per a cada intent.
insert into public.validations (season_year, attempt_id, validator_id, decision, validated_at)
values
  (2026, 'c01', 'gon', 'approved', '2026-08-03 13:00:00+00'),
  (2026, 'c02', 'bbio', 'approved', '2026-09-10 13:00:00+00'),
  (2026, 'c13', 'brunini', 'approved', '2026-09-26 13:00:00+00'),
  (2026, 'c03', 'antoni', 'approved', '2026-10-05 13:00:00+00'),
  (2026, 'c04', 'uro', 'approved', '2026-10-21 13:00:00+00'),
  (2026, 'c05', 'paulito', 'approved', '2026-11-02 13:00:00+00'),
  (2026, 'c06', 'paulito', 'approved', '2026-11-13 13:00:00+00'),
  (2026, 'c14', 'paulito', 'approved', '2026-11-26 13:00:00+00'),
  (2026, 'c07', 'paulito', 'approved', '2026-12-02 13:00:00+00'),
  (2026, 'c08', 'antoni', 'approved', '2026-12-11 13:00:00+00'),
  (2026, 'c09', 'bbio', 'approved', '2026-12-15 13:00:00+00'),
  (2026, 'c10', 'antoni', 'approved', '2026-12-17 13:00:00+00'),
  (2026, 'c11', 'gon', 'approved', '2026-12-18 13:00:00+00'),
  (2026, 'c12', 'paulito', 'approved', '2026-12-19 13:00:00+00')
on conflict (season_year, attempt_id) do nothing;

insert into public.seasons(year,starts_on,ends_on,crown_points,conquest_points)
values(2027,'2027-01-01','2027-12-31',0,0) on conflict do nothing;
insert into public.season_participants(season_year,participant_id,role)
select 2027,participant_id,role from public.season_participants where season_year=2026
on conflict do nothing;

commit;
