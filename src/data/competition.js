export const season = {
  year: 2026,
  startsOn: '2026-01-01',
  endsOn: '2026-12-31',
  crownPoints: 50,
  conquestPoints: 100,
}

export const participants = [
  { id: 'pol', name: 'Pol', username: 'pol', initials: 'PO', color: 'blue', bio: '' },
  { id: 'gon', name: 'Gon', username: 'gon', initials: 'GO', color: 'gold', bio: '' },
  { id: 'paulito', name: 'Paulito', username: 'paulito', initials: 'PA', color: 'violet', bio: '' },
  { id: 'antoni', name: 'Antoni', username: 'antoni', initials: 'AN', color: 'green', bio: '' },
  { id: 'bbio', name: 'Bbio', username: 'bbio', initials: 'BB', color: 'red', bio: '' },
  { id: 'uro', name: 'Uró', username: 'uro', initials: 'UR', color: 'pink', bio: '' },
  { id: 'brunini', name: 'Brunini', username: 'brunini', initials: 'BR', color: 'blue', bio: '' },
  { id: 'jampru', name: 'Jampru', username: 'jampru', initials: 'JA', color: 'violet', bio: '' },
  { id: 'llucia', name: 'Llucia', username: 'llucia', initials: 'LL', color: 'green', bio: '' },
  { id: 'max', name: 'Max', username: 'max', initials: 'MA', color: 'gold', bio: '' },
]

export const categories = [
  { id: 'esport', name: 'Esport', color: 'green' },
  { id: 'videojocs', name: 'Videojocs', color: 'violet' },
  { id: 'habilitat', name: 'Habilitat', color: 'blue' },
]

