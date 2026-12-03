import React, { useEffect, useState, useRef } from 'react'
import {
  Plus,
  Trash2,
  MapPin,
  X,
  Images,
  Search,
  Map as MapIcon,
  Star,
  SlidersHorizontal,
  BookOpen,
  ChevronLeft,
} from 'lucide-react'

import { path, photo, request } from '../../api/memories'
import TripMap from '../map/TripMap'
import { position } from '../map/viewport'
import MemoryEditor from '../memories/MemoryEditor'

import useMemorySearch from '../search/useMemorySearch'
import TripGallery from '../trips/TripGallery'
import { stamp, range } from '../../utils/dates'

export default function Journal() {
  const [view, setView] = useState('trips')
  const globalSearch = view === 'search'
  const returnFilters = useRef(null)
  const [filterOpen, setFilterOpen] = useState(false)
  function navigate(next) {
    setView(next)
    setFilterOpen(false)
    window.scrollTo(0, 0)
  }
  const [found, setFound] = useState(null)
  const [trips, setTrips] = useState([])
  const [trip, setTrip] = useState(null)
  const [selected, setSelected] = useState(null)
  const [mode, setMode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [day, setDay] = useState('')
  const [tag, setTag] = useState('')
  const [query, setQuery] = useState('')
  const [highlights, setHighlights] = useState(false)
  const { current, pending, reasons, visible, tags, retrySearch } = useMemorySearch(
    trip,
    globalSearch,
    { query, day, tag, highlights },
  )
  const dialog = useRef(null)
  async function run(task) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  function reset() {
    setFound(null)
    setDay('')
    setTag('')
    setQuery('')
    setHighlights(false)
  }
  function list() {
    run(async () => {
      setTrips(await request('trips'))
      setTrip(null)
      reset()
      const saved = returnFilters.current
      if (saved) {
        setQuery(saved.query)
        setDay(saved.day || '')
        setTag(saved.tag)
        setHighlights(saved.highlights)
      }
      navigate(saved ? 'search' : 'trips')
      returnFilters.current = null
    })
  }
  useEffect(list, [])
  useEffect(() => {
    if (mode) {
      dialog.current.showModal()
      dialog.current.scrollTop = 0
    } else dialog.current.close()
  }, [mode])
  function show(mode, m = null) {
    setSelected(m)
    setMode(mode)
    setError('')
  }
  function createTrip(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    run(async () => {
      const t = await request('trips', 'POST', data)
      reset()
      returnFilters.current = globalSearch ? { query, day, tag, highlights } : null
      setTrip({ ...t, moments: [] })
      navigate('map')
      show('')
    })
  }
  function save(body) {
    run(async () => {
      const m = await request(
        selected ? path(selected) : 'trips/' + trip.id + '/moments',
        selected ? 'PUT' : 'POST',
        body,
      )
      const moments = trip.moments.filter((x) => x.id !== m.id).concat(m)
      moments.sort((a, b) => a.taken.localeCompare(b.taken) || a.id - b.id)
      setTrip({ ...trip, moments })
      reset()
      show('detail', m)
    })
  }
  function removeTrip(t) {
    if (confirm('Удалить «' + t.title + '» со всеми воспоминаниями и фотографиями?'))
      run(async () => {
        await request('trips/' + t.id, 'DELETE')
        setTrips(trips.filter((x) => x.id !== t.id))
      })
  }
  function remove() {
    if (confirm('Удалить воспоминание вместе с фотографией?'))
      run(async () => {
        await request(path(selected), 'DELETE')
        setTrip({ ...trip, moments: trip.moments.filter((x) => x.id !== selected.id) })
        reset()
        show('')
      })
  }
  const all = trip?.moments || []
  const alert = error && <p role="alert">{error}</p>
  const filters = (
    <div className="filters" onChange={() => setFound(null)}>
      <input
        type="search"
        aria-label="Поиск воспоминаний"
        placeholder="Название, заметка или тег"
        maxLength={200}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <input
        aria-label="Дата съёмки"
        type="date"
        value={day}
        onChange={(e) => setDay(e.target.value)}
      />
      <select aria-label="Теги" value={tag} onChange={(e) => setTag(e.target.value)}>
        <option value="">Все теги</option>
        {tags.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      <button
        aria-pressed={highlights}
        className="keyFilter"
        onClick={() => {
          setFound(null)
          setHighlights(!highlights)
        }}
      >
        ★ Только ключевые
      </button>
      <button onClick={reset}>Сбросить</button>
    </div>
  )

  const filtered = !!(query || tag || day || highlights)
  const featured = view === 'featured'
  const cards = featured ? visible.filter((m) => reasons[m.id]) : visible
  const tabs = trip
    ? [
        ['map', 'Карта', MapIcon],
        ['album', 'Альбом', Images],
        ['featured', 'Ключевые моменты', Star],
      ]
    : [
        ['trips', 'Путешествия', BookOpen],
        ['search', 'Поиск воспоминаний', Search],
      ]
  function openTrip(t) {
    run(async () => {
      setTrip(await request('trips/' + t.id))
      reset()
      navigate('map')
    })
  }
  function openMoment(m) {
    if (!globalSearch) {
      show('detail', m)
      return
    }
    run(async () => {
      const journey = await request('trips/' + m.trip_id)
      const moment = journey.moments.find((item) => item.id === m.id)
      if (!moment) throw Error('Воспоминание удалено. Обновите поиск.')
      returnFilters.current = { query, day, tag, highlights }
      reset()
      setTrip(journey)
      navigate('album')
      show('detail', moment)
    })
  }
  function locateMoment(m) {
    show('')
    setFound(m)
    navigate('map')
  }
  return (
    <div className="journal">
      <div className="workspace">
        <div className="context">
          {trip && (
            <button className="back" disabled={busy} onClick={list}>
              <ChevronLeft size={18} />
              Назад
            </button>
          )}
          <div className="contextTitle">
            <h1 title={trip?.title}>{trip?.title || 'Мои путешествия'}</h1>
            {trip && <small>{range(trip)}</small>}
          </div>
        </div>
        <nav className="views" aria-label={trip ? 'Разделы путешествия' : 'Разделы дневника'}>
          {tabs.map(([key, title, Icon]) => (
            <button
              key={key}
              disabled={busy}
              aria-current={view === key ? 'page' : undefined}
              onClick={() => navigate(key)}
            >
              <Icon size={18} />
              {title}
            </button>
          ))}
        </nav>
        <button
          className="primary create"
          disabled={busy}
          onClick={() => show(trip ? 'edit' : 'trip')}
          aria-label={trip ? 'Добавить воспоминание' : 'Создать путешествие'}
        >
          <Plus size={20} />
          <span>{trip ? 'Добавить воспоминание' : 'Создать путешествие'}</span>
        </button>
      </div>
      {!mode && alert}
      {busy && !mode && <small role="status">Загрузка…</small>}
      {view === 'trips' && (
        <TripGallery
          trips={trips}
          busy={busy}
          error={error}
          openTrip={openTrip}
          removeTrip={removeTrip}
        />
      )}
      {(trip || globalSearch) && current?.error && (
        <div role="alert">
          {current.error}
          <button onClick={retrySearch}>Повторить</button>
        </div>
      )}
      {(globalSearch || (trip && view !== 'map')) && (
        <div className="collection">
          <div className="collectionTitle">
            <h2>
              {globalSearch ? 'Во всех путешествиях' : featured ? 'Ключевые моменты' : 'Фотоальбом'}
            </h2>
            <span role="status">{pending ? 'Ищем…' : cards.length + ' фото'}</span>
          </div>
          {!featured && (globalSearch || all.length > 0) && filters}
          {featured && filtered && <button onClick={reset}>Сбросить фильтры путешествия</button>}
          {!pending && !cards.length && !current?.error && (
            <div className="empty">
              <Images />
              <p>
                {globalSearch && !filtered
                  ? 'Здесь появятся воспоминания из ваших путешествий.'
                  : globalSearch || all.length
                    ? 'По этим фильтрам ничего не найдено.'
                    : 'Добавьте первое воспоминание в путешествие.'}
              </p>
            </div>
          )}
          <div className="gallery">
            {cards.map((m) => (
              <article className="tile" key={m.id}>
                <button className="openCard" disabled={busy} onClick={() => openMoment(m)}>
                  <div className="cover">
                    <img loading="lazy" src={photo(m, true)} alt="" />
                    {reasons[m.id] && <span aria-label="Ключевой момент">★</span>}
                  </div>
                  <div className="caption">
                    <small>
                      {globalSearch && m.trip_title + ' · '}
                      {stamp(m)}
                    </small>
                    <strong>{m.title}</strong>
                    {featured ? (
                      <p>{reasons[m.id].join(' ')}</p>
                    ) : (
                      m.note && <p className="excerpt">{m.note}</p>
                    )}
                  </div>
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
      {view === 'map' && (
        <div className="mapStage">
          {trip && (
            <div className="mapTools">
              {all.length > 0 ? (
                <button aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)}>
                  <SlidersHorizontal size={17} />
                  Фильтры{filtered ? ' включены' : ''} · {pending ? '…' : visible.length + ' фото'}
                </button>
              ) : (
                <small>Добавьте фото, чтобы начать маршрут</small>
              )}
              {filterOpen && all.length > 0 && filters}
            </div>
          )}
          <TripMap
            key={trip.id}
            visible={visible}
            found={found}
            reasons={reasons}
            onOpen={(m) => show('detail', m)}
          />
        </div>
      )}
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault()
          if (!busy) show('')
        }}
      >
        <div className="bar">
          <h3>
            {mode === 'trip'
              ? 'Новое путешествие'
              : mode === 'detail'
                ? selected.title
                : selected
                  ? 'Редактирование'
                  : 'Новое воспоминание'}
          </h3>
          <button disabled={busy} aria-label="Закрыть" onClick={() => show('')}>
            <X />
          </button>
        </div>
        {mode === 'trip' && (
          <form onSubmit={createTrip}>
            <label>
              Название
              <input name="title" maxLength={100} required placeholder="Весна в Токио" />
            </label>
            <label>
              Начало
              <input type="date" name="start" required />
            </label>
            <label>
              Окончание
              <input type="date" name="end" required />
            </label>
            <button className="primary" disabled={busy}>
              Создать
            </button>
          </form>
        )}
        {mode === 'edit' && <MemoryEditor trip={trip} m={selected} save={save} busy={busy} />}
        {mode === 'detail' && (
          <>
            <a
              href={photo(selected)}
              target="_blank"
              rel="noreferrer"
              aria-label="Открыть оригинал"
            >
              <img className="full" src={photo(selected)} alt={selected.title} />
            </a>
            <p>
              {stamp(selected)} ·{' '}
              {position(selected)
                .map((n) => n.toFixed(5))
                .join(', ')}
            </p>
            {reasons[selected.id] && (
              <div className="reason">
                <strong>★ Ключевой момент</strong>
                <p>{reasons[selected.id].join(' ')}</p>
              </div>
            )}
            <button onClick={() => locateMoment(selected)}>
              <MapPin size={18} />
              Показать на карте
            </button>
            <div className="note">{selected.note}</div>
            <p>{selected.tags.map((t) => '#' + t).join(' ')}</p>
            <div className="bar">
              <button className="primary" disabled={busy} onClick={() => show('edit', selected)}>
                Редактировать
              </button>
              <button disabled={busy} onClick={remove}>
                <Trash2 /> Удалить
              </button>
            </div>
          </>
        )}
        {mode && alert}
      </dialog>
    </div>
  )
}
