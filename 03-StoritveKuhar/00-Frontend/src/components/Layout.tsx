import { Link, NavLink, Outlet } from 'react-router'
import { ME } from '../data/mock'
import { Crest, Logo } from './ui'

const NAV = [
  { to: '/', label: 'Lobby' },
  { to: '/turnirji', label: 'Turnirji' },
  { to: '/ekipe', label: 'Ekipe' },
  { to: '/tekme', label: 'Tekme' },
  { to: '/lestvice', label: 'Lestvice' },
]

/** Skupna postavitev: glava z menijem in vsebina strani. */
export default function Layout() {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="logo"><Logo />ARENA<b>HUB</b></Link>
          <nav aria-label="Glavni meni" className="nav">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'}>{n.label}</NavLink>)}
          </nav>
          <Link to="/profil" className="me" aria-label="Moj profil">
            <Crest name={ME.nick} size={40} mine />
            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
              <span style={{ fontWeight: 700 }}>{ME.nick}</span>
              <span className="tiny muted">{ME.team}</span>
            </span>
          </Link>
        </div>
      </header>
      <Outlet />
    </>
  )
}
