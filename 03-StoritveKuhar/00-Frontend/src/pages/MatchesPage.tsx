import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { api, useApi, useElo, type Dispute, type Match, type RatingChange, type Tournament } from '../api'
import { gameInfo, initials } from '../data/games'
import { useTeams } from '../teams'
import { Crest, GameIcon, Notice, PageHead, StatusBadge, Tabs } from '../components/ui'

type Filter = 'ALL' | 'UPCOMING' | 'PLAYING' | 'COMPLETED' | 'DISPUTED'
const GROUPS: Record<Filter, string[]> = {
  ALL: [], UPCOMING: ['SCHEDULED', 'READY'], PLAYING: ['IN_PROGRESS', 'AWAITING_CONFIRMATION'], COMPLETED: ['COMPLETED'], DISPUTED: ['DISPUTED'],
}

const when = (m: Match) =>
  m.completed_at ? `Končano ${new Date(m.completed_at).toLocaleString('sl-SI')}`
    : m.scheduled_at ? new Date(m.scheduled_at).toLocaleString('sl-SI')
      : 'Termin še ni dogovorjen'
const score = (m: Match) => (m.score_a === null ? 'vs' : `${m.score_a} : ${m.score_b}`)

/** Tekme: seznam in podrobnosti izbrane tekme (termin, začetek, rezultat, spor). */
export default function MatchesPage() {
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<Filter>('ALL')
  const { nameOf, mine } = useTeams()
  const matches = useApi<Match[]>('/matches')
  const tournaments = useApi<Tournament[]>('/tournaments')
  const tName = (id: string) => tournaments.data?.find((t) => t.id === id)?.name ?? 'Turnir'

  const all = matches.data ?? []
  const list = all.filter((m) => filter === 'ALL' || GROUPS[filter].includes(m.status))
  const m = all.find((x) => x.id === params.get('id')) ?? list[0]

  return (
    <main className="wrap">
      <PageHead title="Tekme" sub="Dogovori termin, začni tekmo in vpiši rezultat. Rating se posodobi samodejno." />
      <Notice error={matches.error} loading={matches.loading} />

      <div className="split">
        <section aria-label="Seznam tekem" className="stack side">
          <Tabs<Filter> label="Status" value={filter} onChange={setFilter}
            items={[{ key: 'ALL', label: 'Vse' }, { key: 'UPCOMING', label: 'Načrtovane' }, { key: 'PLAYING', label: 'V teku' }, { key: 'COMPLETED', label: 'Končane' }, { key: 'DISPUTED', label: 'Spori' }]} />
          {list.map((x) => (
            <button key={x.id} onClick={() => setParams({ id: x.id })} aria-pressed={x.id === m?.id}
              className={`panel lift stack ${x.id === m?.id ? 'selected' : ''}`} style={{ padding: 14, gap: 8, color: 'var(--text)', textAlign: 'left' }}>
              <span className="row between">
                <span className="row tiny" style={{ gap: 6, fontWeight: 700, color: gameInfo(x.game).fg }}><GameIcon game={x.game} size={16} />{tName(x.tournament_id)}</span>
                <StatusBadge status={x.status} />
              </span>
              <span className="row between" style={{ fontWeight: 700 }}>
                <span>{nameOf(x.team_a_id)}</span>
                <span className="cond" style={{ fontSize: 22 }}>{score(x)}</span>
                <span>{nameOf(x.team_b_id)}</span>
              </span>
              <span className="tiny muted">{x.round}. krog · {when(x)}</span>
            </button>
          ))}
          {matches.data && list.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Ni tekem s tem statusom.</p>}
        </section>

        {m && <MatchDetail key={m.id} m={m} tournament={tName(m.tournament_id)} myTeam={mine.find((t) => t.id === m.team_a_id || t.id === m.team_b_id)?.id} onChange={matches.reload} />}
      </div>
    </main>
  )
}

