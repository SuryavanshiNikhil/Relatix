import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/components.css'
import './styles/sections.css'
import './styles/animations.css'

const container = document.getElementById('app')

if (!container) {
  throw new Error('Landing page root element #app was not found.')
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
