export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-10 w-72 rounded-lg bg-line" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 rounded-2xl bg-line/70" />)}
      </div>
      <div className="h-96 rounded-2xl bg-line/70" />
    </div>
  )
}