// Reptes, propietaris i resultats provisionals per a la demostració.
export const challenges = [
  { id: 'cursa-5-km', title: 'Cursa de 5 km', categoryId: 'esport', ownerId: 'gon', unit: 'time', initialRecord: 1235, description: 'Completa cinc quilòmetres de cursa en el mínim temps possible.', rules: 'Fes el recorregut a l’aire lliure o en pista. Comparteix una activitat enregistrada que mostri la distància i el temps transcorregut.' },
  { id: 'dominades', title: 'Dominades seguides', categoryId: 'esport', ownerId: 'gon', unit: 'rep.', initialRecord: 16, description: 'Enllaça el màxim de dominades en un sol intent.', rules: 'Comença amb els braços estesos i supera la barra amb la barbeta a cada repetició. L’intent s’acaba quan deixes anar la barra.' },
  { id: 'tetris', title: 'Marató de Tetris', categoryId: 'videojocs', ownerId: 'gon', unit: 'pts', initialRecord: 184200, description: 'Aconsegueix la màxima puntuació en una partida del mode Marató.', rules: 'Juga en mode Marató des del nivell 1. Comparteix una captura amb la puntuació final.' },
  { id: 'cub-de-rubik', title: 'Cub de Rubik 3×3', categoryId: 'habilitat', ownerId: 'paulito', unit: 'time', initialRecord: 32, description: 'Resol un cub de Rubik 3×3 tan de pressa com puguis.', rules: 'Fes servir una barreja aleatòria i disposa de fins a 15 segons d’inspecció. Enregistra l’intent complet.' },
  { id: 'escacs-rapid', title: 'Escacs ràpids', categoryId: 'habilitat', ownerId: 'paulito', unit: 'victòries', initialRecord: 5, description: 'Encadena victòries en partides ràpides d’escacs.', rules: 'Juga partides de 10 minuts en la mateixa plataforma. Una derrota o unes taules posen fi a la ratxa.' },
  { id: 'salt-a-corda', title: 'Salts a corda', categoryId: 'esport', ownerId: 'paulito', unit: 'salts', initialRecord: 146, description: 'Completa el màxim de salts a corda en 60 segons.', rules: 'Compta un salt per cada volta completa de la corda. Enregistra el minut sencer amb el cronòmetre visible.' },
  { id: 'mario-kart', title: 'Contrarellotge de Mario Kart', categoryId: 'videojocs', ownerId: 'pol', unit: 'time', initialRecord: 105, description: 'Marca la millor volta individual a l’Estadi Mario Kart.', rules: 'Juga a Mario Kart 8 Deluxe en mode Contrarellotge a 150 cc. Comparteix la pantalla final amb el temps de la volta.' },
  { id: 'planxa', title: 'Planxa abdominal', categoryId: 'esport', ownerId: 'pol', unit: 'time', higherIsBetter: true, initialRecord: 205, description: 'Mantén la posició de planxa el màxim temps possible.', rules: 'Recolza els avantbraços i mantén el cos alineat. Atura el cronòmetre quan perdis la posició.' },
  { id: 'tirs-lliures', title: 'Tirs lliures', categoryId: 'esport', ownerId: 'pol', unit: 'cistelles', initialRecord: 16, description: 'Encistella el màxim de tirs lliures en una sèrie de vint.', rules: 'Fes vint llançaments des de la línia de tir lliure a una cistella reglamentària.' },
  { id: 'geografia', title: 'Repte de geografia', categoryId: 'videojocs', ownerId: 'antoni', unit: 'pts', initialRecord: 21470, description: 'Identifica cinc ubicacions del món i suma la puntuació més alta.', rules: 'Juga un mapa mundial de cinc rondes amb un límit de dos minuts per ronda. Comparteix el resum final.' },
  { id: 'mecanografia', title: 'Mecanografia', categoryId: 'habilitat', ownerId: 'antoni', unit: 'ppm', initialRecord: 92, description: 'Escriu el màxim de paraules per minut en una prova de mecanografia.', rules: 'Fes una prova de 60 segons amb el diccionari català i un mínim del 95 % de precisió.' },
  { id: 'cursa-1-km', title: 'Cursa d’1 km', categoryId: 'esport', ownerId: 'antoni', unit: 'time', initialRecord: 236, description: 'Completa un quilòmetre de cursa en el mínim temps possible.', rules: 'Fes la prova a l’aire lliure o en pista amb la distància i el temps transcorregut enregistrats.' },
  { id: 'bloc', title: 'Circuit de bloc', categoryId: 'esport', ownerId: 'bbio', unit: 'blocs', initialRecord: 10, description: 'Completa el màxim de blocs del circuit acordat en una hora.', rules: 'Escala al rocòdrom amb les normes del centre. Cada bloc compta una sola vegada i cal que un participant en validi el resultat.' },
  { id: 'dards', title: 'Dards, millor sèrie', categoryId: 'habilitat', ownerId: 'bbio', unit: 'pts', initialRecord: 112, description: 'Suma la millor puntuació possible amb tres dards.', rules: 'Fes els tres llançaments des de la línia reglamentària i comparteix una foto de la diana.' },
  { id: 'rocket-league', title: 'Gols a Rocket League', categoryId: 'videojocs', ownerId: 'bbio', unit: 'gols', initialRecord: 6, description: 'Marca el màxim de gols en un partit d’un contra un.', rules: 'Juga un partit casual estàndard de cinc minuts i comparteix el marcador final.' },
  { id: 'sudoku', title: 'Sudoku contrarellotge', categoryId: 'habilitat', ownerId: 'uro', unit: 'time', initialRecord: 312, description: 'Resol el sudoku acordat pel grup en el mínim temps possible.', rules: 'El cronòmetre comença en obrir el tauler i s’atura quan totes les caselles són correctes.' },
  { id: 'pinball', title: 'Rècord de pinball', categoryId: 'videojocs', ownerId: 'uro', unit: 'pts', initialRecord: 289000, description: 'Aconsegueix la millor puntuació en una partida de pinball.', rules: 'Fes servir la taula acordada pel grup, amb tres boles per partida, i comparteix el marcador final.' },
  { id: 'squats', title: 'Esquats en un minut', categoryId: 'esport', ownerId: 'uro', unit: 'rep.', initialRecord: 42, description: 'Completa tants esquats com puguis en 60 segons.', rules: 'Compta només repeticions completes i enregistra l’intent sencer.' },
  { id: 'flexions', title: 'Flexions en un minut', categoryId: 'esport', ownerId: 'brunini', unit: 'rep.', initialRecord: 34, description: 'Completa el màxim de flexions en 60 segons.', rules: 'Mantén el cos recte, baixa fins a tocar el coixí amb el pit i estén els braços. Grava el minut sencer de perfil.' },
  { id: 'memoria', title: 'Parelles de cartes', categoryId: 'habilitat', ownerId: 'brunini', unit: 'time', initialRecord: 74, description: 'Troba les dotze parelles en el mínim temps possible.', rules: 'Barreja les 24 cartes de la baralla acordada i posa-les de cap per avall. Gira’n dues per torn i grava tota la partida.' },
  { id: 'buscamines', title: 'Buscamines', categoryId: 'videojocs', ownerId: 'brunini', unit: 'time', initialRecord: 98, description: 'Resol un tauler de dificultat intermèdia tan de pressa com puguis.', rules: 'Juga en un tauler de 16 × 16 amb 40 mines. Comparteix una captura amb el tauler resolt i el temps final.' },
  { id: 'natacio', title: 'Natació de 100 m', categoryId: 'esport', ownerId: 'jampru', unit: 'time', initialRecord: 93, description: 'Neda cent metres lliures en el mínim temps possible.', rules: 'Surt des de dins de l’aigua i completa quatre llargs de 25 metres. Cal que un participant cronometri la prova.' },
  { id: 'malabars', title: 'Malabars amb tres pilotes', categoryId: 'habilitat', ownerId: 'jampru', unit: 'recepcions', initialRecord: 68, description: 'Encadena recepcions sense deixar caure cap pilota.', rules: 'Fes una cascada amb tres pilotes. Compta les recepcions fins a la primera caiguda i grava la sèrie sencera.' },
  { id: 'solitari', title: 'Solitari clàssic', categoryId: 'videojocs', ownerId: 'jampru', unit: 'time', initialRecord: 156, description: 'Acaba una partida de solitari en el mínim temps possible.', rules: 'Juga al Klondike robant una carta cada cop, sense pistes ni moviments desfets. Comparteix l’enregistrament de la partida.' },
  { id: 'salt-horitzontal', title: 'Salt horitzontal', categoryId: 'esport', ownerId: 'llucia', unit: 'cm', initialRecord: 187, description: 'Salta tan lluny com puguis des de parat.', rules: 'Impulsa’t amb els dos peus des de la línia. Mesura fins al taló més proper a la sortida i grava el salt i la mesura.' },
  { id: 'trencaclosques', title: 'Trencaclosques de 100 peces', categoryId: 'habilitat', ownerId: 'llucia', unit: 'time', initialRecord: 812, description: 'Completa el trencaclosques del grup en el mínim temps possible.', rules: 'Comença amb les peces separades i de cara amunt. Grava la prova des que toques la primera peça fins que encaixes l’última.' },
  { id: 'bitlles', title: 'Bitlles', categoryId: 'esport', ownerId: 'llucia', unit: 'pts', initialRecord: 158, description: 'Aconsegueix la puntuació més alta en una partida de bitlles.', rules: 'Juga deu rondes sense barreres laterals. Fes una foto del marcador final amb el resultat de cada ronda.' },
  { id: 'tocs-pilota', title: 'Tocs de pilota', categoryId: 'esport', ownerId: 'max', unit: 'tocs', initialRecord: 53, description: 'Mantén la pilota en l’aire amb els peus.', rules: 'Fes servir una pilota de futbol de talla 5. Grava la sèrie fins que la pilota toqui a terra o una altra part del cos.' },
  { id: 'avions-paper', title: 'Avions de paper', categoryId: 'habilitat', ownerId: 'max', unit: 'cm', initialRecord: 765, description: 'Fes volar un avió de paper tan lluny com puguis.', rules: 'Plega un sol full A4 sense adhesius. Llança’l en un espai interior i grava la distància fins al primer contacte amb el terra.' },
  { id: 'serp', title: 'La serp', categoryId: 'videojocs', ownerId: 'max', unit: 'fruites', initialRecord: 47, description: 'Recull el màxim de fruites en una partida.', rules: 'Juga a la versió acordada pel grup, amb velocitat normal i parets actives. Comparteix la pantalla del resultat final.' },
]

