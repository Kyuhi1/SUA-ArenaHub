import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { GAMES, ICONS } from '../data/games'
import { ME, TEAMS, TOURNAMENTS, eloOf } from '../data/mock'
import { Crest, Dialog, Icon, StatusBadge } from '../components/ui'

/** Podrobnosti turnirja: dejanja organizatorja, prijavljene ekipe in bracket. */
export default function TournamentDetailPage() {
  const { id } = useParams()
  const t = TOURNAMENTS.find((x) => x.id === id) ?? TOURNAMENTS[0]
  const g = GAMES[t.game]
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)

  const seeded = t.status === 'IN_PROGRESS' || t.status === 'FINISHED'
  const regs = seeded ? [...t.teams].sort((a, b) => eloOf(b) - eloOf(a)) : t.teams
  const candidates = TEAMS.filter((x) => x.game === t.game && !t.teams.includes(x.name))
  const pairs = seeded ? [[regs[0], regs[3]], [regs[1], regs[2]]] : []

  return (
    <main className="wrap">
      <Link to="/turnirji" className="link-back">← Vsi turnirji</Link>

      <section aria-labelledby="tname" className="panel vs-hero row wrap-row" style={{ gap: 24 }}>
        <svg className="bg" viewBox="0 0 1200 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H560 L460 260 H0 Z" fill="#FF7A1A" fillOpacity="0.08" /></svg>
        <span className="crest" style={{ position: 'relative', width: 120, height: 120, borderRadius: 28, background: g.bg, border: `3px solid ${g.fg}`, color: g.fg }}>
          <Icon d={g.icon} size={64} stroke={1.5} />
        </span>
        <div className="stack" style={{ position: 'relative', flex: '1 1 380px', gap: 10 }}>
          <div className="row wrap-row" style={{ gap: 10 }}><StatusBadge status={t.status} /><span className="small muted">{g.name} · single elimination</span></div>
          <h1 id="tname" className="cond h1">{t.name}</h1>
          <div className="row wrap-row" style={{ gap: 18, fontSize: 15 }}>
            <span><span className="muted">Ekipe </span><b>{t.teams.length} / {t.maxTeams}</b></span>
            <span><span className="muted">Min. </span><b>{t.minTeams}</b></span>
            <span><span className="muted">Rok prijave </span><b>{t.deadline}</b></span>
          </div>
        </div>
        <div className="row wrap-row" style={{ position: 'relative', justifyContent: 'flex-end' }}>
          {t.status === 'DRAFT' && <><button className="btn-ghost" onClick={() => setDialog('edit')}>Uredi</button><button className="btn">Odpri prijave</button></>}
          {t.status === 'REGISTRATION' && <><button className="btn-ghost">Prekliči turnir</button><button className="btn">Začni turnir</button></>}
          {(t.status === 'DRAFT' || t.status === 'CANCELLED') && <button className="btn-danger" onClick={() => setDialog('delete')}>Izbriši</button>}
          {t.status === 'IN_PROGRESS' && <span className="badge" style={{ background: '#3A1414', color: 'var(--live)' }}>Turnir poteka</span>}
        </div>
      </section>

      <div className="split">
        <section aria-labelledby="regs" className="panel pad stack side">
          <h2 id="regs" className="cond h2">Prijavljene ekipe</h2>
          {regs.map((n, i) => (
            <div key={n} className="row inset" style={{ padding: '10px 12px', background: n === ME.team ? 'var(--accent-bg)' : undefined }}>
              <span className="cond" style={{ width: 26, fontSize: 22, color: 'var(--accent)' }}>{seeded ? i + 1 : '–'}</span>
              <Crest name={n} size={40} />
              <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                <b>{n}</b><span className="tiny muted">{eloOf(n)} Elo</span>
              </span>
              {t.status === 'REGISTRATION' && <button className="btn-ghost btn-sm" aria-label={`Odjavi ${n}`}>Odjavi</button>}
            </div>
          ))}
          {regs.length === 0 && <p className="muted" style={{ margin: 0 }}>Še nobena ekipa. Odpri prijave, da se ekipe lahko prijavijo.</p>}
          {t.status === 'REGISTRATION' && candidates.length > 0 && (
            <div className="stack" style={{ paddingTop: 12, borderTop: '1px solid var(--line)', gap: 10 }}>
              <span className="field">Prijavi ekipo</span>
              <div className="row wrap-row" style={{ gap: 8 }}>
                {candidates.map((c) => <button key={c.id} className="btn-ghost btn-sm">+ {c.name}</button>)}
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="bracket" className="panel pad stack main" style={{ gap: 16 }}>
          <h2 id="bracket" className="cond h2">Bracket</h2>
          {seeded ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(190px, 1fr) 50px minmax(170px, 1fr) 50px minmax(150px, 180px)', alignItems: 'center', overflowX: 'auto' }}>
              <div className="stack" style={{ gap: 24 }}>
                {pairs.map(([a, b], i) => (
                  <Link key={a} to="/tekme" className="inset" style={{ padding: 0, overflow: 'hidden', textDecoration: 'none' }}>
                    <span className="tiny" style={{ display: 'block', padding: '6px 14px', fontWeight: 700, letterSpacing: 1, color: 'var(--accent-soft)' }}>TEKMA {i + 1}</span>
                    <div className="row between" style={{ padding: '10px 14px', fontWeight: 700 }}><span>{a}</span><span className="tiny muted">#{i + 1}</span></div>
                    <div className="row between" style={{ padding: '10px 14px', fontWeight: 700, borderTop: '1px solid #1c2335' }}><span>{b}</span><span className="tiny muted">#{4 - i}</span></div>
                  </Link>
                ))}
              </div>
              <svg viewBox="0 0 50 240" width="50" height="240" aria-hidden="true"><path d="M0 60 H25 V180 H0 M25 120 H50" fill="none" stroke="var(--accent)" strokeWidth="2" /></svg>
              <div className="inset" style={{ padding: 0, overflow: 'hidden', border: '2px dashed var(--line-strong)' }}>
                <span className="tiny" style={{ display: 'block', padding: '6px 14px', fontWeight: 700, letterSpacing: 1, color: 'var(--accent-soft)' }}>FINALE</span>
                <div className="muted" style={{ padding: '10px 14px' }}>Zmagovalec 1</div>
                <div className="muted" style={{ padding: '10px 14px', borderTop: '1px solid #1c2335' }}>Zmagovalec 2</div>
              </div>
              <svg viewBox="0 0 50 40" width="50" height="40" aria-hidden="true"><path d="M0 20 H50" fill="none" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="4 4" /></svg>
              <div style={{ padding: 18, borderRadius: 16, background: 'var(--accent-bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: 'var(--accent)' }}>
                <Icon d={ICONS.trophy} size={40} stroke={1.8} /><span className="cond" style={{ fontSize: 20, color: 'var(--text)' }}>Prvak</span>
              </div>
            </div>
          ) : (
            <div className="inset" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', color: 'var(--accent)' }}>
              <Icon d={ICONS.trophy} size={44} stroke={1.8} />
              <b style={{ color: 'var(--text)' }}>Bracket se ustvari ob začetku turnirja</b>
              <span className="small muted" style={{ maxWidth: 420 }}>Ekipe se razvrstijo po Elo ratingu, pari 1. kroga pa nastanejo kot tekme.</span>
            </div>
          )}
        </section>
      </div>

      {dialog === 'edit' && (
        <Dialog title="Uredi turnir" onClose={() => setDialog(null)}>
          <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); setDialog(null) }}>
            <label className="field">Ime turnirja<input defaultValue={t.name} /></label>
            <div className="form-grid">
              <label className="field">Min. ekip<input type="number" defaultValue={t.minTeams} /></label>
              <label className="field">Maks. ekip<input type="number" defaultValue={t.maxTeams} /></label>
              <label className="field">Rok prijave<input type="date" /></label>
            </div>
            <button className="btn">Shrani</button>
          </form>
        </Dialog>
      )}
      {dialog === 'delete' && (
        <Dialog title="Izbrišem turnir?" role="alertdialog" onClose={() => setDialog(null)}>
          <p className="muted" style={{ margin: 0 }}>{t.name} in vse prijave bodo trajno izbrisani.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-ghost" onClick={() => setDialog(null)}>Prekliči</button>
            <button className="btn-danger" onClick={() => setDialog(null)}>Izbriši</button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
