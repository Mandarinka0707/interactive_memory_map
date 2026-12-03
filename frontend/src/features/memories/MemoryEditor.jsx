import React, { useEffect, useState, useRef } from 'react'
import { MapContainer, CircleMarker } from 'react-leaflet'
import { MapPin } from 'lucide-react'
import { photo, request } from '../../api/memories'
import CountryLayer from '../map/CountryLayer'
import { Frame, position } from '../map/viewport'
import PlaceSearch from '../map/PlaceSearch'

export default function MemoryEditor({ trip, m, save, busy }) {
  const [point, setPoint] = useState(m ? position(m) : null)
  const [taken, setTaken] = useState(m?.taken.slice(0, 10) || '')
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const geo = useRef(0)
  const [focus, setFocus] = useState(null)
  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  async function inspect(event) {
    const input = event.target
    const chosen = input.files[0]
    if (!chosen) return
    geo.current++
    setReading(true)
    setStatus('Читаем данные снимка…')
    try {
      if (chosen.size > 10485760) throw Error('Максимальный размер фото — 10 МБ.')
      const form = new FormData()
      form.set('photo', chosen)
      const info = await request('inspect', 'POST', form)
      setFile(chosen)
      if (info.taken) setTaken(info.taken)
      if (info.latitude != null) {
        setFocus(info)
        setPoint(position(info))
      }
      setStatus(
        (info.taken ? 'Дата взята из фото. ' : 'В фото нет даты. ') +
          (info.latitude != null
            ? 'Точка взята из фото.'
            : 'В фото нет GPS. Проверьте место на карте.'),
      )
    } catch (err) {
      input.value = ''
      setFile(null)
      setStatus(err.message)
    } finally {
      setReading(false)
    }
  }
  function locate() {
    const ticket = ++geo.current
    const failed = () => {
      if (ticket === geo.current) setStatus('Геолокация недоступна. Нажмите на карту.')
    }
    if (!navigator.geolocation) return failed()
    setStatus('Ожидаем разрешение браузера…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (ticket !== geo.current) return
        setFocus(coords)
        setPoint(position(coords))
        setStatus('Выбрано текущее местоположение.')
      },
      failed,
      { timeout: 12000 },
    )
  }
  function submit(event) {
    event.preventDefault()
    if (!point) {
      setStatus('Выберите место на карте.')
      return
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const body = new FormData()
    body.set(
      'payload',
      JSON.stringify({
        ...fields,
        taken,
        latitude: point[0],
        longitude: point[1],
        tags: fields.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        version: m?.version || 0,
      }),
    )
    if (file) body.set('photo', file)
    save(body)
  }
  return (
    <form onSubmit={submit}>
      <label>
        {m ? 'Заменить фото' : 'Фотография'} · JPEG или PNG до 10 МБ
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={reading || busy}
          required={!m}
          onChange={inspect}
        />
      </label>
      {(preview || m) && (
        <img className="preview" src={preview || photo(m, true)} alt="Выбранное фото" />
      )}
      <label>
        Название
        <input name="title" required maxLength={100} defaultValue={m?.title} />
      </label>
      <label>
        Дата съёмки
        <input
          type="date"
          required
          disabled={reading}
          value={taken}
          onChange={(e) => setTaken(e.target.value)}
        />
      </label>
      <PlaceSearch
        disabled={reading || busy}
        pick={(p) => {
          geo.current++
          setFocus(p)
          setPoint(position(p))
          setStatus(p.label)
        }}
      />
      <div>
        Нажмите на карту, чтобы выбрать или уточнить место.
        <button type="button" disabled={reading} onClick={locate}>
          <MapPin /> Моё местоположение
        </button>
        <div role="status">{status}</div>
        {point && <small>{point.map((n) => n.toFixed(5)).join(', ')}</small>}
      </div>
      <MapContainer
        attributionControl={false}
        center={trip.moments.length ? position(trip.moments.at(-1)) : [50, 32]}
        zoom={trip.moments.length ? 11 : 3}
        minZoom={2}
        maxZoom={19}
      >
        <CountryLayer />
        <Frame
          focus={focus}
          points={point ? [point] : []}
          choose={(p) => {
            if (!reading) {
              geo.current++
              setFocus(null)
              setPoint(p)
              setStatus('Точка выбрана вручную.')
            }
          }}
        />
        {point && (
          <CircleMarker
            center={point}
            radius={9}
            pathOptions={{ color: 'white', fillColor: '#af492d', fillOpacity: 1 }}
          />
        )}
      </MapContainer>
      <label>
        Заметка
        <textarea name="note" maxLength={5000} defaultValue={m?.note} />
      </label>
      <label>
        Теги через запятую
        <input name="tags" defaultValue={m?.tags.join(', ')} />
      </label>
      <button className="primary" disabled={busy || reading}>
        Сохранить воспоминание
      </button>
    </form>
  )
}
