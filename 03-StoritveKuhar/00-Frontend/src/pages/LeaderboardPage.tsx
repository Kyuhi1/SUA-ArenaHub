import { useState } from 'react'
import { GAMES, type Game } from '../data/games'
import { ME, TEAMS } from '../data/mock'
import { Crest, GameTabs, PageHead } from '../components/ui'

const MEDAL = ['#FACC15', '#C3CADB', '#D08A4E']

/** Lestvice: stopničke, celotna lestvica in zgodovina ratinga izbrane ekipe. */
export default function LeaderboardPage() {
  const [game, setGame] = useState<Game>('CS2')
  const [selName, setSelName] = useState<string | null>(null)
  const list = TEAMS.filter((t) => t.game === game).sort((a, b) => b.elo - a.elo)
  const sel = list.find((t) => t.name === selName) ?? list[0]

  // statična zgodovina zadnjih 8 tekem (do povezave z Rating Service)
  const hist = [-62, -48, -51, -30, -34, -18, -9, 0].map((d) => sel.elo + d)
  const lo = Math.min(...hist) - 10, hi = Math.max(...hist) + 10
  const pts = hist.map((v, i) => [50 + i * 70, Math.round(160 - ((v - lo) / (hi - lo)) * 140)])

  return (
    <main className="wrap">
      <PageHead title="Lestvice" sub="Elo rating ekip po igrah. Vsaka odigrana tekma premakne lestvico.">
        <label className="sr-only" htmlFor="season">Sezona</label>
        <select id="season" className="input" style={{ fontWeight: 700 }}><option>Sezona 2026/27</option><option>Sezona 2025/26</option></select>
      </PageHead>

      <div style={{ alignSelf: 'flex-start' }}>
        <GameTabs value={game} onChange={(g) => { setGame(g as Game); setSelName(null) }} withAll={false} />
      </div>

      <section aria-label="Najboljše tri ekipe" style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: 18, alignItems: 'end' }}>
        {[1, 0, 2].map((i) => list[i]).filter(Boolean).map((t) => {
          const rank = list.indexOf(t) + 1
          return (
            <button key={t.id} onClick={() => setSelName(t.name)} className={`panel lift ${t.id === sel.id ? 'selected' : ''}`}
              style={{ padding: '24px 18px', color: 'var(--text)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 10, minHeight: rank === 1 ? 300 : 250 }}>
              <span className="cond" style={{ fontSize: 40, color: MEDAL[rank - 1] }}>#{rank}</span>
              <Crest name={t.name} game={t.game} size={rank === 1 ? 96 : 78} />
              <span className="cond" style={{ fontSize: 26 }}>{t.name}</span>
              <span className="muted">{t.elo} Elo · <b style={{ color: t.trend >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{t.trend >= 0 ? '+' : '−'}{Math.abs(t.trend)}</b></span>
            </button>
          )
        })}
      </section>

      <div className="split">
        <section aria-label="Celotna lestvica" className="panel main" style={{ padding: '8px 0', overflowX: 'auto', flexBasis: 520 }}>
          <table className="table">
            <thead><tr><th>#</th><th>EKIPA</th><th>ELO</th><th>Z / P</th><th>TREND</th></tr></thead>
            <tbody>
              {list.map((t, i) => (
                <tr key={t.id} style={{ background: t.id === sel.id ? '#1e2538' : t.name === ME.team ? '#22190f' : undefined }}>
                  <td className="cond" style={{ fontSize: 22, color: MEDAL[i] ?? 'var(--muted)' }}>{i + 1}</td>
                  <td style={{ padding: '6px 18px' }}>
                    <button onClick={() => setSelName(t.name)} className="row" style={{ border: 0, background: 'transparent', color: 'var(--text)', padding: '6px 0', fontWeight: 700 }}>
                      <Crest name={t.name} size={34} />{t.name}
                    </button>
                  </td>
                  <td style={{ fontWeight: 700 }}>{t.elo}</td>
                  <td className="muted">{t.wl}</td>
                  <td style={{ fontWeight: 700, color: t.trend >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{t.trend >= 0 ? '+' : '−'}{Math.abs(t.trend)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="hist" className="panel pad stack side" style={{ gap: 16, flexBasis: 480 }}>
          <div className="row">
            <Crest name={sel.name} game={sel.game} size={48} />
            <div><h2 id="hist" className="cond" style={{ margin: 0, fontSize: 26 }}>{sel.name}</h2><span className="small muted">Zgodovina ratinga · zadnjih 8 tekem · {GAMES[sel.game].name}</span></div>
          </div>
          <svg viewBox="0 0 560 200" width="100%" height="200" role="img" aria-label={`Rating ekipe ${sel.name} skozi zadnjih 8 tekem, trenutno ${sel.elo}`}>
            <g stroke="var(--line)" strokeWidth="1"><path d="M40 20 H550 M40 90 H550 M40 160 H550" /></g>
            <g fill="var(--muted)" fontSize="12"><text x="0" y="24">{hi}</text><text x="0" y="94">{Math.round((hi + lo) / 2)}</text><text x="0" y="164">{lo}</text></g>
            <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={pts[7][0]} cy={pts[7][1]} r="6" fill="var(--accent)" stroke="var(--panel)" strokeWidth="3" />
          </svg>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, textAlign: 'center' }}>
            <div className="inset"><div className="cond" style={{ fontSize: 28 }}>{sel.elo}</div><div className="tiny muted">trenutno</div></div>
            <div className="inset"><div className="cond" style={{ fontSize: 28 }}>{Math.max(...hist)}</div><div className="tiny muted">vrh sezone</div></div>
            <div className="inset"><div className="cond" style={{ fontSize: 28 }}>{sel.wl}</div><div className="tiny muted">zmage / porazi</div></div>
          </div>
          <details style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--text-soft)' }}>Orodja administratorja</summary>
            <div className="row wrap-row" style={{ marginTop: 12 }}>
              <button className="btn-ghost btn-sm">Nova sezona</button>
              <button className="btn-ghost btn-sm">Upad neaktivnih</button>
            </div>
          </details>
        </section>
      </div>
    </main>
  )
}
