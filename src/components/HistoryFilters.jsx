import { useCompetition } from '../hooks/useCompetition.js'

const months = [
  'Gener',
  'Febrer',
  'Març',
  'Abril',
  'Maig',
  'Juny',
  'Juliol',
  'Agost',
  'Setembre',
  'Octubre',
  'Novembre',
  'Desembre',
]

export function ParticipantFilter({ value, onChange }) {
  const { participants } = useCompetition()
  return (
    <label>
      Participant
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Tots els participants</option>
        {participants.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function HistoryFilters({ filters, onChange, count }) {
  const { participant = '', type = '', month = '' } = filters
  return (
    <div className="mb-4">
      <div className="game-form sm:grid-cols-3">
        <ParticipantFilter
          value={participant}
          onChange={(participant) => onChange({ ...filters, participant })}
        />
        <label>
          Activitat
          <select value={type} onChange={(e) => onChange({ ...filters, type: e.target.value })}>
            <option value="">Tota l’activitat</option>
            <option value="medal">Aconseguiments de medalla</option>
            <option value="crown">Aconseguiments de corona</option>
          </select>
        </label>
        <label>
          Mes
          <select value={month} onChange={(e) => onChange({ ...filters, month: e.target.value })}>
            <option value="">Tots els mesos</option>
            {months.map((label, index) => (
              <option key={label} value={String(index + 1).padStart(2, '0')}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-sm text-muted">
        <p role="status">{count === 1 ? '1 esdeveniment' : count + ' esdeveniments'}</p>
        {(participant || type || month) && (
          <button type="button" className="text-link" onClick={() => onChange({})}>
            Neteja els filtres
          </button>
        )}
      </div>
    </div>
  )
}
