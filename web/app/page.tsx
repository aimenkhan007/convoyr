import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { DRIVER_APP_URL, PORTFOLIO_URL, REPO_URL } from '@/lib/env'
import { demoLogin } from './(auth)/actions'

const FEATURES = [
  ['Dispatch board', 'Drag loads from unassigned to delivered. Convoyr ranks drivers by distance, hours left and equipment.'],
  ['Live fleet map', 'Every truck on one map with speed, last ping and a late flag the moment an ETA slips.'],
  ['Load records', 'Stops, documents, charges and a full activity log on one page per load.'],
  ['Customer tracking links', 'Send shippers a link with a live ETA instead of answering "where is my truck?" calls.'],
  ['Invoices & driver pay', 'POD in, invoice out. Driver settlements are worked out from the same load data.'],
  ['Fleet maintenance', 'Service reminders by mileage, so trucks come in before they break down.'],
]
const STEPS = [
  ['Book the load', 'Enter the lane, times and rate. The load lands on the board, ready to assign.'],
  ['Assign a driver', 'Pick from the ranked list. The driver gets the load and route on their phone.'],
  ['Track it', 'Pings, ETAs and alerts keep dispatch and the customer up to date.'],
  ['Close it out', 'The driver captures the POD and the invoice goes out the same minute.'],
]
const STACK = [
  ['Web app', 'Next.js, TypeScript, React, Tailwind, MapLibre'],
  ['Driver app', 'Flutter for iOS, Android and the web'],
  ['Backend', 'Supabase Postgres with row-level security, Realtime, Storage'],
  ['Infra', 'Vercel, Supabase Edge Functions, pg_cron'],
]

