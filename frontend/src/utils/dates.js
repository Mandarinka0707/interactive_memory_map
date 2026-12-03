const date = (s) =>
  new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export const stamp = (m) => date(m.taken.slice(0, 10))
export const range = (t) => date(t.start) + ' — ' + date(t.end)
