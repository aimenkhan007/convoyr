export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-lg bg-amber ${className}`} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-[60%]" fill="none" stroke="#0B1220" strokeWidth="2.4" strokeLinecap="round">
        <path d="M6 18c0-6 4-11 12-12" />
        <path d="M14 6h4v4" />
        <circle cx="6" cy="19" r="1.4" fill="#0B1220" stroke="none" />
        <circle cx="11" cy="19" r="1.4" fill="#0B1220" stroke="none" />
      </svg>
    </span>
  )
}

export function Logo({ dark = true }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className={`font-display text-xl font-bold tracking-tight ${dark ? 'text-white' : 'text-navy'}`}>Convoyr</span>
    </span>
  )
}
