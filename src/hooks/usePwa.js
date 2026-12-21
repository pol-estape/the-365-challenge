import { useCallback, useEffect, useState } from 'react'

const INSTALL_DISMISSED_KEY = 'pwa-install-dismissed'
const UPDATE_INTERVAL_MS = 60 * 60 * 1000

export function detectInstallDevice(nav = typeof navigator !== 'undefined' ? navigator : null, win = typeof window !== 'undefined' ? window : null) {
  if (!nav || !win) return { platform: 'other', isIosSafari: false, isStandalone: false }
  const ua = nav.userAgent || ''
  const isStandalone = Boolean(
    win.matchMedia?.('(display-mode: standalone)').matches
    || win.matchMedia?.('(display-mode: minimal-ui)').matches
    || nav.standalone === true,
  )
  const isIpadDesktop = nav.platform === 'MacIntel' && (nav.maxTouchPoints || 0) > 1
  const isIos = /iphone|ipad|ipod/i.test(ua) || isIpadDesktop
  const isIosOtherBrowser = isIos && /crios|fxios|edgios|opios/i.test(ua)
  const isIosSafari = isIos && /safari/i.test(ua) && !isIosOtherBrowser
  const isAndroid = /android/i.test(ua)
  const isDesktopSafari = !isIos && !isAndroid && /safari/i.test(ua) && !/chrome|chromium|edg/i.test(ua)
  return {
    platform: isIos ? 'ios' : isAndroid ? 'android' : isDesktopSafari ? 'desktop-safari' : 'other',
    isIosSafari,
    isStandalone,
  }
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return online
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [device, setDevice] = useState(() => detectInstallDevice())
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(INSTALL_DISMISSED_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)')
    const syncDevice = () => setDevice(detectInstallDevice())
    const handleBeforeInstall = (event) => {
      event.preventDefault()
      setDeferredPrompt(event)
    }
    const handleInstalled = () => {
      setDeferredPrompt(null)
      syncDevice()
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    media?.addEventListener?.('change', syncDevice)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
      media?.removeEventListener?.('change', syncDevice)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return 'unavailable'
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    return outcome
  }, [deferredPrompt])

  const dismiss = useCallback(() => {
    setDismissed(true)
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, '1')
    } catch {
      // Si l’emmagatzematge està bloquejat, només ho recordem en aquesta pestanya.
    }
  }, [])

  return {
    ...device,
    canPrompt: Boolean(deferredPrompt),
    dismissed,
    promptInstall,
    dismiss,
  }
}

export function useServiceWorkerUpdate() {
  const [waitingWorker, setWaitingWorker] = useState(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let active = true
    let registration
    let refreshing = false
    const hadController = Boolean(navigator.serviceWorker.controller)

    const onWaiting = (worker) => {
      if (active && worker) {
        setWaitingWorker(worker)
        setDismissed(false)
      }
    }

    const onControllerChange = () => {
      if (!hadController || refreshing) return
      refreshing = true
      window.location.reload()
    }

    const checkUpdate = () => {
      if (navigator.onLine) registration?.update().catch(() => {})
    }

    const onVisibility = () => {
      if (!document.hidden) checkUpdate()
    }

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    window.addEventListener('online', checkUpdate)
    document.addEventListener('visibilitychange', onVisibility)

    const interval = setInterval(checkUpdate, UPDATE_INTERVAL_MS)

    const onUpdateFound = () => {
      const installing = registration?.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          onWaiting(installing)
        }
      })
    }

    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then((reg) => {
      if (!active) return
      registration = reg
      if (reg.waiting) onWaiting(reg.waiting)
      reg.addEventListener('updatefound', onUpdateFound)
    }).catch(() => {
      // L’aplicació continua funcionant amb normalitat sense service worker.
    })

    return () => {
      active = false
      clearInterval(interval)
      registration?.removeEventListener('updatefound', onUpdateFound)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      window.removeEventListener('online', checkUpdate)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return
    waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  }, [waitingWorker])

  return {
    updateAvailable: Boolean(waitingWorker) && !dismissed,
    applyUpdate,
    dismissUpdate: () => setDismissed(true),
  }
}
