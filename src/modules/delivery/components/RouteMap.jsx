import clsx from 'clsx'
import { POLICY } from '@/modules/orders/mocks'

// Vị trí giả lập ổn định theo mã đơn: góc từ hash, bán kính theo khoảng cách
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
export function pinPos(id, distanceKm = 1, cx = 200, cy = 130, scale = 22) {
  const a = ((hash(id) % 360) * Math.PI) / 180
  const r = Math.min(distanceKm, 7.5) * scale
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.82 }
}

/**
 * Bản đồ minh họa (SVG) — không dùng dịch vụ bản đồ thật.
 * points: [{ id, distanceKm, color, label?, number?, dim? }]
 * route: true → nối các điểm theo thứ tự
 */
export default function RouteMap({ points = [], route = false, showZone = true, className, onPin, activeId }) {
  const W = 400
  const H = 260
  const cx = W / 2
  const cy = H / 2
  const pos = points.map((p) => ({ ...p, ...pinPos(p.id, p.distanceKm, cx, cy) }))
  const path = route && pos.length ? `M ${cx} ${cy} ` + pos.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') : null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={clsx('w-full h-auto rounded-lg bg-[#EEF2EC]', className)} role="img" aria-label="Bản đồ minh họa tuyến giao">
      {/* khối nhà */}
      {Array.from({ length: 48 }).map((_, i) => {
        const x = (i % 8) * 52 + 6
        const y = Math.floor(i / 8) * 46 + 6
        return <rect key={i} x={x} y={y} width={40} height={34} rx={4} fill="#E2E8DF" />
      })}
      {/* sông */}
      <path d="M 0 225 C 80 205, 140 250, 230 232 S 360 205, 400 220 L 400 260 L 0 260 Z" fill="#CFE6F5" />
      {/* đường lớn */}
      <path d="M 0 98 L 400 76" stroke="#FFFFFF" strokeWidth="9" />
      <path d="M 120 0 L 168 260" stroke="#FFFFFF" strokeWidth="9" />
      <path d="M 300 0 L 262 220" stroke="#FFFFFF" strokeWidth="7" />
      <path d="M 0 170 L 400 182" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M 0 98 L 400 76" stroke="#F5D98B" strokeWidth="2" strokeDasharray="6 6" />
      {showZone && <ellipse cx={cx} cy={cy} rx={POLICY.serviceRadiusKm * 22} ry={POLICY.serviceRadiusKm * 22 * 0.82} fill="#0E9F6E10" stroke="#0E9F6E" strokeDasharray="5 5" strokeWidth="1.2" />}
      {showZone && (
        <text x={cx + POLICY.serviceRadiusKm * 22 - 4} y={cy - 6} textAnchor="end" fontSize="9" fill="#067647">
          Vùng {POLICY.serviceRadiusKm} km
        </text>
      )}
      {path && <path d={path} fill="none" stroke="#B42318" strokeWidth="2.5" strokeDasharray="1 0" strokeLinejoin="round" opacity="0.75" />}
      {/* cửa hàng */}
      <g transform={`translate(${cx} ${cy})`}>
        <circle r="11" fill="#B42318" />
        <text y="4" textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">
          F
        </text>
      </g>
      {pos.map((p) => (
        <g key={p.id} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} onClick={onPin ? () => onPin(p.id) : undefined} className={onPin ? 'cursor-pointer' : undefined} opacity={p.dim ? 0.45 : 1}>
          <path d="M 0 0 C -7 -9, -9 -12, -9 -16 A 9 9 0 1 1 9 -16 C 9 -12, 7 -9, 0 0 Z" fill={p.color ?? '#57534E'} stroke={activeId === p.id ? '#1C1917' : '#fff'} strokeWidth={activeId === p.id ? 2 : 1.2} />
          <text y="-13" textAnchor="middle" fontSize="9" fill="#fff" fontWeight="700">
            {p.number ?? ''}
          </text>
          {p.label && (
            <text y="10" textAnchor="middle" fontSize="8" fill="#1C1917">
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}
