import React, { useState } from 'react'
import { Search } from 'lucide-react'
import { request } from '../../api/memories'

export default function PlaceSearch({ pick, disabled = false }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  async function find() {
    if (loading || disabled) return
    setResults([])
    if (query.trim().length < 2) {
      setMessage('Введите хотя бы два символа.')
      return
    }
    setLoading(true)
    setMessage('Ищем место…')
    try {
      const places = await request('places?q=' + encodeURIComponent(query.trim()))
      setResults(places)
      setMessage(
        places.length
          ? 'Выберите место из списка.'
          : 'Место не найдено. Попробуйте добавить город.',
      )
    } catch (err) {
      setMessage(err.message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="places">
      <div className="placeInput">
        <input
          type="search"
          aria-label="Поиск места"
          placeholder="Парк, город или адрес"
          maxLength={180}
          value={query}
          disabled={loading || disabled}
          onChange={(e) => {
            setQuery(e.target.value)
            setResults([])
            setMessage('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              find()
            }
          }}
        />
        <button type="button" disabled={loading || disabled} onClick={find}>
          <Search size={17} />
          Найти
        </button>
      </div>
      <small>
        Поиск через Nominatim · ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
      </small>
      <div role="status">{message}</div>
      <div className="placeList">
        {results.map((p, i) => (
          <button
            type="button"
            key={i}
            disabled={disabled}
            onClick={() => {
              pick(p)
              setResults([])
              setMessage('')
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}
