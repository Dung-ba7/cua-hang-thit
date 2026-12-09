// Nút chat Zalo nổi ở góc phải dưới, có vòng sáng lan ra kiểu radar.
import { store } from '@/mocks/catalog'

export default function ZaloButton() {
  return (
    <a
      href={`https://${store.zalo}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat Zalo với cửa hàng"
      className="group fixed bottom-5 right-5 z-50 grid size-14 place-items-center sm:bottom-6 sm:right-6"
    >
      {/* Vòng radar: 3 vòng lệch pha + quầng sáng */}
      <span className="zalo-radar" aria-hidden />
      <span className="zalo-radar [animation-delay:0.8s]" aria-hidden />
      <span className="zalo-radar [animation-delay:1.6s]" aria-hidden />
      <span className="absolute inset-0 rounded-full bg-[#0068FF] shadow-[0_0_18px_4px_rgba(0,104,255,0.55)] transition-transform group-hover:scale-110" aria-hidden />
      <svg viewBox="0 0 48 48" className="relative size-8" aria-hidden>
        <path fill="#fff" d="M24 7C13.5 7 5 14.4 5 23.5c0 5 2.6 9.5 6.7 12.5-.3 2.2-1.4 4.4-3 6 3.3.1 6.4-1.1 8.6-2.9 2.1.6 4.3.9 6.7.9 10.5 0 19-7.4 19-16.5S34.5 7 24 7z" />
        <text x="24" y="27.5" textAnchor="middle" fontSize="10.5" fontWeight="800" fontFamily="Arial, sans-serif" fill="#0068FF">Zalo</text>
      </svg>
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-pop transition-opacity group-hover:opacity-100 sm:block">
        Chat Zalo với cửa hàng
      </span>
    </a>
  )
}
