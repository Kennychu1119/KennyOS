import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AudioProvider } from './audio/AudioProvider'
import App from './App.tsx'
import { LocaleProvider } from './locale/LocaleProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider><AudioProvider><App /></AudioProvider></LocaleProvider>
  </StrictMode>,
)
