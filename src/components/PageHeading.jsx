export default function PageHeading({ icon: Icon, title, description, children }) {
  return (
    <header className="page-heading mb-6 rounded-2xl border border-line p-5 sm:p-8">
      {children}
      <span className="icon-tile tone-blue mb-4 size-11"><Icon size={22} aria-hidden="true" /></span>
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">{title}</h1>
      {description && <p className="mt-3 max-w-2xl leading-relaxed text-muted">{description}</p>}
    </header>
  )
}
