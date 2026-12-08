import { STATUS } from '@/lib/format'
import type { LoadStatus } from '@/lib/types'

export function StatusBadge({ status, className = '' }: { status: LoadStatus | 'late'; className?: string }) {
  const s = STATUS[status]
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.badge} ${className}`}>
      {s.label}
    </span>
  )
}
