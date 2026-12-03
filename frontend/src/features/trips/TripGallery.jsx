import React from 'react'
import { BookOpen, Compass, Images, Trash2 } from 'lucide-react'
import { photo } from '../../api/memories'
import { range } from '../../utils/dates'

export default function TripGallery({ trips, busy, error, openTrip, removeTrip }) {
  return (
    <div className="collection">
      {!trips.length && !busy && !error && (
        <div className="empty">
          <BookOpen />
          <p>Создайте первое путешествие, чтобы собрать фотографии на карте.</p>
        </div>
      )}
      <div className="gallery">
        {trips.map((t) => (
          <article className="tile" key={t.id}>
            <button className="openCard" disabled={busy} onClick={() => openTrip(t)}>
              <div className="cover">
                {t.cover ? (
                  <img
                    loading="lazy"
                    src={photo({ trip_id: t.id, id: t.cover, version: 1 }, true)}
                    alt=""
                  />
                ) : (
                  <Compass size={48} strokeWidth={1.2} />
                )}
                <span>
                  <Images size={16} /> {t.count} фото
                </span>
              </div>
              <div className="caption tripCaption">
                <strong>{t.title}</strong>
                <small>{range(t)}</small>
              </div>
            </button>
            <button
              className="delete"
              disabled={busy}
              aria-label={'Удалить ' + t.title}
              onClick={() => removeTrip(t)}
            >
              <Trash2 size={18} />
            </button>
          </article>
        ))}
      </div>
    </div>
  )
}
