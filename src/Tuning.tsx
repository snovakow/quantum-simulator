import { Leva } from 'leva'
import { useEffect, useState } from 'react'

// The windows the leva panel is folded to its title bar in: a portrait window, a phone held upright above all, where
// open it would cover the top of the bench and the view switch under it, and a window as short as a phone on its side,
// where it would cover most of the room beside the diagram
const foldedWindows = '(orientation: portrait), (max-height: 500px)'
// Its sliders a little narrower than leva's own, which leaves their labels room enough to be read whole
const panelTheme = { sizes: { controlWidth: '140px' } }

// The leva panel, folded in those windows and open in others. It is folded or opened again whenever the window turns
// into one or out of one, as the stylesheet and the camera follow it; a fold or an opening by hand holds until then
export function Tuning() {
  const [collapsed, setCollapsed] = useState(() => matchMedia(foldedWindows).matches)

  // Follows the window as it turns
  useEffect(() => {
    const windows = matchMedia(foldedWindows)
    const follow = (event: MediaQueryListEvent) => setCollapsed(event.matches)
    windows.addEventListener('change', follow)
    return () => windows.removeEventListener('change', follow)
  }, [])

  return <Leva collapsed={{ collapsed, onChange: setCollapsed }} theme={panelTheme} />
}
