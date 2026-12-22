import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, session, type Session } from '../api'
import { GAMES } from '../data/games'
import { Icon, Logo, Notice, Tabs } from '../components/ui'

type Mode = 'login' | 'register'

/** Prijava in registracija igralca (brez glave aplikacije). */
export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [error, setError] = useState<string>()
  const navigate = useNavigate()
  const reg = mode === 'register'

  // Player & Auth: register/login vrneta par žetonov in podatke igralca
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    try {
      session.set(await api<Session>(`/auth/${reg ? 'register' : 'login'}`, 'POST', { username: f.get('username'), password: f.get('password') }))
      navigate('/')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap' }}>
      <section aria-label="ArenaHub" className="vs-hero" style={{ flex: '1 1 520px', background: 'var(--bg-deep)', padding: 48, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 40 }}>
        <svg className="bg" viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d="M0 0 H520 L300 900 H0 Z" fill="#FF7A1A" fillOpacity="0.09" /><path d="M620 0 H800 V900 H400 Z" fill="#60A5FA" fillOpacity="0.06" />
        </svg>
        <div className="logo" style={{ position: 'relative', fontSize: 34 }}><Logo size={38} />ARENA<b>HUB</b></div>
        <div className="stack" style={{ position: 'relative', gap: 18, maxWidth: 560 }}>
          <h1 className="cond" style={{ margin: 0, fontSize: 76 }}>Tvoja ekipa.<br />Tvoj turnir.<br /><span style={{ color: 'var(--accent)' }}>Tvoja arena.</span></h1>
          <p className="muted" style={{ margin: 0, fontSize: 18 }}>Prijavi ekipo na študentske esports turnirje, sledi bracketu v živo in se poteguj za vrh lestvice.</p>
          <div className="row wrap-row" style={{ gap: 10 }}>
            {Object.values(GAMES).map((g) => (
              <span key={g.short} className="row" style={{ gap: 8, padding: '10px 14px', borderRadius: 12, background: g.bg, color: g.fg, fontWeight: 700 }}>
                <Icon d={g.icon} />{g.name}
              </span>
            ))}
          </div>
        </div>
        <span />
      </section>

      <section aria-labelledby="authTitle" style={{ flex: '1 1 440px', maxWidth: 640, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <form className="panel stack" style={{ width: '100%', padding: 32, gap: 18 }} onSubmit={submit}>
          <Tabs<Mode> label="Način" value={mode} onChange={setMode} items={[{ key: 'login', label: 'Prijava' }, { key: 'register', label: 'Registracija' }]} />
          <h2 id="authTitle" className="cond h2">{reg ? 'Ustvari igralski račun' : 'Dobrodošel nazaj'}</h2>
          <label className="field">Uporabniško ime<input name="username" required minLength={3} placeholder="npr. NovaStrike" autoComplete="username" /></label>
          <label className="field">Geslo<input name="password" required type="password" minLength={8} placeholder="vsaj 8 znakov" autoComplete={reg ? 'new-password' : 'current-password'} /></label>
          <Notice error={error} />
          <button className="btn" style={{ padding: 15, fontSize: 17 }}>{reg ? 'Ustvari račun' : 'Prijava v areno'}</button>
          <Link to="/status" className="small">Stanje storitev</Link>
        </form>
      </section>
    </div>
  )
}
