export function competitionRules(season) {
  return [
    {
      id: 'season', title: 'La temporada', paragraphs: [
        'Cada participant proposa fins a tres reptes. L’administrador revisa les propostes. Les normes queden fixades quan comença la competició.',
        'Un repte pot premiar la marca més alta, la més baixa o la victòria en un enfrontament directe. El propietari original comença amb la corona.',
      ],
    },
    {
      id: 'attempts', title: 'Intents i validació', paragraphs: [
        'Registra la data i el resultat. Tria testimonis que hi fossin presents o adjunta fins a cinc fotos, vídeos o enllaços accessibles. Pots combinar els dos mètodes.',
        'Un testimoni o un participant que revisi les proves pot confirmar el resultat. Cap competidor pot validar el seu propi resultat. Per rebutjar-lo cal indicar el motiu.',
        'Una confirmació és suficient. Dos vots oposats deixen el resultat en revisió fins que un administrador neutral resolgui el desacord. Només compten els resultats validats.',
      ],
    },
    {
      id: 'duels', title: 'Duels directes', paragraphs: [
        'Proposa una data al campió per disputar la corona. També pots desafiar el propietari original per aconseguir la conquesta. Si ja ets campió i tens la conquesta, no pots desafiar el propietari.',
        'Si ets campió i desafies el propietari per aconseguir la conquesta, també hi poses en joc la corona. Si et guanya, la recupera.',
        'El rival té 24 hores per acceptar i disposeu d’una setmana des de l’acceptació per jugar. Si el termini venç, podeu fer una altra sol·licitud.',
        'Si jugueu, el reptador ha d’esperar un mes des de la sol·licitud per tornar a desafiar en el mateix repte, encara que canviï el campió. El rival destronat pot demanar la revenja.',
      ],
    },
    {
      id: 'crowns', title: 'Conquestes i corones', paragraphs: [
        'Per obtenir una conquesta cal superar la millor marca del propietari original en el moment de l’intent o vèncer-lo en duel. Només compta una vegada per repte i edició.',
        'La corona canvia de mans quan superes el rècord vigent o derrotes el campió. Un empat conserva la corona. Pots recuperar una corona o millorar el teu propi rècord.',
      ],
    },
    {
      id: 'scoring', title: 'Puntuació i desempat', paragraphs: [
        `Cada conquesta val ${season.conquestPoints} punts permanents. Si conquereixes els tres reptes de la mateixa persona, sumes 5 punts més. Els conserves encara que perdis la corona.`,
        `Cada corona vigent, pròpia o aliena, val ${season.crownPoints} punts provisionals. Un segon lloc en un repte mesurable aliè val 2 punts. Tots els segons empatats puntuen. Si hi ha dos primers o més, no hi ha segon lloc.`,
        'Els empats a punts es resolen pel nombre de corones vigents i, després, pel nombre de conquestes. Si persisteix l’empat, els participants comparteixen la posició.',
      ],
    },
    {
      id: 'finish', title: 'Final de temporada', paragraphs: [
        'En acabar l’últim dia, segons l’hora de Madrid, es tanquen la classificació i les validacions. Els resultats pendents, rebutjats o en revisió no puntuen. Guanya qui acaba al capdavant del marcador.',
      ],
    },
  ]
}
