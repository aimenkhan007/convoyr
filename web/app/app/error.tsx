'use client'
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-md p-6 text-center">
      <h2 className="font-display text-xl font-bold">Something went wrong</h2>
      <p className="mt-2 text-sm text-muted">{error.message}</p>
      <button onClick={reset} className="btn btn-navy mt-4">Try again</button>
    </div>
  )
}
