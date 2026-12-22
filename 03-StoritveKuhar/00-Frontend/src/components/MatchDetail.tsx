import { useState, type FormEvent } from 'react'
import { api, matchScore, matchTime, useApi, useElo, type Dispute, type Match, type RatingChange } from '../api'
import { gameInfo } from '../data/games'
import { useTeams } from '../teams'
import { Crest, GameIcon, HeroBackground, Notice, OpponentCrest, StatusBadge } from './ui'

/** Pošlje dejanje na Match Service, npr. post('/start'). */
type Post = (path: string, body?: object) => void

/** Podrobnosti tekme in dejanja, ki jih dovoli njeno stanje. */
export function MatchDetail({ m, tournament, myTeam, onChange }: { m: Match; tournament: string; myTeam?: string; onChange: () => void }) {
  const { nameOf } = useTeams()
  const { eloOf, reload: reloadElo } = useElo(m.game)
  const [team, setTeam] = useState(myTeam ?? m.team_a_id)   // ekipa, v imenu katere igralec deluje
  const [error, setError] = useState<string>()
  const disputes = useApi<Dispute[]>(`/matches/${m.id}/disputes`)
  const openDispute = disputes.data?.find((d) => d.status === 'OPEN')
  const a = nameOf(m.team_a_id)
  const b = nameOf(m.team_b_id)

  // vsako dejanje: POST na Match Service, nato osvežitev tekme in sporov
  async function post(path: string, body: object = {}) {
    setError(undefined)
    try {
      await api(`/matches/${m.id}${path}`, 'POST', body)
      onChange()
      disputes.reload()
      reloadElo()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section aria-labelledby="vs" className="panel vs-hero stack main" style={{ gap: 24, padding: 28 }}>
      <HeroBackground blue height={300} />
      <div className="row wrap-row between" style={{ position: 'relative' }}>
        <span className="row" style={{ gap: 8, fontWeight: 700, color: gameInfo(m.game).fg }}><GameIcon game={m.game} size={20} />{tournament} · {m.round}. krog</span>
        <StatusBadge status={m.status} />
      </div>
      <h2 id="vs" className="sr-only">{a} proti {b}</h2>
      <div className="vs-grid">
        <div className="vs-side left">
          <span className="vs-team"><span className="cond" style={{ fontSize: 32 }}>{a}</span><span className="muted">{eloOf(m.team_a_id)} Elo</span></span>
          <Crest name={a} game={m.game} size={92} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span className="cond" style={{ fontSize: 60, whiteSpace: 'nowrap', color: m.score_a === null ? 'var(--accent)' : undefined }}>{matchScore(m)}</span>
          <span className="small muted">{matchTime(m)}</span>
        </div>
        <div className="vs-side">
          <OpponentCrest name={b} size={92} />
          <span className="vs-team"><span className="cond" style={{ fontSize: 32 }}>{b}</span><span className="muted">{eloOf(m.team_b_id)} Elo</span></span>
        </div>
      </div>

      {m.status !== 'COMPLETED' && (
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
          <Schedule m={m} team={team} post={post} />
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
          <ResultForm m={m} team={team} post={post} />
          <DisputeForm team={team} post={post} />
        </div>
      )}
      {m.status === 'DISPUTED' && openDispute && <ResolveForm m={m} dispute={openDispute} post={post} />}
      {m.status === 'COMPLETED' && (
        <div className="inset stack" style={{ position: 'relative', padding: 18, gap: 10 }}>
          <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Vpliv na rating</h3>
          <RatingImpact matchId={m.id} teamId={m.team_a_id} />
          <RatingImpact matchId={m.id} teamId={m.team_b_id} />
        </div>
      )}

      {disputes.data && disputes.data.length > 0 && (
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

/** Predlog in potrditev termina. */
function Schedule({ m, team, post }: { m: Match; team: string; post: Post }) {
  const { nameOf } = useTeams()
  const mine = m.proposed_by_team_id === team

  function propose(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const at = String(new FormData(e.currentTarget).get('at'))
    post('/schedule/propose', { team_id: team, proposed_at: new Date(at).toISOString() })
  }

  return (
    <div className="inset stack" style={{ padding: 18 }}>
      <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Termin</h3>
      {m.status === 'READY' && <b>Dogovorjen: {matchTime(m)}</b>}
      {m.proposed_at && (
        <div className="row wrap-row panel" style={{ padding: 12, borderRadius: 12 }}>
          <span style={{ flex: '1 1 160px' }}><b>{new Date(m.proposed_at).toLocaleString('sl-SI')}</b><br />
            <span className="tiny muted">Predlog ekipe {nameOf(m.proposed_by_team_id)}{mine && ', čaka nasprotnika'}</span></span>
          {!mine && <button className="btn btn-sm" onClick={() => post('/schedule/confirm', { team_id: team })}>Potrdi</button>}
        </div>
      )}
      {m.status === 'SCHEDULED' && (
        <form className="row wrap-row" style={{ alignItems: 'flex-end' }} onSubmit={propose}>
          <label className="field" style={{ flex: '1 1 180px' }}>Predlagaj termin<input name="at" type="datetime-local" required /></label>
          <button className="btn-ghost btn-sm">Predlagaj</button>
        </form>
      )}
    </div>
  )
}

/** Vpis rezultata; tekma se konča, ko ekipi vpišeta enakega. */
function ResultForm({ m, team, post }: { m: Match; team: string; post: Post }) {
  const { nameOf } = useTeams()
  const reports = [{ id: m.team_a_id, score: m.report_a }, { id: m.team_b_id, score: m.report_b }]

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    post('/results', { team_id: team, score_a: Number(f.get('a')), score_b: Number(f.get('b')) })
  }

  return (
    <form className="inset row wrap-row" style={{ padding: 20, alignItems: 'flex-end', gap: 14 }} onSubmit={submit}>
      <h3 className="cond" style={{ margin: 0, fontSize: 20, flex: '1 1 100%' }}>Vpiši končni rezultat</h3>
      <span className="tiny muted" style={{ flex: '1 1 100%' }}>Obe ekipi vpišeta rezultat; če se ujemata, je tekma končana, sicer se odpre spor.</span>
      {reports.map(({ id, score }) => score && (
        <span key={id} className="small" style={{ flex: '1 1 100%' }}>{nameOf(id)} je vpisala <b>{score.score_a} : {score.score_b}</b>{id === team && ', čaka nasprotnika'}</span>
      ))}
      <label className="field" style={{ flex: '1 1 120px' }}>{nameOf(m.team_a_id)}<input name="a" type="number" min={0} required /></label>
      <label className="field" style={{ flex: '1 1 120px' }}>{nameOf(m.team_b_id)}<input name="b" type="number" min={0} required /></label>
      <button className="btn">Potrdi rezultat</button>
    </form>
  )
}

/** Odprtje spora z razlogom in povezavo do dokaza. */
function DisputeForm({ team, post }: { team: string; post: Post }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    post('/disputes', { team_id: team, reason: f.get('reason'), evidence_url: f.get('url') || null })
  }

  return (
    <form className="inset stack" style={{ padding: 18, gap: 10 }} onSubmit={submit}>
      <h3 className="cond" style={{ margin: 0, fontSize: 20 }}>Spor o tekmi</h3>
      <label className="field">Razlog<textarea name="reason" rows={2} required placeholder="npr. napačno vpisan rezultat" /></label>
      <label className="field">Dokaz (povezava)<input name="url" type="url" placeholder="https://…" /></label>
      <button className="btn-ghost btn-sm">Odpri spor</button>
    </form>
  )
}

/** Organizator spor razreši z rezultatom ali ponovitvijo tekme. */
function ResolveForm({ m, dispute, post }: { m: Match; dispute: Dispute; post: Post }) {
  const { nameOf } = useTeams()
  const path = `/disputes/${dispute.id}/resolve`

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    post(path, { score_a: Number(f.get('a')), score_b: Number(f.get('b')) })
  }

  return (
    <form className="inset row wrap-row" style={{ position: 'relative', padding: 20, alignItems: 'flex-end', gap: 14 }} onSubmit={submit}>
      <h3 className="cond" style={{ margin: 0, fontSize: 20, flex: '1 1 100%' }}>Razreši spor (organizator)</h3>
      <label className="field" style={{ flex: '1 1 120px' }}>{nameOf(m.team_a_id)}<input name="a" type="number" min={0} /></label>
      <label className="field" style={{ flex: '1 1 120px' }}>{nameOf(m.team_b_id)}<input name="b" type="number" min={0} /></label>
      <button className="btn">Določi rezultat</button>
      <button type="button" className="btn-ghost" onClick={() => post(path, { rematch: true })}>Ponovi tekmo</button>
    </form>
  )
}

/** Sprememba ratinga ekipe zaradi tekme (Rating Service). */
function RatingImpact({ matchId, teamId }: { matchId: string; teamId: string }) {
  const { nameOf } = useTeams()
  const history = useApi<RatingChange[]>(`/ratings/TEAM/${teamId}/history`)
  const change = history.data?.find((x) => x.match_id === matchId)

  let text = 'ni podatka'
  let color = 'var(--muted)'
  if (change) {
    const delta = change.new_rating - change.old_rating
    text = delta >= 0 ? `+${delta} Elo` : `−${-delta} Elo`
    color = delta >= 0 ? 'var(--ok)' : 'var(--danger)'
  }
  return <div className="row between"><span>{nameOf(teamId)}</span><b style={{ color }}>{text}</b></div>
}
