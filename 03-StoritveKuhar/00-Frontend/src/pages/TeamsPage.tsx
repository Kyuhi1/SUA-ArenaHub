import { useState } from 'react'
import { GAMES, ICONS, type Game } from '../data/games'
import { ME, ROSTER, TEAMS } from '../data/mock'
import { Crest, Dialog, GamePicker, GameTabs, GameIcon, Icon, PageHead } from '../components/ui'

const DOT = { online: 'var(--ok)', ingame: 'var(--accent)', away: '#6b7590' }
const STATE = { online: 'Na spletu', ingame: 'V igri', away: 'Odsoten' }

/** Ekipe: seznam, podrobnosti izbrane ekipe, zasedba in povabila. */
export default function TeamsPage() {
  const [game, setGame] = useState<Game | 'ALL'>('ALL')
  const [selId, setSelId] = useState(TEAMS.find((t) => t.name === ME.team)!.id)
  const [dialog, setDialog] = useState<'create' | 'edit' | 'delete' | null>(null)
  const [formGame, setFormGame] = useState<Game>('CS2')

  const list = TEAMS.filter((t) => game === 'ALL' || t.game === game)
  const sel = TEAMS.find((t) => t.id === selId)!
  const mine = sel.captain === ME.nick
  const rank = TEAMS.filter((t) => t.game === sel.game).sort((a, b) => b.elo - a.elo).findIndex((t) => t.id === sel.id) + 1

  return (
    <main className="wrap">
      <PageHead title="Ekipe" sub="Poišči ekipo, upravljaj zasedbo in povabi soigralce.">
        <button className="btn" onClick={() => { setFormGame('CS2'); setDialog('create') }}>+ Ustvari ekipo</button>
      </PageHead>

      <section aria-label="Povabilo" className="panel row wrap-row selected" style={{ padding: '16px 20px', gap: 16 }}>
        <span className="crest" style={{ width: 44, height: 44, background: GAMES['ROCKET LEAGUE'].bg }}><GameIcon game="ROCKET LEAGUE" size={24} /></span>
        <span style={{ flex: '1 1 300px' }}><b>Ptuj Pilots</b> te vabi v ekipo kot <b>rezervo</b> (Rocket League).</span>
        <button className="btn-ghost btn-sm">Zavrni</button>
        <button className="btn btn-sm">Sprejmi</button>
      </section>

      <div className="split">
        <section aria-label="Seznam ekip" className="stack side">
          <label className="panel row" style={{ padding: '0 14px', borderRadius: 14 }}>
            <span className="muted"><Icon d={ICONS.search} size={18} /></span>
            <span className="sr-only">Išči ekipe</span>
            <input type="search" placeholder="Išči ekipe …" style={{ flexGrow: 1, padding: '13px 0', border: 0, background: 'transparent', color: 'var(--text)', outline: 'none' }} />
          </label>
          <GameTabs value={game} onChange={setGame} />
          {list.map((t) => (
            <button key={t.id} onClick={() => setSelId(t.id)} aria-pressed={t.id === selId}
              className={`panel row lift ${t.id === selId ? 'selected' : ''}`} style={{ padding: '12px 14px', color: 'var(--text)', textAlign: 'left' }}>
              <Crest name={t.name} game={t.game} size={46} />
              <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                <b>{t.name}</b><span className="tiny muted">{t.members} igralcev · {t.elo} Elo</span>
              </span>
              <GameIcon game={t.game} size={20} />
            </button>
          ))}
        </section>

        <section aria-labelledby="tdetail" className="panel pad stack main" style={{ gap: 22 }}>
          <div className="row wrap-row" style={{ gap: 18 }}>
            <Crest name={sel.name} game={sel.game} size={96} />
            <div className="stack" style={{ flex: '1 1 260px', gap: 6 }}>
              <span className="row small" style={{ gap: 6, fontWeight: 700, color: GAMES[sel.game].fg }}><GameIcon game={sel.game} size={18} />{GAMES[sel.game].name}</span>
              <h2 id="tdetail" className="cond" style={{ margin: 0, fontSize: 40 }}>{sel.name}</h2>
              <span className="muted">{sel.elo} Elo · #{rank} na lestvici · kapetan {sel.captain}</span>
            </div>
            {mine && <div className="row"><button className="btn-ghost btn-sm" onClick={() => { setFormGame(sel.game); setDialog('edit') }}>Uredi</button><button className="btn-danger btn-sm" onClick={() => setDialog('delete')}>Izbriši</button></div>}
          </div>

          {mine && (
            <div className="row wrap-row inset">
              <span className="muted"><Icon d={ICONS.lock} /></span>
              <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column' }}>
                <b>Zasedba je odklenjena</b><span className="tiny muted">Člane lahko dodajaš in odstranjuješ. Pred turnirjem zakleni zasedbo.</span>
              </span>
              <button className="btn-ghost btn-sm">Zakleni zasedbo</button>
            </div>
          )}

          <div className="stack" style={{ gap: 10 }}>
            <h3 className="cond" style={{ margin: 0, fontSize: 22 }}>Zasedba</h3>
            {(mine ? ROSTER : ROSTER.slice(0, 3).map((p, i) => ({ ...p, nick: i === 0 ? sel.captain : `Igralec ${i + 1}`, role: i === 0 ? 'Kapetan' : 'Član' }))).map((p) => (
              <div key={p.nick} className="row inset" style={{ padding: '10px 12px' }}>
                <span className="crest" style={{ position: 'relative', width: 40, height: 40, borderRadius: 999, background: 'var(--line)', fontSize: 14 }}>
                  {p.nick.slice(0, 2).toUpperCase()}
                  <span style={{ position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: 999, background: DOT[p.online], border: '2px solid var(--bg)' }} />
                </span>
                <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}><b>{p.nick}</b><span className="tiny muted">{STATE[p.online]}</span></span>
                {mine && p.nick !== ME.nick ? (
                  <>
                    <label className="sr-only" htmlFor={`role-${p.nick}`}>Vloga {p.nick}</label>
                    <select id={`role-${p.nick}`} className="input" style={{ padding: '8px 10px' }} defaultValue={p.role}>
                      {['Entry', 'Support', 'AWP', 'Lurker', 'Rezerva'].map((r) => <option key={r}>{r}</option>)}
                    </select>
                    <button className="btn-danger btn-sm" aria-label={`Odstrani ${p.nick}`}>Odstrani</button>
                  </>
                ) : <span className="badge" style={{ background: 'var(--line)', color: 'var(--text-soft)' }}>{p.role}</span>}
              </div>
            ))}
          </div>

          {mine && (
            <form className="row wrap-row" style={{ alignItems: 'flex-end', paddingTop: 16, borderTop: '1px solid var(--line)' }} onSubmit={(e) => e.preventDefault()}>
              <label className="field" style={{ flex: '1 1 260px' }}>Povabi igralca (vzdevek)<input placeholder="npr. Hiro" /></label>
              <button className="btn">Pošlji povabilo</button>
            </form>
          )}
        </section>
      </div>

      {(dialog === 'create' || dialog === 'edit') && (
        <Dialog title={dialog === 'edit' ? 'Uredi ekipo' : 'Nova ekipa'} onClose={() => setDialog(null)}>
          <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); setDialog(null) }}>
            <label className="field">Ime ekipe<input required defaultValue={dialog === 'edit' ? sel.name : ''} placeholder="npr. Celje Cobras" /></label>
            <span className="field">Igra</span>
            <GamePicker value={formGame} onChange={setFormGame} />
            <button className="btn">Shrani</button>
          </form>
        </Dialog>
      )}
      {dialog === 'delete' && (
        <Dialog title="Razpustim ekipo?" role="alertdialog" onClose={() => setDialog(null)}>
          <p className="muted" style={{ margin: 0 }}>Ekipa {sel.name} bo izbrisana, člani pa odstranjeni.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-ghost" onClick={() => setDialog(null)}>Prekliči</button>
            <button className="btn-danger" onClick={() => setDialog(null)}>Izbriši</button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
