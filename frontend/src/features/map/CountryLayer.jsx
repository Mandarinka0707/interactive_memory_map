import React, { useEffect, useState } from 'react'
import { DomEvent } from 'leaflet'
import { TileLayer, useMap } from 'react-leaflet'

function MapCredits({ fallback }) {
  const [state, setState] = useState('intro')
  const panel = React.useRef(null)
  useEffect(() => {
    DomEvent.disableClickPropagation(panel.current)
    DomEvent.disableScrollPropagation(panel.current)
    const timer = setTimeout(() => setState((s) => (s === 'intro' ? 'closed' : s)), 5500)
    return () => clearTimeout(timer)
  }, [])
  const open = state !== 'closed'
  return (
    <div ref={panel} className="mapCredits">
      {open && (
        <div onFocus={() => setState('open')} onMouseEnter={() => setState('open')}>
          {!fallback && (
            <>
              ©{' '}
              <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
                OpenMapTiles
              </a>{' '}
              ·{' '}
            </>
          )}
          Данные ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>
        </div>
      )}
      <button
        type="button"
        aria-label="Источники карты"
        title="Источники карты"
        aria-expanded={open}
        onClick={() => setState(open ? 'closed' : 'open')}
      >
        {open ? '×' : 'ⓘ'}
      </button>
    </div>
  )
}

export default function CountryLayer() {
  const map = useMap()
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    let cancelled = false
    let layer
    async function load() {
      const { maplibreGL } = await import('@maplibre/maplibre-gl-leaflet')
      const response = await fetch('https://tiles.openfreemap.org/styles/liberty')
      const style = await response.json()
      if (cancelled) return
      const regions = new Intl.DisplayNames(['ru'], { type: 'region', fallback: 'none' })
      const byCode = ['match', ['get', 'iso_a2']]
      for (const first of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
        for (const second of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
          const code = first + second
          const name = regions.of(code)
          if (name) byCode.push(code, name)
        }
      }
      byCode.push(['get', 'name'])
      for (const item of style.layers) {
        if (item.id.startsWith('label_country')) {
          item.layout['text-field'] = ['coalesce', ['get', 'name:ru'], byCode]
        }
      }
      layer = maplibreGL({ style, attributionControl: false })
      layer.addTo(map)
    }
    load().catch(() => {
      if (!cancelled) setFallback(true)
    })
    return () => {
      cancelled = true
      if (layer && map.hasLayer(layer)) map.removeLayer(layer)
    }
  }, [map])
  return (
    <>
      {fallback && <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />}
      <MapCredits fallback={fallback} />
    </>
  )
}
