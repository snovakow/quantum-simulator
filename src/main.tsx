import { Leva } from 'leva'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// The leva panel renders outside StrictMode, whose second run of a folder's effects pins the folder at its first
// height. It comes first, so that it's in place before the sliders look for a panel and would otherwise mount one of
// their own. In a portrait window, a phone held upright above all, it starts closed to its title bar, since open it
// would cover the top of the bench; that is worked out once, as the page loads, and a window turned later keeps it.
// Its sliders are a little narrower than leva's own, which leaves their labels room enough to be read whole
createRoot(document.getElementById('root')!).render(
  <>
    <Leva collapsed={matchMedia('(orientation: portrait)').matches} theme={{ sizes: { controlWidth: '140px' } }} />
    <StrictMode>
      <App />
    </StrictMode>
  </>,
)