export const recordAttempts = [
  { id: 'c01', challengeId: 'cub-de-rubik', participantId: 'pol', record: 29, date: '2026-08-03' },
  { id: 'c02', challengeId: 'rocket-league', participantId: 'antoni', record: 8, date: '2026-09-10' },
  { id: 'c13', challengeId: 'tetris', participantId: 'uro', record: 195500, date: '2026-09-26' },
  { id: 'c03', challengeId: 'pinball', participantId: 'paulito', record: 341000, date: '2026-10-05' },
  { id: 'c04', challengeId: 'dominades', participantId: 'bbio', record: 19, date: '2026-10-21' },
  { id: 'c05', challengeId: 'pinball', participantId: 'gon', record: 382500, date: '2026-11-02' },
  { id: 'c06', challengeId: 'bloc', participantId: 'gon', record: 12, date: '2026-11-13' },
  { id: 'c14', challengeId: 'tetris', participantId: 'gon', record: 207700, date: '2026-11-26' },
  { id: 'c07', challengeId: 'geografia', participantId: 'gon', record: 23680, date: '2026-12-02' },
  { id: 'c08', challengeId: 'squats', participantId: 'paulito', record: 51, date: '2026-12-11' },
  { id: 'c09', challengeId: 'mario-kart', participantId: 'antoni', record: 99, date: '2026-12-15' },
  { id: 'c10', challengeId: 'tirs-lliures', participantId: 'paulito', record: 18, date: '2026-12-17' },
  { id: 'c11', challengeId: 'cursa-5-km', participantId: 'pol', record: 1132, date: '2026-12-18' },
  { id: 'c12', challengeId: 'tetris', participantId: 'gon', record: 218450, date: '2026-12-19' },
]

