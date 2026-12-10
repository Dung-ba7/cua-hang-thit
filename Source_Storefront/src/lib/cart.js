// Giỏ hàng (lưu localStorage). Dòng giỏ cùng dạng dòng đơn: { key, productId, qty, optionId?, prep?, deal?: { pct, expiry } }.
import { createStore, useStore } from '@/lib/store'
import { lineAmount, lineBaseAmount, productOf } from '@/lib/catalog'
import { ZONES, FREE_SHIP_FROM, PROMO_CODES } from '@/mocks/shop'

export const cartStore = createStore({ lines: [] }, { persist: 'fm.shop.cart' })
export const useCart = () => useStore(cartStore).lines
export const cartCount = (lines) => lines.reduce((s, l) => s + l.qty, 0)

const keyOf = (l) => [l.productId, l.optionId ?? '', l.prep ?? '', l.deal?.pct ?? '', l.deal?.expiry ?? ''].join('|')

/** Thêm dòng (gộp nếu trùng sản phẩm + quy cách + sơ chế + mức giá tốt) */
export function addToCart(line) {
  const key = keyOf(line)
  cartStore.set((s) => {
    const hit = s.lines.find((l) => l.key === key)
    if (hit) return { lines: s.lines.map((l) => (l.key === key ? { ...l, qty: l.qty + (line.qty ?? 1) } : l)) }
    return { lines: [...s.lines, { ...line, qty: line.qty ?? 1, key }] }
  })
}
export const setQty = (key, qty) => cartStore.set((s) => ({ lines: s.lines.map((l) => (l.key === key ? { ...l, qty } : l)) }))
export const removeLine = (key) => cartStore.set((s) => ({ lines: s.lines.filter((l) => l.key !== key) }))
export const clearCart = () => cartStore.set({ lines: [] })

/** Kiểm tra mã giảm giá với giỏ → { promo } hoặc { error } */
export function checkPromo(code, lines) {
  const c = PROMO_CODES.find((p) => p.code === String(code ?? '').trim().toUpperCase())
  if (!c) return { error: 'Mã không tồn tại hoặc đã hết hạn' }
  const regularSub = lines.filter((l) => !l.deal).reduce((s, l) => s + lineAmount(l), 0)
  if (regularSub < c.min) return { error: `Đơn hàng giá thường cần từ ${c.min.toLocaleString('vi-VN')} ₫ (không tính hàng giá tốt)` }
  if (c.combo && !lines.some((l) => productOf(l.productId)?.type === 'combo')) return { error: 'Mã chỉ áp dụng khi đơn có set lẩu / combo' }
  return { promo: c }
}

/**
 * Tổng tiền giỏ.
 * opts = { fulfillment: 'delivery' | 'pickup', zoneId, promoCode }
 * → { subtotal, saving (giảm giá tốt), fee, shipWaived, discount, total, promo, promoError, freeShipGap }
 */
export function cartTotals(lines, { fulfillment = 'delivery', zoneId, promoCode } = {}) {
  const subtotal = lines.reduce((s, l) => s + lineAmount(l), 0)
  const saving = lines.reduce((s, l) => s + lineBaseAmount(l) - lineAmount(l), 0)
  const zone = ZONES.find((z) => z.id === zoneId)
  const baseFee = fulfillment === 'pickup' ? 0 : (zone?.fee ?? 0)
  const { promo, error: promoError } = promoCode ? checkPromo(promoCode, lines) : {}
  const freeShip = subtotal >= FREE_SHIP_FROM || promo?.type === 'freeship'
  const fee = freeShip ? 0 : baseFee
  let discount = 0
  if (promo?.type === 'percent') {
    const regularSub = lines.filter((l) => !l.deal).reduce((s, l) => s + lineAmount(l), 0)
    discount = Math.min(promo.max ?? Infinity, Math.round((regularSub * promo.value) / 100 / 1000) * 1000)
  } else if (promo?.type === 'fixed') discount = promo.value
  discount = Math.min(discount, subtotal)
  return {
    subtotal, saving, fee, shipWaived: baseFee > 0 && fee === 0 ? baseFee : 0, discount,
    total: subtotal + fee - discount, promo, promoError,
    freeShipGap: fulfillment === 'delivery' && subtotal < FREE_SHIP_FROM ? FREE_SHIP_FROM - subtotal : 0,
  }
}
