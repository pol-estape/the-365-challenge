import { Link } from 'react-router'

export function Avatar({ person, className = '' }) {
  return <span aria-hidden="true" className={`avatar tone-${person.color} ${className}`}>{person.initials}</span>
}

export function ParticipantLink({ person, showUsername = false, size = 'size-9' }) {
  return (
    <Link to={`/participants/${person.id}`} className="group inline-flex min-w-0 items-center gap-2.5 rounded-lg">
      <Avatar person={person} className={size} />
      <span className="min-w-0">
        <span className="block text-sm leading-tight font-bold group-hover:text-accent">{person.name}</span>
        {showUsername && <span className="mt-1 block text-xs leading-tight text-muted">@{person.username}</span>}
      </span>
    </Link>
  )
}
