import { Link } from 'react-router-dom'

export default function Logo({ className = '' }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 ${className}`} aria-label="FreshMeat — trang chủ">
      <img src="/favicon.svg" alt="" className="size-9" />
      <span className="leading-tight">
        <span className="block text-lg font-extrabold tracking-tight text-ink">Fresh<span className="text-primary">Meat</span></span>
        <span className="block text-[11px] font-medium text-ink-subtle">Thịt tươi giao trong ngày</span>
      </span>
    </Link>
  )
}
