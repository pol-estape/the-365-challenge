export default function PageHeading({ icon: Icon, title, description, children, compact = false }) {
  return (
    <header
      className={
        'page-heading rounded-2xl border border-line ' + (compact ? 'mb-4 p-4 sm:p-5' : 'mb-6 p-5 sm:p-8')
      }
    >
      {children}
      <div className={compact ? 'flex items-center gap-3' : ''}>
        <span className={'icon-tile tone-blue ' + (compact ? 'size-9' : 'mb-4 size-11')}>
          <Icon size={22} aria-hidden="true" />
        </span>
        <h1
          className={
            'font-display font-extrabold tracking-tight text-balance ' +
            (compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-5xl')
          }
        >
          {title}
        </h1>
      </div>
      {description && (
        <p className={'mt-3 max-w-2xl leading-relaxed text-muted ' + (compact ? 'text-sm' : '')}>
          {description}
        </p>
      )}
    </header>
  )
}
