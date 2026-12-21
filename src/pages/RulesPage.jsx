import { BookOpen, CalendarDays, Crown, Flag, ShieldCheck, Swords, Trophy } from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import { competitionRules } from '../data/competition.js'
import { useCompetition } from '../hooks/useCompetition.js'

const ruleIcons = { season: CalendarDays, attempts: ShieldCheck, duels: Swords, crowns: Crown, scoring: Trophy, finish: Flag }

export default function RulesPage() {
  const { season } = useCompetition()
  const rules = competitionRules(season)
  const dateFormat = new Intl.DateTimeFormat('ca', { dateStyle: 'long', timeZone: 'UTC' })

  return (
    <>
      <PageHeading icon={BookOpen} title="Reglament" description="Com es validen els rècords, què val una corona i com es decideix la classificació." />
      <ol className="grid max-w-4xl gap-4">
        {rules.map((rule) => {
          const Icon = ruleIcons[rule.id]
          return (
            <li key={rule.id} className="panel p-5 sm:p-6">
              <h2 className="flex items-center gap-3 font-display text-xl font-bold">
                <span className="icon-tile size-9"><Icon size={18} aria-hidden="true" /></span>
                {rule.title}
              </h2>
              <div className="mt-3 space-y-3 leading-relaxed text-muted">
                {rule.id === 'season' && (
                  <p className="font-semibold text-gold">
                    Del {dateFormat.format(new Date(season.startsOn))} al {dateFormat.format(new Date(season.endsOn))}
                  </p>
                )}
                {rule.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
