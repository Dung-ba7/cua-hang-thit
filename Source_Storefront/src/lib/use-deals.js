import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { catalogStore } from './catalog'
import { useStore } from './store'

const inFlight = new Map()

function fetchDeals(dm, { force = false } = {}) {
  const key = dm ?? ''
  if (!force && inFlight.has(key)) return inFlight.get(key)
  const path = `/catalog/deals${key ? `?dm=${encodeURIComponent(key)}` : ''}`
  const promise = api.get(path).finally(() => {
    if (inFlight.get(key) === promise) inFlight.delete(key)
  })
  inFlight.set(key, promise)
  return promise
}

export function useDeals(dm) {
  const { asOf } = useStore(catalogStore)
  const [result, setResult] = useState({ key: null, data: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const loadingRef = useRef(false)
  const latestRef = useRef({ dm, result })
  latestRef.current = { dm, result }

  useEffect(() => {
    let cancelled = false
    loadingRef.current = true
    fetchDeals(dm, { force: attempt > 0 })
      .then((data) => {
        if (!cancelled) setResult({ key: dm, data, error: null })
      })
      .catch((error) => {
        if (!cancelled) setResult({ key: dm, data: null, error })
      })
      .finally(() => {
        loadingRef.current = false
      })
    return () => {
      cancelled = true
    }
  }, [dm, attempt])

  useEffect(() => {
    const { dm: currentDm, result: current } = latestRef.current
    if (!asOf || loadingRef.current || current.key !== currentDm) return
    if (current.data?.asOf === asOf) return
    setAttempt((n) => n + 1)
  }, [asOf])

  const current = result.key === dm ? result : { data: null, error: null }
  return {
    ...current,
    loading: !current.data && !current.error,
    retry: () => { setResult({ key: null, data: null, error: null }); setAttempt((n) => n + 1) },
  }
}