export const rules = [
  { id: 'season', title: 'La temporada', paragraphs: ['La competició dura un any. Cada participant proposa tres reptes amb una marca inicial, una unitat de mesura i unes condicions que tothom pugui seguir.', 'Cada repte comença amb una corona en mans de la persona que l’ha proposat. Qualsevol participant pot intentar millorar la marca vigent.'] },
  { id: 'attempts', title: 'Intents i validació', paragraphs: ['Segueix les condicions del repte i comparteix una prova del teu resultat amb el grup. La prova ha d’incloure la marca i permetre comprovar que s’han respectat les condicions.', 'El grup valida cada resultat abans d’incorporar-lo al marcador. Una marca igualada manté el rècord i la corona vigents.'] },
  { id: 'crowns', title: 'Conquestes i corones', paragraphs: ['Quan superes el rècord d’una altra persona, en conquereixes la corona. També pots recuperar una corona que havies perdut.', 'Si ja tens la corona i millores la teva pròpia marca, s’actualitza el rècord i conserves la corona.'] },
  { id: 'scoring', title: 'Puntuació i desempat', paragraphs: [`Cada corona vigent val ${season.crownPoints} punts. Cada conquesta validada suma ${season.conquestPoints} punts, encara que més endavant perdis aquella corona. Millorar el teu propi rècord actualitza la marca sense sumar punts de conquesta.`, 'Els empats a punts es resolen pel nombre de corones vigents i, després, pel nombre de conquestes. Si persisteix l’empat, els participants comparteixen la posició.'] },
  { id: 'finish', title: 'Final de temporada', paragraphs: ['Quan acaba la temporada, es tanca la classificació. Guanya la persona que hagi acabat al capdavant del marcador.'] },
]
