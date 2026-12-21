export function competitionRules(season) {
  return [
    { id: 'season', title: 'La temporada', paragraphs: ['La competició dura un any. Cada participant proposa tres reptes amb una marca inicial, una unitat de mesura i unes condicions que tothom pugui seguir.', 'Cada repte comença amb una corona en mans de la persona que l’ha proposat. Qualsevol participant pot intentar millorar la marca vigent.'] },
    { id: 'attempts', title: 'Intents i validació', paragraphs: ['Segueix les condicions del repte i comparteix una prova del teu resultat amb el grup. La prova ha d’incloure la marca i permetre comprovar que s’han respectat les condicions.', 'El grup valida cada resultat abans d’incorporar-lo al marcador. Una marca igualada manté el rècord i la corona vigents.'] },
    { id: 'crowns', title: 'Conquestes i corones', paragraphs: ['Quan superes el rècord d’una altra persona, en conquereixes la corona. També pots recuperar una corona que havies perdut.', 'Si ja tens la corona i millores la teva pròpia marca, s’actualitza el rècord i conserves la corona.'] },
    { id: 'scoring', title: 'Puntuació i desempat', paragraphs: [`Cada corona vigent val ${season.crownPoints} punts. Cada conquesta validada suma ${season.conquestPoints} punts, encara que més endavant perdis aquella corona. Millorar el teu propi rècord actualitza la marca sense sumar punts de conquesta.`, 'Els empats a punts es resolen pel nombre de corones vigents i, després, pel nombre de conquestes. Si persisteix l’empat, els participants comparteixen la posició.'] },
    { id: 'finish', title: 'Final de temporada', paragraphs: ['Quan acaba la temporada, es tanca la classificació. Guanya la persona que hagi acabat al capdavant del marcador.'] },
  ]
}
