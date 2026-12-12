import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/styles/tokens.css'
import './app/styles/globals.css'
import './app/styles/components.css'

const root = document.getElementById('root')
if (!root) {
  throw new Error('Relatix renderer root element is missing.')
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
