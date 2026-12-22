import { BookOpen, CalendarDays, Crown, Flag, Medal, ShieldCheck, Swords, Trophy } from 'lucide-react'
import { Link } from 'react-router'
import { tierLabels, tierValues, tierColors } from '../data/medals.js'
import PageHeading from '../components/PageHeading.jsx'
import { competitionRules } from '../data/competition.js'
import { useCompetition } from '../hooks/useCompetition.js'

const ruleIcons = {
  season: CalendarDays,
  attempts: ShieldCheck,
  duels: Swords,
  crowns: Crown,
  scoring: Trophy,
  finish: Flag,
}

function ArchiveRules() {
  const { season } = useCompetition()
  const rules = competitionRules(season)
  const dateFormat = new Intl.DateTimeFormat('ca', { dateStyle: 'long', timeZone: 'UTC' })

  return (
    <>
      <ol className="grid max-w-4xl gap-4">
        {rules.map((rule) => {
          const Icon = ruleIcons[rule.id]
          return (
            <li key={rule.id} className="panel p-5 sm:p-6">
              <h2 className="flex items-center gap-3 font-display text-xl font-bold">
                <span className="icon-tile size-9">
                  <Icon size={18} aria-hidden="true" />
                </span>
                {rule.title}
              </h2>
              <div className="mt-3 space-y-3 leading-relaxed text-muted">
                {rule.id === 'season' && (
                  <p className="font-semibold text-gold">
                    Del {dateFormat.format(new Date(season.startsOn))} al{' '}
                    {dateFormat.format(new Date(season.endsOn))}
                  </p>
                )}
                {rule.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}

const guidelines = [
  [
    'Progrés zero',
    'Tothom comença en igualtat de condicions, sense recursos, avantatges ni opcions desbloquejades prèviament.',
  ],
  [
    'Accessibilitat',
    'Cal poder practicar a casa sense grans despeses ni desplaçaments llargs, amb els recursos bàsics acordats pel grup.',
  ],
  [
    'Resultat objectiu',
    'Les normes han de determinar un únic guanyador. Cal preveure com es resoldrà un empat.',
  ],
  ['Dificultat assolible', 'La prova s’ha de poder dominar en dos mesos.'],
  ['Un contra un', 'Només es permet l’ajuda externa indicada a les normes de l’activitat.'],
]

function Section({ icon: Icon, title, children }) {
  return (
    <li className="game-panel leading-relaxed">
      <h2 className="flex items-center gap-3">
        <span className="icon-tile size-9">
          <Icon size={18} aria-hidden="true" />
        </span>
        {title}
      </h2>
      {children}
    </li>
  )
}

export default function RulesPage() {
  const { season, league } = useCompetition()
  return (
    <>
      <PageHeading
        icon={BookOpen}
        title="Reglament"
        description="Communist Medal League · Embrace the Communism"
      />
      <ol className="grid gap-4">
        <Section icon={CalendarDays} title="La lliga anual">
          <p>
            La lliga comença l’1 de gener a les 00.00 i s’acaba el 31 de desembre a les 23.59, hora
            peninsular. L’objectiu és conèixer millor els companys i competir en les activitats que dominen.
            Guanya qui acaba l’any amb més punts.
          </p>
          <p>
            Cada participant és líder i jutge de tres activitats. Per aconseguir una medalla, has de vèncer el
            líder en la seva prova. Diverses persones poden guanyar la mateixa medalla, cadascuna una sola
            vegada. Un cop obtinguda, la conserves fins al final.
          </p>
        </Section>
        <Section icon={Trophy} title="Punts i desempat">
          <div className="grid gap-3 sm:grid-cols-3">
            {tierValues.map((value) => (
              <div key={value} className={'rounded-xl border-t-4 p-4 ' + tierColors[value]}>
                <h3 className="flex items-center gap-2 font-bold">
                  <Medal size={18} aria-hidden="true" />
                  {tierLabels[value]}
                </h3>
                <p className="mt-2 text-xl font-bold">{value} punts</p>
                <p>Amb KING · {value * 2} punts</p>
              </div>
            ))}
          </div>
          <p>
            <strong>FIRST · +1 punt.</strong> El primer rival que guanya cada medalla obté un punt addicional.
            El conserva encara que després perdi la corona.
          </p>
          <p>
            <strong>KING · doble valor base.</strong> Quan es tanca la lliga, qui té la corona cobra el doble
            del valor de la medalla. Si el líder conserva o recupera la seva corona i acaba amb ella, rep 4, 6
            o 8 punts. Si acaba sense la corona, rep 0 punts per la seva activitat. Defensar-la no li dona cap
            medalla ni FIRST.
          </p>
          <p>
            Per exemple, si ets la primera persona a guanyar una medalla d’or i acabes amb la corona, sumes 9
            punts. Si perds la corona, conserves els 4 punts de l’or i el punt de FIRST.
          </p>
          <p>
            <strong>Desempat.</strong> A igualtat de punts, guanya qui té més medalles, independentment del
            metall. Si l’empat continua, guanya qui va aconseguir abans la seva última medalla.
          </p>
        </Section>
        <Section icon={Medal} title="Com triem els reptes">
          <p>
            Abans de començar la lliga, el grup acorda les tres activitats de cada líder. El bronze és la més
            fàcil per al desafiador, la plata és la intermèdia i l’or és la més difícil. Tothom ha d’aprovar
            les activitats i les normes escrites. Les normes només es canvien excepcionalment.
          </p>
          <ul className="grid gap-2">
            {guidelines.map(([name, text]) => (
              <li key={name}>
                <strong>{name}.</strong> {text}
              </li>
            ))}
          </ul>
          <p>El grup pot acordar excepcions a aquestes pautes si milloren l’activitat.</p>
          <Link className="text-link" to="/reptes">
            Consulta els reptes per participant i medalla →
          </Link>
        </Section>
        <Section icon={Swords} title="Duels i immunitat">
          <p>
            Comunica al defensor que el vols desafiar. Ha d’acceptar el repte i pactar amb tu el dia, l’hora i
            el lloc tan aviat com sigui possible. Si es retarda un duel intencionadament per obtenir avantatge
            o perjudicar el rival, el grup en decidirà les conseqüències.
          </p>
          <p>
            Quan acaba el duel, el defensor té <strong>48 hores d’immunitat en aquella activitat</strong>,
            tant si guanya com si perd. Pot acceptar o rebutjar nous desafiaments de la mateixa prova. La
            immunitat no afecta les altres activitats. Això s’aplica tant als duels de medalla com als de
            corona.
          </p>
        </Section>
        <Section icon={Crown} title="Una corona per activitat">
          <p>
            El líder comença amb la corona. Si el vences mentre és campió, guanyes la medalla i la corona
            alhora. Si la corona ja és d’una altra persona, només guanyes la medalla.
          </p>
          <p>
            Per prendre la corona, cal tenir la medalla i vèncer el campió actual. El líder pot desafiar el
            campió per recuperar-la sense tenir la medalla. Quan el campió perd, la corona canvia de mans i
            conserva la medalla si ja la tenia. Les corones anteriors no donen punts.
          </p>
          <p>
            El líder fa de jutge quan no participa en el duel. Els reptes de corona tenen les mateixes
            obligacions i els mateixos terminis que els de medalla.
          </p>
        </Section>
        <Section icon={ShieldCheck} title="Com es registra a la web">
          <p>
            Des de <strong>Reptes</strong>, tria l’activitat i proposa la cita. A <strong>Duels</strong>,
            l’altra persona pot acceptar-la o proposar un canvi. En acabar, el líder registra el guanyador de
            seguida amb una prova o un testimoni neutral. L’hora del registre determina la immunitat, FIRST i
            el desempat.
          </p>
          <p>
            A <strong>Validacions</strong>, un tercer participant revisa la prova o confirma el resultat com a
            testimoni. Cap rival pot validar el seu propi duel. Si es rebutja, cal indicar el motiu. El líder
            pot corregir el resultat o un administrador neutral pot resoldre el desacord. Només compten els
            resultats validats abans del tancament.
          </p>
          <p>
            A <strong>Rivalitats</strong>, el mapa de conquestes compta cada victòria una sola vegada contra
            el rival real, també si el defensor guanya o si s’obtenen medalla i corona alhora. Les victòries
            del mapa, els premis i els trofeus no donen punts addicionals.
          </p>
          <Link className="text-link" to="/rivalitats">
            Obre el mapa de conquestes →
          </Link>
        </Section>
      </ol>
      {!league && (
        <details className="panel mt-5 p-5">
          <summary className="cursor-pointer font-bold">Reglament històric · {season.year}</summary>
          <p className="my-4 text-sm text-muted">
            Els resultats d’aquesta edició segueixen les regles anteriors.
          </p>
          <ArchiveRules />
        </details>
      )}
    </>
  )
}
