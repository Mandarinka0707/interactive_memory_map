import { useEffect, useState } from 'react'
import { request } from '../../api/memories'

export default function useMemorySearch(trip, globalSearch, { query, day, tag, highlights }) {
  const [result, setResult] = useState(null)
  const [retry, setRetry] = useState(0)
  const filterKey = JSON.stringify({ query, day: day || null, tag, highlights })
  useEffect(() => {
    if (!globalSearch && !trip?.moments.length) {
      setResult(null)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(
      async () => {
        try {
          const data = await request(
            globalSearch ? 'moments' : 'trips/' + trip.id,
            'POST',
            JSON.parse(filterKey),
            '/api/search/',
            controller.signal,
          )
          if (!controller.signal.aborted) setResult({ trip, filterKey, ...data })
        } catch (err) {
          if (!controller.signal.aborted) setResult({ trip, filterKey, error: err.message })
        }
      },
      query ? 280 : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [trip, globalSearch, filterKey, retry])
  const all = trip?.moments || []
  const current = result?.trip === trip && result?.filterKey === filterKey ? result : null
  const pending = (globalSearch || all.length > 0) && !current
  const reasons = current?.reasons || {}
  const visible = current?.moments || (!query && !tag && !day && !highlights ? all : [])
  const available = (result?.trip === trip && result.tags) || all.flatMap((m) => m.tags)
  const tags = [...new Set(tag ? [...available, tag] : available)].sort()
  function retrySearch() {
    setResult(null)
    setRetry((value) => value + 1)
  }
  return { current, pending, reasons, visible, tags, retrySearch }
}
