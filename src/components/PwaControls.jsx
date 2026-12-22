import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react'
import { useState } from 'react'
import { usePwaInstall, useServiceWorkerUpdate } from '../hooks/usePwa.js'

export function OfflineNotice({ message }) {
  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
      <WifiOff size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <p>{message}</p>
    </div>
  )
}

export function UpdateBanner() {
  const { updateAvailable, applyUpdate, dismissUpdate } = useServiceWorkerUpdate()
  if (!updateAvailable) return null

  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-ink">
      <p className="flex items-center gap-2 font-semibold">
        <RefreshCw size={17} aria-hidden="true" className="shrink-0 text-accent" />
        Hi ha una nova versió disponible de Communist Medal League.
      </p>
      <div className="flex items-center gap-3">
        <button type="button" className="primary-button min-h-9 px-3.5 py-1.5 text-xs" onClick={applyUpdate}>
          Actualitza ara
        </button>
        <button type="button" className="text-link text-xs" onClick={dismissUpdate}>
          Més tard
        </button>
      </div>
    </div>
  )
}

function InstallInstructions({ platform, isIosSafari }) {
  if (platform === 'ios') {
    return (
      <p className="text-xs leading-relaxed text-muted">
        {isIosSafari ? (
          <>Toca <Share size={13} aria-hidden="true" className="inline align-text-bottom text-accent" /> <strong>Compartir</strong> a Safari i després selecciona <strong>«Afegeix a la pantalla d’inici»</strong>.</>
        ) : (
          <>Obre aquesta web a <strong>Safari</strong>, toca <strong>Compartir</strong> i selecciona <strong>«Afegeix a la pantalla d’inici»</strong>.</>
        )}
      </p>
    )
  }
  if (platform === 'android') {
    return (
      <p className="text-xs leading-relaxed text-muted">
        Obre el menú del navegador (<strong>⋮</strong>) i selecciona <strong>«Instal·la l’aplicació»</strong> o <strong>«Afegeix a la pantalla d’inici»</strong>.
      </p>
    )
  }
  if (platform === 'desktop-safari') {
    return (
      <p className="text-xs leading-relaxed text-muted">
        A Safari, obre <strong>Arxiu → Afegeix al Dock</strong> per instal·lar l’aplicació.
      </p>
    )
  }
  return (
    <p className="text-xs leading-relaxed text-muted">
      Pots instal·lar l’aplicació des del menú del navegador (icona d’instal·lació a la barra d’adreces o <strong>«Afegeix a la pantalla d’inici»</strong>).
    </p>
  )
}

export function InstallPrompt({ compact = false }) {
  const { platform, isIosSafari, isStandalone, canPrompt, dismissed, promptInstall, dismiss } = usePwaInstall()
  const [showHelp, setShowHelp] = useState(false)

  if (isStandalone) return null

  const mobile = platform === 'ios' || platform === 'android'

  if (compact) {
    return (
      <div className="grid gap-2">
        <button
          type="button"
          className="nav-desktop w-full justify-start border-line bg-field text-ink"
          onClick={() => (canPrompt ? promptInstall() : setShowHelp((prev) => !prev))}
        >
          <Download size={18} aria-hidden="true" className="text-accent" />
          Instal·la l’app
        </button>
        {showHelp && !canPrompt && (
          <div className="rounded-xl border border-line bg-panel p-3">
            <InstallInstructions platform={platform} isIosSafari={isIosSafari} />
          </div>
        )}
      </div>
    )
  }

  if (dismissed || (!canPrompt && !mobile)) return null

  return (
    <section aria-label="Instal·lació de l’aplicació" className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3 text-sm">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex items-center gap-2 font-bold">
          <Download size={16} aria-hidden="true" className="shrink-0 text-accent" />
          Instal·la Communist Medal League
        </p>
        {canPrompt ? (
          <p className="text-xs text-muted">Afegeix l’aplicació a la pantalla d’inici per obrir-la a pantalla completa.</p>
        ) : (
          <InstallInstructions platform={platform} isIosSafari={isIosSafari} />
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {canPrompt && (
          <button type="button" className="primary-button min-h-9 px-3.5 py-1.5 text-xs" onClick={promptInstall}>
            Instal·la
          </button>
        )}
        <button type="button" className="arrow-link" onClick={dismiss} aria-label="Amaga l’avís d’instal·lació">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