function MatchDetail({ m, tournament, myTeam, onChange }: { m: Match; tournament: string; myTeam?: string; onChange: () => void }) {
  const { nameOf } = useTeams()
  const g = gameInfo(m.game)
  const eloOf = useElo(m.game)
  const [team, setTeam] = useState(myTeam ?? m.team_a_id)   // ekipa, v imenu katere igralec deluje
  const [error, setError] = useState<string>()
  const disputes = useApi<Dispute[]>(`/matches/${m.id}/disputes`)
  const done = m.status === 'COMPLETED'
  const histA = useApi<RatingChange[]>(done ? `/ratings/TEAM/${m.team_a_id}/history` : null)
  const histB = useApi<RatingChange[]>(done ? `/ratings/TEAM/${m.team_b_id}/history` : null)
  const delta = (h?: RatingChange[]) => { const c = h?.find((x) => x.match_id === m.id); return c && c.new_rating - c.old_rating }
  const a = nameOf(m.team_a_id), b = nameOf(m.team_b_id)

  // vsako dejanje: POST na Match Service, nato osvežitev tekme in sporov
  async function post(path: string, body: object = {}) {
    setError(undefined)
    try {
      await api(`/matches/${m.id}${path}`, 'POST', body)
      onChange(); disputes.reload(); eloOf.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const form = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return new FormData(e.currentTarget) }

  return (
    <section aria-labelledby="vs" className="panel vs-hero stack main" style={{ gap: 24, padding: 28 }}>
      <svg className="bg" viewBox="0 0 1000 300" preserveAspectRatio="none" style={{ height: 300 }} aria-hidden="true">
        <path d="M0 0 H470 L390 300 H0 Z" fill="#FF7A1A" fillOpacity="0.08" /><path d="M610 0 H1000 V300 H530 Z" fill="#60A5FA" fillOpacity="0.06" />
      </svg>
      <div className="row wrap-row between" style={{ position: 'relative' }}>
        <span className="row" style={{ gap: 8, fontWeight: 700, color: g.fg }}><GameIcon game={m.game} size={20} />{tournament} · {m.round}. krog</span>
        <StatusBadge status={m.status} />
      </div>
      <h2 id="vs" className="sr-only">{a} proti {b}</h2>
      <div className="vs-grid">
        <div className="vs-side left">
          <span className="vs-team"><span className="cond" style={{ fontSize: 32 }}>{a}</span><span className="muted">{eloOf(m.team_a_id) ?? '–'} Elo</span></span>
          <Crest name={a} game={m.game} size={92} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span className="cond" style={{ fontSize: 60, color: m.score_a === null ? 'var(--accent)' : undefined }}>{score(m).toUpperCase()}</span>
          <span className="small muted">{when(m)}</span>
        </div>
        <div className="vs-side">
          <span className="crest" style={{ width: 92, height: 92, borderRadius: 24, fontSize: 38, background: 'var(--blue-bg)', border: '3px solid var(--blue)', color: 'var(--blue)' }}>{initials(b)}</span>
          <span className="vs-team"><span className="cond" style={{ fontSize: 32 }}>{b}</span><span className="muted">{eloOf(m.team_b_id) ?? '–'} Elo</span></span>
        </div>
      </div>

      {!done && (
        <label className="field row" style={{ position: 'relative', flexDirection: 'row', alignItems: 'center' }}>
          Nastopam za
          <select className="input" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value={m.team_a_id}>{a}</option><option value={m.team_b_id}>{b}</option>
          </select>
        </label>
      )}
      <div style={{ position: 'relative' }}><Notice error={error} /></div>

      {(m.status === 'SCHEDULED' || m.status === 'READY') && (
        <div className="form-grid" style={{ position: 'relative', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <div className="inset stack" style={{ padding: 18 }}>
            <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Termin</h3>
            {m.status === 'READY' && <b>Dogovorjen: {when(m)}</b>}
            {m.proposed_at && (
              <div className="row wrap-row panel" style={{ padding: 12, borderRadius: 12 }}>
                <span style={{ flex: '1 1 160px' }}><b>{new Date(m.proposed_at).toLocaleString('sl-SI')}</b><br />
                  <span className="tiny muted">Predlog ekipe {nameOf(m.proposed_by_team_id)}{m.proposed_by_team_id === team ? ', čaka nasprotnika' : ''}</span></span>
                {m.proposed_by_team_id !== team && <button className="btn btn-sm" onClick={() => post('/schedule/confirm', { team_id: team })}>Potrdi</button>}
              </div>
            )}
            {m.status === 'SCHEDULED' && (
              <form className="row wrap-row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => post('/schedule/propose', { team_id: team, proposed_at: new Date(String(form(e).get('at'))).toISOString() })}>
                <label className="field" style={{ flex: '1 1 180px' }}>Predlagaj termin<input name="at" type="datetime-local" required /></label>
                <button className="btn-ghost btn-sm">Predlagaj</button>
              </form>
            )}
          </div>
          <div className="inset stack" style={{ padding: 18 }}>
            <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Začetek tekme</h3>
            <p className="small muted" style={{ margin: 0 }}>Tekmo lahko začneš, ko obe ekipi potrdita termin. Ekipa, ki ne pride, lahko preda.</p>
            <button className="btn" disabled={m.status !== 'READY'} onClick={() => post('/start')}>Začni tekmo</button>
            <button className="btn-danger btn-sm" onClick={() => post('/forfeit', { team_id: team })}>Predaja ({nameOf(team)})</button>
          </div>
        </div>
      )}

      {(m.status === 'IN_PROGRESS' || m.status === 'AWAITING_CONFIRMATION') && (
        <div className="form-grid" style={{ position: 'relative', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <form className="inset row wrap-row" style={{ padding: 20, alignItems: 'flex-end', gap: 14 }}
            onSubmit={(e) => { const f = form(e); post('/results', { team_id: team, score_a: Number(f.get('a')), score_b: Number(f.get('b')) }) }}>
            <h3 className="cond" style={{ margin: 0, fontSize: 20, flex: '1 1 100%' }}>Vpiši končni rezultat</h3>
            <span className="tiny muted" style={{ flex: '1 1 100%' }}>Obe ekipi vpišeta rezultat; če se ujemata, je tekma končana, sicer se odpre spor.</span>
            {([[m.team_a_id, m.report_a], [m.team_b_id, m.report_b]] as const).map(([id, r]) => r && (
              <span key={id} className="small" style={{ flex: '1 1 100%' }}>{nameOf(id)} je vpisala <b>{r.score_a} : {r.score_b}</b>{id === team ? ', čaka nasprotnika' : ''}</span>
            ))}
            <label className="field" style={{ flex: '1 1 120px' }}>{a}<input name="a" type="number" min={0} required /></label>
            <label className="field" style={{ flex: '1 1 120px' }}>{b}<input name="b" type="number" min={0} required /></label>
            <button className="btn">Potrdi rezultat</button>
          </form>
          <form className="inset stack" style={{ padding: 18, gap: 10 }}
            onSubmit={(e) => { const f = form(e); post('/disputes', { team_id: team, reason: f.get('reason'), evidence_url: f.get('url') || null }) }}>
            <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Spor o tekmi</h3>
            <label className="field">Razlog<textarea name="reason" rows={2} required placeholder="npr. napačno vpisan rezultat" /></label>
            <label className="field">Dokaz (povezava)<input name="url" type="url" placeholder="https://…" /></label>
            <button className="btn-ghost btn-sm">Odpri spor</button>
          </form>
        </div>
      )}

      {m.status === 'DISPUTED' && (
        <form className="inset row wrap-row" style={{ position: 'relative', padding: 20, alignItems: 'flex-end', gap: 14 }}
          onSubmit={(e) => {
            const f = form(e), open = disputes.data?.find((d) => d.status === 'OPEN')
            const rematch = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'rematch'
            if (open) post(`/disputes/${open.id}/resolve`, rematch ? { rematch } : { score_a: Number(f.get('a')), score_b: Number(f.get('b')) })
          }}>
          <h3 className="cond" style={{ margin: 0, fontSize: 20, flex: '1 1 100%' }}>Razreši spor (organizator)</h3>
          <label className="field" style={{ flex: '1 1 120px' }}>{a}<input name="a" type="number" min={0} /></label>
          <label className="field" style={{ flex: '1 1 120px' }}>{b}<input name="b" type="number" min={0} /></label>
          <button className="btn">Določi rezultat</button>
          <button className="btn-ghost" value="rematch">Ponovi tekmo</button>
        </form>
      )}

      {done && (
        <div className="inset stack" style={{ position: 'relative', padding: 18, gap: 10 }}>
          <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Vpliv na rating</h3>
          {[[a, delta(histA.data)], [b, delta(histB.data)]].map(([n, d]) => (
            <div key={String(n)} className="row between"><span>{n}</span>
              <b style={{ color: d === undefined ? 'var(--muted)' : Number(d) >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
                {d === undefined ? 'ni podatka' : `${Number(d) >= 0 ? '+' : '−'}${Math.abs(Number(d))} Elo`}</b>
            </div>
          ))}
        </div>
      )}

      {!!disputes.data?.length && (
        <div className="stack" style={{ position: 'relative', gap: 8 }}>
          <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Spori</h3>
          {disputes.data.map((d) => (
            <div key={d.id} className="inset small"><StatusBadge status={d.status === 'OPEN' ? 'DISPUTED' : 'COMPLETED'} /> <b>{nameOf(d.opened_by_team_id)}</b>: {d.reason}{d.resolution && <span className="muted"> → {d.resolution}</span>}</div>
          ))}
        </div>
      )}
    </section>
  )
}
