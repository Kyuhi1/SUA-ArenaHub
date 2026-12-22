import { Link, Navigate, NavLink, Outlet } from 'react-router'
import { session } from '../api'
import { TeamsProvider, useTeams } from '../teams'
import { Crest, Logo } from './ui'

const NAV = [
  { to: '/', label: 'Lobby' },
  { to: '/turnirji', label: 'Turnirji' },
  { to: '/ekipe', label: 'Ekipe' },
  { to: '/tekme', label: 'Tekme' },
  { to: '/lestvice', label: 'Lestvice' },
  { to: '/status', label: 'Status' },
]

/** Skupna postavitev: glava z menijem in vsebina strani; brez prijave preusmeri na /prijava. */
export default function Layout() {
  if (!session.get()) return <Navigate to="/prijava" replace />
  return <TeamsProvider><Shell /></TeamsProvider>
}

function Shell() {
  const me = session.get()!
  const { mine } = useTeams()
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="logo"><Logo />ARENA<b>HUB</b></Link>
          <nav aria-label="Glavni meni" className="nav">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'}>{n.label}</NavLink>)}
          </nav>
          <Link to="/profil" className="me" aria-label="Moj profil">
            <Crest name={me.username} size={40} mine />
            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
              <span style={{ fontWeight: 700 }}>{me.username}</span>
              <span className="tiny muted">{mine[0]?.name ?? 'brez ekipe'}</span>
            </span>
          </Link>
        </div>
      </header>
      <Outlet />
    </>
  )
}
