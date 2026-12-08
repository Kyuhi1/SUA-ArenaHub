import { useState } from 'react'
import { GAMES, initials, type MatchStatus } from '../data/games'
import { MATCHES, eloOf } from '../data/mock'
import { Crest, GameIcon, PageHead, StatusBadge, Tabs } from '../components/ui'

type Filter = MatchStatus | 'ALL'

/** Tekme: seznam in podrobnosti izbrane tekme (termin, začetek, rezultat, spor). */
export default function MatchesPage() {
  const [filter, setFilter] = useState<Filter>('ALL')
  const [selId, setSelId] = useState(MATCHES[0].id)
  const list = MATCHES.filter((m) => filter === 'ALL' || m.status === filter)
  const m = MATCHES.find((x) => x.id === selId)!
  const g = GAMES[m.game]

  return (
    <main className="wrap">
      <PageHead title="Tekme" sub="Dogovori termin, začni tekmo in vpiši rezultat. Rating se posodobi samodejno." />

      <div className="split">
        <section aria-label="Seznam tekem" className="stack side">
          <Tabs<Filter> label="Status" value={filter} onChange={setFilter}
            items={[{ key: 'ALL', label: 'Vse' }, { key: 'SCHEDULED', label: 'Načrtovane' }, { key: 'LIVE', label: 'V živo' }, { key: 'COMPLETED', label: 'Končane' }]} />
          {list.map((x) => (
            <button key={x.id} onClick={() => setSelId(x.id)} aria-pressed={x.id === selId}
              className={`panel lift stack ${x.id === selId ? 'selected' : ''}`} style={{ padding: 14, gap: 8, color: 'var(--text)', textAlign: 'left' }}>
              <span className="row between">
                <span className="row tiny" style={{ gap: 6, fontWeight: 700, color: GAMES[x.game].fg }}><GameIcon game={x.game} size={16} />{x.tournament}</span>
                <StatusBadge status={x.status} />
              </span>
              <span className="row between" style={{ fontWeight: 700 }}>
                <span>{x.teamA}</span>
                <span className="cond" style={{ fontSize: 22 }}>{x.status === 'SCHEDULED' ? 'vs' : `${x.scoreA} : ${x.scoreB}`}</span>
                <span>{x.teamB}</span>
              </span>
              <span className="tiny muted">{x.when}</span>
            </button>
          ))}
          {list.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Ni tekem s tem statusom.</p>}
        </section>

        <section aria-labelledby="vs" className="panel vs-hero stack main" style={{ gap: 24, padding: 28 }}>
          <svg className="bg" viewBox="0 0 1000 300" preserveAspectRatio="none" style={{ height: 300 }} aria-hidden="true">
            <path d="M0 0 H470 L390 300 H0 Z" fill="#FF7A1A" fillOpacity="0.08" /><path d="M610 0 H1000 V300 H530 Z" fill="#60A5FA" fillOpacity="0.06" />
          </svg>
          <div className="row wrap-row between" style={{ position: 'relative' }}>
            <span className="row" style={{ gap: 8, fontWeight: 700, color: g.fg }}><GameIcon game={m.game} size={20} />{m.tournament} · {m.round}</span>
            <StatusBadge status={m.status} />
          </div>
          <h2 id="vs" className="sr-only">{m.teamA} proti {m.teamB}</h2>
          <div className="vs-grid">
            <div className="vs-side left">
              <span className="vs-team"><span className="cond" style={{ fontSize: 32 }}>{m.teamA}</span><span className="muted">{eloOf(m.teamA)} Elo</span></span>
              <Crest name={m.teamA} game={m.game} size={92} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <span className="cond" style={{ fontSize: 60, color: m.status === 'SCHEDULED' ? 'var(--accent)' : undefined }}>
                {m.status === 'SCHEDULED' ? 'VS' : `${m.scoreA} : ${m.scoreB}`}
              </span>
              <span className="small muted">{m.when}</span>
            </div>
            <div className="vs-side">
              <span className="crest" style={{ width: 92, height: 92, borderRadius: 24, fontSize: 38, background: 'var(--blue-bg)', border: '3px solid var(--blue)', color: 'var(--blue)' }}>{initials(m.teamB)}</span>
              <span className="vs-team"><span className="cond" style={{ fontSize: 32 }}>{m.teamB}</span><span className="muted">{eloOf(m.teamB)} Elo</span></span>
            </div>
          </div>

          {m.status === 'SCHEDULED' && (
            <div className="form-grid" style={{ position: 'relative', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              <div className="inset stack" style={{ padding: 18 }}>
                <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Termin</h3>
                <div className="row wrap-row panel" style={{ padding: 12, borderRadius: 12 }}>
                  <span style={{ flex: '1 1 160px' }}><b>{m.when}</b><br /><span className="tiny muted">Predlog nasprotnika, čaka tvojo potrditev</span></span>
                  <button className="btn btn-sm">Potrdi</button>
                </div>
                <div className="row" style={{ alignItems: 'flex-end' }}>
                  <label className="field" style={{ flexGrow: 1 }}>Predlagaj drug termin<input type="datetime-local" /></label>
                  <button className="btn-ghost btn-sm">Predlagaj</button>
                </div>
              </div>
              <div className="inset stack" style={{ padding: 18 }}>
                <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Začetek tekme</h3>
                <p className="small muted" style={{ margin: 0 }}>Ko sta obe ekipi na strežniku, kapetan začne tekmo. Ekipa, ki ne pride, lahko preda.</p>
                <button className="btn">Začni tekmo</button>
                <button className="btn-danger btn-sm">Predaja</button>
              </div>
            </div>
          )}

          {m.status === 'LIVE' && (
            <form className="inset row wrap-row" style={{ position: 'relative', padding: 20, alignItems: 'flex-end', gap: 14 }} onSubmit={(e) => e.preventDefault()}>
              <h3 className="cond" style={{ margin: 0, fontSize: 20, flex: '1 1 100%' }}>Vpiši končni rezultat</h3>
              <label className="field" style={{ flex: '1 1 140px' }}>{m.teamA}<input type="number" min={0} defaultValue={m.scoreA} /></label>
              <label className="field" style={{ flex: '1 1 140px' }}>{m.teamB}<input type="number" min={0} defaultValue={m.scoreB} /></label>
              <button className="btn">Potrdi rezultat</button>
            </form>
          )}

          {m.status === 'COMPLETED' && (
            <div className="form-grid" style={{ position: 'relative', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              <div className="inset stack" style={{ padding: 18, gap: 10 }}>
                <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Vpliv na rating</h3>
                <div className="row between"><span>{m.teamA}</span><b style={{ color: 'var(--ok)' }}>+12 Elo</b></div>
                <div className="row between"><span>{m.teamB}</span><b style={{ color: 'var(--danger)' }}>−12 Elo</b></div>
              </div>
              <form className="inset stack" style={{ padding: 18, gap: 10 }} onSubmit={(e) => e.preventDefault()}>
                <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Spor o rezultatu</h3>
                <label className="field">Razlog<textarea rows={2} placeholder="npr. napačno vpisan rezultat" /></label>
                <button className="btn-ghost btn-sm">Odpri spor</button>
              </form>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
