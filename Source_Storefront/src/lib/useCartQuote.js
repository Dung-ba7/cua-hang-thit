// Hook tính tiền & kiểm tồn giỏ hàng qua BE (POST /api/storefront/cart/quote).
//   const { quote, loading, error } = useCartQuote(lines)
// Hỗ trợ đồng thời cả dòng giỏ mới từ /api/shop/* (productId số '1', optionId số '2') lẫn dòng giỏ cũ ('p01', '500').
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { optionOf, productOf, useShopCatalog } from '@/lib/catalog'

const DEBOUNCE_MS = 250

/** Dòng giỏ → dòng gửi BE (productId / sku + optionId / grams) */
export function toQuoteLines(lines) {
  return lines
    .map((l) => {
      const p = productOf(l.productId)
      const opt = p ? optionOf(p, l.optionId) : undefined
      const rawPid = String(l.productId ?? '').trim()
      const numericPid = /^\d+$/.test(rawPid) ? Number(rawPid) : (p?.productId ?? null)
      const sku = p?.sku ?? (!numericPid && rawPid ? rawPid.toUpperCase() : null)
      if (!numericPid && !sku) return null

      const rawOpt = l.optionId != null && l.optionId !== '' ? String(l.optionId).trim() : ''
      const numericOpt = /^\d+$/.test(rawOpt) ? Number(rawOpt) : null
      const optionId = opt?.optionId ?? (numericOpt && numericOpt < 50 ? numericOpt : null)
      const grams = opt?.grams ?? (numericOpt && numericOpt >= 50 ? numericOpt : null)

      return {
        key: l.key,
        productId: numericPid,
        sku,
        optionId,
        grams,
        qty: l.qty,
        prep: l.prep ?? null,
        dealPct: l.deal?.pct ?? null,
      }
    })
    .filter(Boolean)
}

export function useCartQuote(lines) {
  const catalog = useShopCatalog()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const payload = useMemo(() => toQuoteLines(lines), [lines, catalog.loaded])
  const sig = useMemo(() => JSON.stringify(payload), [payload])
  const [res, setRes] = useState({ sig: null, quote: null, error: null })

  useEffect(() => {
    if (!payload.length) return undefined
    const controller = new AbortController()
    const timer = setTimeout(() => {
      api
        .post('/storefront/cart/quote', { lines: payload }, { signal: controller.signal })
        .then((quote) => setRes({ sig, quote, error: null }))
        .catch((err) => {
          if (err?.name === 'AbortError') return
          setRes((r) => ({ sig, quote: r.quote, error: err.message || 'Không kiểm tra được giỏ hàng' }))
        })
    }, DEBOUNCE_MS)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [payload, sig])

  const settled = res.sig === sig
  return {
    quote: res.quote,
    loading: payload.length > 0 && !settled,
    error: settled ? res.error : null,
  }
}
