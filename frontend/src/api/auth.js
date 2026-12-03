export async function api(action, data) {
  const response = await fetch(
    '/api/auth/' + action,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {},
  )
  if (action === 'me' && response.status === 401) return null
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw Error(result?.detail || 'Сервис недоступен. Попробуйте позже.')
  return result
}
