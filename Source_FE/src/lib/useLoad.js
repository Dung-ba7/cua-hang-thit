// Tải dữ liệu từ API cho một trang: { data, loading, error, reload, setData }
//   const { data, loading, error, reload } = useLoad(() => api.get('/staff'), [])
//   const { data } = useLoad(() => api.get(`/staff/${id}`), [id])   // tải lại khi id đổi
import { useCallback, useEffect, useRef, useState } from 'react'

export function useLoad(fetcher, deps = []) {
  const [tick, setTick] = useState(0)
  const [state, setState] = useState({ key: null, data: null, error: null })
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const key = JSON.stringify([...deps, tick])
  useEffect(() => {
    let alive = true // bỏ kết quả của lần tải cũ nếu deps đã đổi
    fetcherRef.current().then(
      (data) => alive && setState({ key, data, error: null }),
      (error) => alive && setState((s) => ({ ...s, key, error })),
    )
    return () => {
      alive = false
    }
  }, [key])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), [])
  return { data: state.data, error: state.error, loading: state.key !== key, reload, setData }
}