function DemoButton({ className, children }: { className: string; children: React.ReactNode }) {
  return <form action={demoLogin}><button className={className}>{children}</button></form>
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

function ProductPreview() {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-2xl shadow-black/40">
      <div className="grid grid-cols-3 gap-2">
        {[['Active loads', '15'], ['On-time', '97.1%'], ['Revenue 30d', '$94k']].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line p-2.5">
            <p className="text-[10px] text-muted">{k}</p>
            <p className="font-display text-lg font-bold">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 rounded-lg bg-[#e8edf4] p-2">
        <svg viewBox="0 0 400 150" className="h-auto w-full" aria-hidden>
          <g stroke="#d4dbe6" strokeWidth="1">
            {[90, 190, 290].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="150" />)}
            {[50, 100].map((y) => <line key={y} x1="0" y1={y} x2="400" y2={y} />)}
          </g>
          <path d="M30 130 C 120 100, 180 80, 230 82 S 330 60, 380 30" fill="none" stroke="#2563EB" strokeWidth="3" />
          <path d="M50 35 L 230 82 L 390 125" fill="none" stroke="#F59E0B" strokeWidth="3" />
          <circle cx="120" cy="108" r="6" fill="#2563EB" /><circle cx="230" cy="82" r="9" fill="#2563EB" stroke="white" strokeWidth="3" />
          <circle cx="270" cy="92" r="8" fill="#F59E0B" stroke="white" strokeWidth="3" /><circle cx="340" cy="52" r="6" fill="#C2410C" />
        </svg>
      </div>
      <div className="mt-2 divide-y divide-line text-[11px]">
        <p className="flex justify-between px-1 py-2"><b>CV-10482 · Dallas → Atlanta</b>
          <span className="rounded-full bg-blue-100 px-2 font-semibold text-blue-700">In transit</span></p>
        <p className="flex justify-between px-1 py-2"><b>CV-10471 · Houston → Memphis</b>
          <span className="rounded-full bg-orange-100 px-2 font-semibold text-orange-700">Delayed</span></p>
      </div>
    </div>
  )
}

function Phone() {
  return (
    <div className="mx-auto w-64 rounded-[2.2rem] border-[7px] border-navy-3 bg-navy p-4 shadow-2xl">
      <p className="mt-2 font-display font-bold text-white">Hi, Marcus</p>
      <div className="mt-3 rounded-xl bg-navy-2 p-3">
        <p className="text-[10px] font-semibold uppercase text-slate-400">Current load</p>
        <p className="font-display text-sm font-bold text-white">Dallas → Atlanta</p>
        <div className="mt-2 h-1.5 rounded-full bg-navy-3"><div className="h-1.5 w-2/3 rounded-full bg-amber" /></div>
      </div>
      <div className="mt-2 rounded-xl bg-navy-2 p-3">
        <p className="text-[10px] font-semibold uppercase text-slate-400">Next stop</p>
        <p className="text-xs font-semibold text-white">Dock 7 · 6:30 PM</p>
        <div className="mt-2 rounded-lg bg-amber py-2 text-center text-xs font-bold text-navy">Navigate</div>
      </div>
      <div className="mt-24 rounded-xl bg-slate-100 py-3 text-center text-xs font-bold text-navy">I&apos;ve arrived at delivery</div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="bg-white">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/"><Logo /></Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-200 md:flex">
            <a href="#features">Features</a><a href="#how">How it works</a><a href="#driver">Driver app</a><a href="#stack">Under the hood</a>
          </nav>
          <DemoButton className="btn btn-amber px-4 py-2">Try the live demo</DemoButton>
        </div>
      </header>

      <section className="bg-navy pb-16 pt-12 lg:pb-0">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
          <div className="lg:pb-20">
            <span className="rounded-full bg-amber/15 px-3 py-1 text-xs font-semibold text-amber">For small and mid-size carriers</span>
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Dispatch, track and bill every load from one screen.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-slate-300">
              Convoyr replaces whiteboards, group chats and spreadsheets with one shared view of your loads, drivers and trucks,
              plus a driver app that sends paperwork straight to billing.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <DemoButton className="btn btn-amber px-5 py-3 text-base">Open the live demo</DemoButton>
              {REPO_URL && (
                <a href={REPO_URL} className="btn border border-white/20 px-5 py-3 text-base text-white hover:bg-white/10">
                  <GitHubMark /> View the code
                </a>
              )}
            </div>
            <p className="mt-4 text-sm text-slate-400">Demo login is filled in for you · sample data resets every night</p>
          </div>
          <div className="lg:translate-y-10"><ProductPreview /></div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 pb-20 pt-28">
        <h2 className="max-w-xl font-display text-3xl font-bold tracking-tight sm:text-4xl">Everything a dispatcher checks forty times a day</h2>
        <p className="mt-3 max-w-xl text-muted">Six modules that share one database, so a change in one place shows up everywhere it matters.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([t, d], i) => (
            <div key={t} className="rounded-2xl border border-line p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-amber/15 text-sm font-bold text-amber-800">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-4 font-semibold">{t}</h3>
              <p className="mt-1.5 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="bg-canvas py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">From rate con to paid invoice</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([t, d], i) => (
              <div key={t} className="rounded-2xl bg-white p-6">
                <p className="text-xs font-bold uppercase text-amber-700">Step {i + 1}</p>
                <h3 className="mt-2 font-semibold">{t}</h3>
                <p className="mt-1.5 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="driver" className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">A driver app built for the cab</h2>
          <p className="mt-3 max-w-lg text-muted">
            Large buttons and a dark theme for night runs. Drivers see their next stop, their hours left and one button for each step of the load.
          </p>
          <ul className="mt-5 space-y-2 text-sm">
            {['Photo BOL and POD, signed on the phone', 'Hours of service at a glance', 'Location pings every 60 seconds while on duty'].map((x) => (
              <li key={x} className="flex items-center gap-2"><Check className="size-4 text-emerald-600" /> {x}</li>
            ))}
          </ul>
          {DRIVER_APP_URL && (
            <a href={DRIVER_APP_URL} className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
              Open the driver app <ArrowRight className="size-4" />
            </a>
          )}
        </div>
        <Phone />
      </section>

      <section id="stack" className="bg-navy py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Under the hood</h2>
          <p className="mt-3 max-w-xl text-slate-300">
            Multi-tenant from day one: every carrier&apos;s data is isolated with row-level security, and the dispatch board updates live over websockets.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STACK.map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-white/10 p-5">
                <p className="text-xs font-bold text-amber">{t}</p>
                <p className="mt-1.5 text-sm text-white">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-24 text-center">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Click through a full week of loads</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          The demo carrier has 42 trucks and a week of sample freight. Assign a load, follow it on the map and close it out with a POD.
        </p>
        <div className="mt-7 flex justify-center"><DemoButton className="btn btn-navy px-6 py-3 text-base">Open the live demo</DemoButton></div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-5 py-6 text-sm text-muted">
          <p>Convoyr is a portfolio demo designed and built by Aimen Khan. Companies, people and loads shown are fictional.</p>
          <a href={PORTFOLIO_URL} className="font-medium text-brand-blue">aimen-khan.vercel.app</a>
        </div>
      </footer>
    </div>
  )
}
