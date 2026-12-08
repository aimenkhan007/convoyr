export function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl font-bold tracking-tight lg:text-4xl">{value}</p>
      <p className="mt-1.5 text-sm text-muted">{sub}</p>
    </div>
  )
}
