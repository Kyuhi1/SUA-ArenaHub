import { useState } from 'react'
import { api, useApi, type LeaderboardEntry, type RatingChange, type Season } from '../api'
import { GAMES, type Game } from '../data/games'
import { useTeams } from '../teams'
import { Crest, GameTabs, Notice, PageHead } from '../components/ui'

const MEDAL = ['#FACC15', '#C3CADB', '#D08A4E']

/** Lestvice: stopničke, celotna lestvica in zgodovina ratinga izbrane ekipe. */
export default function LeaderboardPage() {
  const [game, setGame] = useState<Game>('CS2')
  const [selId, setSelId] = useState<string | null>(null)
  const [season, setSeason] = useState('')
  const [adminMsg, setAdminMsg] = useState<string>()
  const { nameOf, mine } = useTeams()
  const seasons = useApi<Season[]>(`/seasons?game=${encodeURIComponent(game)}`)
  const board = useApi<LeaderboardEntry[]>(`/leaderboards?game=${encodeURIComponent(game)}${season && `&season_id=${season}`}`)
  const list = board.data ?? []
  const sel = list.find((t) => t.entity_id === selId) ?? list[0]
  const history = useApi<RatingChange[]>(sel ? `/ratings/TEAM/${sel.entity_id}/history` : null)
  const myIds = new Set(mine.map((t) => t.id))

  // zadnjih 8 sprememb ratinga izbrane ekipe (Rating Service)
  const hist = (history.data ?? []).slice(-8).map((h) => h.new_rating)
  const lo = Math.min(...hist) - 10, hi = Math.max(...hist) + 10
  const pts = hist.map((v, i) => [50 + i * 70, Math.round(160 - ((v - lo) / (hi - lo)) * 140)])

  async function admin(path: string, body?: object) {
    try {
      await api(path, 'POST', body)
      setAdminMsg('Izvedeno.')
      seasons.reload(); board.reload(); history.reload()
    } catch (e) {
      setAdminMsg((e as Error).message)
    }
  }

  return (
    <main className="wrap">
      <PageHead title="Lestvice" sub="Elo rating ekip po igrah. Vsaka odigrana tekma premakne lestvico.">
        <label className="sr-only" htmlFor="season">Sezona</label>
        <select id="season" className="input" style={{ fontWeight: 700 }} value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="">Vse sezone</option>
          {seasons.data?.map((x) => <option key={x.id} value={x.id}>{x.name}{x.status === 'ACTIVE' ? ' (aktivna)' : ''}</option>)}
        </select>
      </PageHead>

      <div style={{ alignSelf: 'flex-start' }}>
        <GameTabs value={game} onChange={(g) => { setGame(g as Game); setSelId(null); setSeason('') }} withAll={false} />
      </div>
      <Notice error={board.error} loading={board.loading} />
      {board.data && list.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Za to igro še ni ratingov.</p>}

      <section aria-label="Najboljše tri ekipe" style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: 18, alignItems: 'end' }}>
        {[1, 0, 2].map((i) => list[i]).filter(Boolean).map((t) => {
          const rank = t.rank
          return (
            <button key={t.entity_id} onClick={() => setSelId(t.entity_id)} className={`panel lift ${t.entity_id === sel?.entity_id ? 'selected' : ''}`}
              style={{ padding: '24px 18px', color: 'var(--text)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 10, minHeight: rank === 1 ? 300 : 250 }}>
              <span className="cond" style={{ fontSize: 40, color: MEDAL[rank - 1] }}>#{rank}</span>
              <Crest name={nameOf(t.entity_id)} game={t.game} size={rank === 1 ? 96 : 78} />
              <span className="cond" style={{ fontSize: 26 }}>{nameOf(t.entity_id)}</span>
              <span className="muted">{t.rating} Elo · {t.wins} / {t.losses}</span>
            </button>
          )
        })}
      </section>

      <div className="split">
        <section aria-label="Celotna lestvica" className="panel main" style={{ padding: '8px 0', overflowX: 'auto', flexBasis: 520 }}>
          <table className="table">
            <thead><tr><th>#</th><th>EKIPA</th><th>ELO</th><th>Z / P</th></tr></thead>
            <tbody>
              {list.map((t) => (
                <tr key={t.entity_id} style={{ background: t.entity_id === sel?.entity_id ? '#1e2538' : myIds.has(t.entity_id) ? '#22190f' : undefined }}>
                  <td className="cond" style={{ fontSize: 22, color: MEDAL[t.rank - 1] ?? 'var(--muted)' }}>{t.rank}</td>
                  <td style={{ padding: '6px 18px' }}>
                    <button onClick={() => setSelId(t.entity_id)} className="row" style={{ border: 0, background: 'transparent', color: 'var(--text)', padding: '6px 0', fontWeight: 700 }}>
                      <Crest name={nameOf(t.entity_id)} size={34} />{nameOf(t.entity_id)}{t.provisional && <span className="tiny muted">(začasno)</span>}
                    </button>
                  </td>
                  <td style={{ fontWeight: 700 }}>{t.rating}</td>
                  <td className="muted">{t.wins} / {t.losses}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {sel && <section aria-labelledby="hist" className="panel pad stack side" style={{ gap: 16, flexBasis: 480 }}>
          <div className="row">
            <Crest name={nameOf(sel.entity_id)} game={sel.game} size={48} />
            <div><h2 id="hist" className="cond" style={{ margin: 0, fontSize: 26 }}>{nameOf(sel.entity_id)}</h2><span className="small muted">Zgodovina ratinga · zadnjih {hist.length} tekem · {GAMES[game].name}</span></div>
          </div>
          {hist.length > 0 && <svg viewBox="0 0 560 200" width="100%" height="200" role="img" aria-label={`Rating ekipe ${nameOf(sel.entity_id)} skozi zadnjih ${hist.length} tekem, trenutno ${sel.rating}`}>
            <g stroke="var(--line)" strokeWidth="1"><path d="M40 20 H550 M40 90 H550 M40 160 H550" /></g>
            <g fill="var(--muted)" fontSize="12"><text x="0" y="24">{hi}</text><text x="0" y="94">{Math.round((hi + lo) / 2)}</text><text x="0" y="164">{lo}</text></g>
            <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="6" fill="var(--accent)" stroke="var(--panel)" strokeWidth="3" />
          </svg>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, textAlign: 'center' }}>
            <div className="inset"><div className="cond" style={{ fontSize: 28 }}>{sel.rating}</div><div className="tiny muted">trenutno</div></div>
            <div className="inset"><div className="cond" style={{ fontSize: 28 }}>{hist.length ? Math.max(...hist) : '–'}</div><div className="tiny muted">vrh sezone</div></div>
            <div className="inset"><div className="cond" style={{ fontSize: 28 }}>{sel.wins} / {sel.losses}</div><div className="tiny muted">zmage / porazi</div></div>
          </div>
          <details style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--text-soft)' }}>Orodja administratorja</summary>
            <form className="row wrap-row" style={{ marginTop: 12, alignItems: 'flex-end' }}
              onSubmit={(e) => { e.preventDefault(); admin('/seasons', { name: new FormData(e.currentTarget).get('name'), game }) }}>
              <label className="field" style={{ flex: '1 1 160px' }}>Ime nove sezone<input name="name" required placeholder="npr. Season 2" /></label>
              <button className="btn-ghost btn-sm">Nova sezona</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => admin(`/ratings/decay?game=${encodeURIComponent(game)}`)}>Upad neaktivnih</button>
            </form>
            {adminMsg && <p className="small muted" style={{ margin: '8px 0 0' }}>{adminMsg}</p>}
          </details>
        </section>}
      </div>
    </main>
  )
}
