import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // No exposem detalls interns ni dades privades a la interfície.
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="mx-auto max-w-md px-4 py-12">
          <section className="panel grid gap-4 p-6" role="alert">
            <h1 className="font-display text-xl font-bold">No s’ha pogut mostrar aquesta pantalla</h1>
            <p className="text-sm text-muted">
              Pot ser que s’hagi publicat una versió nova o que hi hagi un problema de connexió. Recarrega la pàgina per continuar.
            </p>
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              Recarrega la pàgina
            </button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}
