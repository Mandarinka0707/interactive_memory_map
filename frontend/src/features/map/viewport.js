import React, { useEffect } from 'react'
import { useMapEvents } from 'react-leaflet'

export const position = (m) => [m.latitude, m.longitude]

export function PhotoScale() {
  const map = useMapEvents({ zoomend: update })
  function update() {
    // Grow slowly across regions, then faster at street level.
    const zoom = map.getZoom()
    const width = 72 + 2 * Math.max(0, zoom - 5) + 10 * Math.max(0, zoom - 13)
    map.getPane('markerPane').style.setProperty('--photo-width', width + 'px')
  }
  React.useLayoutEffect(update, [map])
  return null
}

export function Frame({ points, choose, focus }) {
  const map = useMapEvents({
    click: (event) => {
      const p = event.latlng.wrap()
      choose?.([p.lat, p.lng])
    },
  })
  const bounds = JSON.stringify(points)
  useEffect(() => {
    map.invalidateSize()
    const targets = focus ? [position(focus)] : points
    if (!targets.length) return
    map.fitBounds(targets, {
      paddingTopLeft: choose ? [55, 55] : [76, 72],
      paddingBottomRight: choose ? [55, 55] : [85, 150],
      maxZoom: focus ? 16 : choose ? Math.max(map.getZoom(), 13) : 15,
    })
  }, [map, bounds, focus])
  return null
}
