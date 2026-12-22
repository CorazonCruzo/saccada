import '@fontsource-variable/cormorant-garamond'
import '@fontsource/rajdhani/latin-500.css'
import '@fontsource/rajdhani/latin-600.css'
import '@fontsource/rajdhani/latin-700.css'
import '@fontsource-variable/jura'
import '@fontsource-variable/manrope'
import '@fontsource-variable/noto-sans-devanagari'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/styles/globals.css'
import './app/styles/library.css'
import './app/styles/instrument.css'
import './app/styles/session.css'
import './app/styles/gaze.css'
import { isAtlantis } from './shared/config/edition'
import { App } from './app/App.tsx'

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

if (isAtlantis) void import('./app/styles/atlantis.css').then(render)
else render()
