'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  ChartColumn, Columns3, LayoutGrid, LogOut, MapPin, Menu, Receipt, Truck, Users, Wrench, X,
} from 'lucide-react'
import { Logo } from './Logo'
import { signOut } from '@/app/(auth)/actions'

const NAV = [
  { href: '/app', label: 'Overview', icon: LayoutGrid },
  { href: '/app/dispatch', label: 'Dispatch board', icon: Columns3 },
  { href: '/app/loads', label: 'Loads', icon: Truck },
  { href: '/app/map', label: 'Live map', icon: MapPin },
  { href: '/app/drivers', label: 'Drivers', icon: Users },
  { href: '/app/fleet', label: 'Fleet & maintenance', icon: Wrench },
  { href: '/app/billing', label: 'Billing', icon: Receipt },
  { href: '/app/reports', label: 'Reports', icon: ChartColumn },
]

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname()
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === '/app' ? path === '/app' : path.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-[15px] font-medium transition-colors ${
              active ? 'bg-navy-3 text-white' : 'text-slate-300 hover:bg-navy-2 hover:text-white'
            }`}
          >
            <Icon className="size-[18px]" strokeWidth={1.8} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

function OrgCard({ org, user, trucks }: { org: string; user: string; trucks: number }) {
  return (
    <div className="rounded-xl bg-navy-2 p-4">
      <p className="font-semibold text-white">{org}</p>
      <p className="text-sm text-slate-400">{trucks} trucks · 3 terminals</p>
      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
        <span className="truncate text-sm text-slate-300">{user}</span>
        <form action={signOut}>
          <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="Sign out">
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </div>
  )
}

export function Sidebar(props: { org: string; user: string; trucks: number }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="hidden w-64 shrink-0 bg-navy lg:block">
      <aside className="sticky top-0 flex h-screen flex-col justify-between px-4 py-6">
        <div>
          <Link href="/app" className="mb-8 block px-2"><Logo /></Link>
          <NavLinks />
        </div>
        <OrgCard {...props} />
      </aside>
      </div>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 lg:hidden">
        <Link href="/app"><Logo /></Link>
        <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-white" aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-[60px] z-30 space-y-4 bg-navy px-4 pb-6 pt-2 lg:hidden">
          <NavLinks onNavigate={() => setOpen(false)} />
          <OrgCard {...props} />
        </div>
      )}
    </>
  )
}
