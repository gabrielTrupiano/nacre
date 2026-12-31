import '@fontsource-variable/figtree'
import '@fontsource/michroma'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'

const root = document.getElementById('root')
if (!root) throw new Error('Élément #root introuvable')
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
