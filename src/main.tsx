import '@fontsource-variable/figtree'
import '@fontsource/michroma'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { enableOffline } from './lib/offline'
import './style.css'

const root = document.getElementById('root')
if (!root) throw new Error('Élément #root introuvable')
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

if (import.meta.env.PROD) {
  enableOffline().catch((error: unknown) => console.warn('Mode hors ligne indisponible', error))
}
