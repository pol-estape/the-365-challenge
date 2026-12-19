export default function StatCard({ icon: Icon, tone = 'gold', label, value }) {
  return (
    <div className="panel flex min-w-0 items-center gap-2.5 p-3 sm:gap-3.5 sm:p-4 xl:p-5">
      <span className={`icon-tile tone-${tone} size-9 sm:size-11`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs leading-tight text-muted sm:text-sm">{label}</dt>
        <dd className="mt-1 font-display text-2xl leading-tight font-extrabold tabular-nums sm:text-[27px]">{value}</dd>
      </div>
    </div>
  )
}
