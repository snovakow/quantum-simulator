import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Tuning } from './Tuning.tsx'

// The leva panel renders outside StrictMode, whose second run of a folder's effects pins the folder at its first
// height. It comes first, so that it's in place before the sliders look for a panel and would otherwise mount one of
// their own
createRoot(document.getElementById('root')!).render(
  <>
    <Tuning />
    <StrictMode>
      <App />
    </StrictMode>
  </>,
)
