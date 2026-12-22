import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, date, session, useApi, type GameAccount, type Player } from '../api'
import { useTeams } from '../teams'
import { Crest, GameIcon, Notice } from '../components/ui'

/** Profil igralca: urejanje podatkov, igralni računi, moje ekipe in odjava. */
export default function ProfilePage() {
  const me = session.get()!
  const navigate = useNavigate()
  const { mine } = useTeams()
  const player = useApi<Player>('/players/me')
  const accounts = useApi<GameAccount[]>(`/players/${me.playerId}/game-accounts`)
  const [message, setMessage] = useState<{ error?: string; info?: string }>({})
  const p = player.data

  async function run(action: () => Promise<unknown>, info?: string) {
    setMessage({})
    try {
      await action()
      setMessage({ info })
      player.reload(); accounts.reload()
    } catch (e) {
      setMessage({ error: (e as Error).message })
    }
  }

  function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    run(() => api('/players/me/profile', 'PUT', { displayName: f.get('displayName'), profilePublic: f.get('public') === 'on' }), 'Profil shranjen.')
  }

  function addAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget, f = new FormData(form)
    run(() => api('/players/me/game-accounts', 'POST', { provider: f.get('provider'), externalId: f.get('externalId'), displayName: f.get('displayName') || null }).then(() => form.reset()))
  }

  async function logout() {
    await api('/auth/logout', 'POST', { refreshToken: me.refreshToken }).catch(() => {})
    session.clear()
    navigate('/prijava')
  }

  return (
    <main className="wrap">
      <section aria-labelledby="pname" className="panel vs-hero row wrap-row" style={{ gap: 28 }}>
        <svg className="bg" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H520 L430 240 H0 Z" fill="#FF7A1A" fillOpacity="0.08" /></svg>
        <span style={{ position: 'relative' }}><Crest name={p?.displayName ?? me.username} size={120} mine /></span>
        <div className="stack" style={{ position: 'relative', flex: '1 1 320px', gap: 8 }}>
          <span className="tiny" style={{ fontWeight: 700, letterSpacing: 2, color: 'var(--accent-soft)' }}>{me.role === 'ADMIN' ? 'ADMINISTRATOR' : 'IGRALEC'} · @{me.username}</span>
          <h1 id="pname" className="cond h1">{p?.displayName ?? me.username}</h1>
          <span className="muted">{p && `Član od ${date(p.createdAt)} · `}ID za povabila: <code style={{ color: 'var(--text-soft)', userSelect: 'all' }}>{me.playerId}</code></span>
        </div>
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(2, 110px)', gap: 10, textAlign: 'center' }}>
          <div className="inset"><div className="cond" style={{ fontSize: 30 }}>{mine.length}</div><div className="tiny muted">ekipe</div></div>
          <div className="inset"><div className="cond" style={{ fontSize: 30 }}>{accounts.data?.length ?? '–'}</div><div className="tiny muted">računi</div></div>
        </div>
      </section>
      <Notice error={message.error ?? player.error} />
      {message.info && <p role="status" className="panel pad" style={{ margin: 0, color: 'var(--ok)' }}>{message.info}</p>}

      <div className="split">
        <div className="stack main" style={{ gap: 24 }}>
          {p && (
            <form aria-labelledby="edit" className="panel pad stack" style={{ gap: 16 }} onSubmit={saveProfile}>
              <h2 id="edit" className="cond h2">Uredi profil</h2>
              <label className="field">Prikazno ime<input name="displayName" required maxLength={80} defaultValue={p.displayName} /></label>
              <label className="row small" style={{ color: 'var(--text-soft)', gap: 10 }}>
                <input name="public" type="checkbox" defaultChecked={p.profilePublic} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />Javni profil (soigralci vidijo moje ime)
              </label>
              <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn">Shrani spremembe</button></div>
            </form>
          )}

          <section aria-labelledby="accounts" className="panel pad stack" style={{ gap: 12 }}>
            <h2 id="accounts" className="cond h2">Igralni računi</h2>
            {accounts.data?.map((a) => (
              <div key={a.id} className="row inset" style={{ padding: '10px 12px' }}>
                <span className="badge" style={{ background: 'var(--line)', color: 'var(--text-soft)' }}>{a.provider}</span>
                <span style={{ flexGrow: 1 }}><b>{a.displayName ?? a.externalId}</b> <span className="tiny muted">{a.externalId}</span></span>
                <button className="btn-danger btn-sm" onClick={() => run(() => api(`/players/me/game-accounts/${a.id}`, 'DELETE'))}>Odstrani</button>
              </div>
            ))}
            {accounts.data?.length === 0 && <p className="muted" style={{ margin: 0 }}>Ni povezanih računov.</p>}
            <form className="row wrap-row" style={{ alignItems: 'flex-end' }} onSubmit={addAccount}>
              <label className="field">Ponudnik<select name="provider"><option>RIOT</option><option>STEAM</option></select></label>
              <label className="field" style={{ flex: '1 1 160px' }}>ID računa<input name="externalId" required maxLength={100} placeholder="npr. Nova#EUW" /></label>
              <label className="field" style={{ flex: '1 1 160px' }}>Prikazno ime<input name="displayName" maxLength={80} /></label>
              <button className="btn-ghost">Poveži</button>
            </form>
          </section>
        </div>

        <div className="stack side" style={{ gap: 24 }}>
          <section aria-labelledby="myteams" className="panel pad stack">
            <h2 id="myteams" className="cond" style={{ margin: 0, fontSize: 22 }}>Moje ekipe</h2>
            {mine.map((t) => (
              <Link key={t.id} to="/ekipe" className="row inset" style={{ padding: 10, textDecoration: 'none' }}>
                <Crest name={t.name} game={t.game} />
                <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                  <b>{t.name}</b><span className="tiny muted">{t.members.find((m) => m.playerId === me.playerId)?.role === 'CAPTAIN' ? 'Kapetan' : 'Član'} · {t.wins} / {t.losses}</span>
                </span>
                <GameIcon game={t.game} size={20} />
              </Link>
            ))}
            {mine.length === 0 && <p className="muted" style={{ margin: 0 }}>Nisi še v nobeni ekipi. <Link to="/ekipe">Ustvari ali se pridruži ekipi.</Link></p>}
          </section>
          <section aria-labelledby="session" className="panel pad stack">
            <h2 id="session" className="cond" style={{ margin: 0, fontSize: 22 }}>Seja</h2>
            <p className="small muted" style={{ margin: 0 }}>Odjava razveljavi žeton za osvežitev na tej napravi.</p>
            <div className="row"><button className="btn-ghost btn-sm" onClick={logout}>Odjava</button></div>
          </section>
        </div>
      </div>
    </main>
  )
}
