import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './index.css'

window.addEventListener('vite:preloadError', (event) => {
  try {
    const key = 'preload-reloaded'
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    // Si sessionStorage està bloquejat, evitem recàrregues en bucle.
    return
  }
  event.preventDefault()
  window.location.reload()
})

try {
  sessionStorage.removeItem('preload-reloaded')
} catch {
  // Sense accés a sessionStorage.
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
