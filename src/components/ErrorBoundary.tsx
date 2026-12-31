import { Component, type ReactNode } from 'react'
import { Notice } from './VideoCard'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <Notice title="Nacre a rencontré un problème" art="blob">
        <p>Tes données sont toujours sur cet appareil.</p>
        <button type="button" className="chrome strong" onClick={() => location.reload()}>
          Recharger
        </button>
      </Notice>
    )
  }
}
