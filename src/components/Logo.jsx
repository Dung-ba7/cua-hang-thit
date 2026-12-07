import clsx from 'clsx'

export default function Logo({ dark, compact, className }) {
  return (
    <span className={clsx('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#B42318" />
        <path d="M9 20c0-6 4-10 9-10 3 0 5 2 5 5 0 5-5 8-10 8-2 0-4-1-4-3z" fill="#fff" />
        <circle cx="18" cy="15" r="2" fill="#B42318" />
      </svg>
      {!compact && (
        <span className="leading-tight">
          <span className={clsx('block font-bold text-[15px]', dark ? 'text-white' : 'text-ink')}>FreshMeat</span>
          <span className={clsx('block text-[10px] uppercase tracking-wider', dark ? 'text-stone-400' : 'text-ink-muted')}>Thịt tươi mỗi ngày</span>
        </span>
      )}
    </span>
  )
}
