import { Crown } from 'lucide-react'

export default function HomePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-stone-100 px-5 py-12 text-stone-950 sm:px-8">
      <section className="w-full max-w-3xl rounded-[2rem] border border-stone-200 bg-stone-50 px-5 py-14 text-center shadow-sm sm:px-10 sm:py-20">
        <div className="mx-auto mb-7 grid size-14 place-items-center rounded-2xl bg-amber-100 text-amber-900">
          <Crown aria-hidden="true" className="size-7" />
        </div>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-6xl lg:text-7xl">
          The 365 Challenge
        </h1>
        <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-stone-700 sm:text-lg">
          Proposa tres reptes en què destaquis i, durant un any, intenta superar
          els teus amics en els seus reptes per conquerir les seves corones.
        </p>
      </section>
    </main>
  )
}
