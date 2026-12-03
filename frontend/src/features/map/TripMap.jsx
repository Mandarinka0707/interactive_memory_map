import React from 'react'
import { MapContainer, Marker, Polyline, ZoomControl } from 'react-leaflet'
import { divIcon } from 'leaflet'
import { photo } from '../../api/memories'
import CountryLayer from './CountryLayer'
import { Frame, PhotoScale, position } from './viewport'

export default function TripMap({ visible, found, reasons, onOpen }) {
  const points = visible.map(position)
  return (
    <MapContainer
      attributionControl={false}
      zoomControl={false}
      center={[50, 32]}
      zoom={4}
      minZoom={2}
      maxZoom={19}
    >
      <ZoomControl position="topright" zoomInTitle="Приблизить" zoomOutTitle="Отдалить" />
      <CountryLayer />
      <PhotoScale />
      <Frame points={points} focus={found} />
      {points.length > 1 && (
        <Polyline
          positions={points}
          pathOptions={{ color: '#aa462d', dashArray: '8 7', weight: 4 }}
        />
      )}
      {visible.map((m) => (
        <Marker
          key={m.id}
          riseOnHover
          riseOffset={2000}
          zIndexOffset={found?.id === m.id ? 1000 : 0}
          title={m.title}
          position={position(m)}
          eventHandlers={{ click: () => onOpen(m) }}
          icon={divIcon({
            className:
              'snapshot' +
              (reasons[m.id] ? ' featured' : '') +
              (found?.id === m.id ? ' focused' : ''),
            html: '<img alt="" src="' + photo(m, true) + '">',
            iconSize: null,
          })}
        />
      ))}
    </MapContainer>
  )
}
