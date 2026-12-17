import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Logo } from './Logo'

interface State {
  error: Error | null
}

/** Last line of defence: a friendly page with a way out instead of a blank screen */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Rock Hound crashed:', error, info.componentStack)
  }

  private reset = () => {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('rock-hound') || key.startsWith('rock-hounding')) localStorage.removeItem(key)
      }
    } catch {
      // Storage unavailable: a plain reload is all we can do
    }
    window.location.replace(window.location.pathname)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="crash">
        <Logo size={96} />
        <h1>The hound tripped over a rock.</h1>
        <p>Something went wrong while showing the map. Reloading usually fixes it.</p>
        <div className="crash-actions">
          <button type="button" className="action-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
          <button type="button" className="action" onClick={this.reset}>
            Reset saved trip &amp; settings
          </button>
        </div>
      </div>
    )
  }
}
