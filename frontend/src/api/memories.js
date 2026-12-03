const base = '/api/memory/'
export const path = (m) => 'trips/' + m.trip_id + '/moments/' + m.id
export const photo = (m, thumb = false) =>
  base + path(m) + '/photo?thumb=' + thumb + '&v=' + m.version

export async function request(endpoint, method = 'GET', body, service = base, signal) {
  const headers = {}
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const res = await fetch(service + endpoint, { method, body, headers, signal })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw Error(data?.detail || 'Не удалось подключиться к сервису.')
  return data
}
