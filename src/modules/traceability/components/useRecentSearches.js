import { useCallback, useState } from 'react'

const KEY = 'fm.trace.recent'
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

/** Lịch sử tìm kiếm gần đây (lưu localStorage) */
export function useRecentSearches() {
  const [items, setItems] = useState(() => (read().length ? read() : ['L-1201-07', 'PK-1203-0042', 'SC-1203-01']))
  const push = useCallback((code) => {
    setItems((s) => {
      const next = [code, ...s.filter((x) => x !== code)].slice(0, 6)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        /* bỏ qua */
      }
      return next
    })
  }, [])
  const clear = useCallback(() => {
    setItems([])
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* bỏ qua */
    }
  }, [])
  return { items, push, clear }
}
