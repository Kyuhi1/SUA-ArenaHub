import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, date, tournamentForm, useApi, useElo, type BracketMatch, type Registration, type Tournament } from '../api'
import { ICONS, gameInfo } from '../data/games'
import { useTeams } from '../teams'
import { Bracket } from '../components/Bracket'
import { TournamentFields } from '../components/TournamentFields'
import { Crest, Dialog, Icon, Notice, StatusBadge } from '../components/ui'

/** Podrobnosti turnirja: dejanja organizatorja, prijavljene ekipe in bracket. */
export default function TournamentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { teams, mine, nameOf } = useTeams()
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [actionError, setActionError] = useState<string>()

  const tournament = useApi<Tournament>(`/tournaments/${id}`)
  const regs = useApi<Registration[]>(`/tournaments/${id}/registrations`)
  const t = tournament.data
  const started = t?.status === 'IN_PROGRESS' || t?.status === 'FINISHED'
  const bracket = useApi<BracketMatch[]>(started ? `/tournaments/${id}/bracket` : null)
  const eloOf = useElo(t?.game)

  if (!t) return <main className="wrap"><Link to="/turnirji" className="link-back">← Vsi turnirji</Link><Notice error={tournament.error} loading /></main>

  const g = gameInfo(t.game)
  const list = regs.data ?? []
  // tekme, ki jih ob izpadu Match Service ni bilo mogoče ustvariti
  const missingMatches = bracket.data?.some((m) => m.teamBId && !m.matchId)
  const registered = new Set(list.map((r) => r.teamId))
  const candidates = teams.filter((x) => x.game === t.game && !registered.has(x.id))
  const myIds = new Set(mine.map((m) => m.id))

  // vsako dejanje: klic storitve, nato osvežitev podatkov ali prikaz napake
  async function run(action: () => Promise<unknown>) {
    setActionError(undefined)
    try {
      await action()
      tournament.reload(); regs.reload(); bracket.reload()
    } catch (e) {
      setActionError((e as Error).message)
    }
  }
  const start = () => run(() => api(`/tournaments/${id}/start`, 'POST'))
  const setStatus = (status: string) => run(() => api(`/tournaments/${id}/status`, 'PUT', { status }))

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = { ...tournamentForm(e.currentTarget), game: t!.game }
    setDialog(null)
    await run(() => api(`/tournaments/${id}`, 'PUT', body))
  }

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
            <span><span className="muted">Ekipe </span><b>{list.length} / {t.maxTeams}</b></span>
            <span><span className="muted">Min. </span><b>{t.minTeams}</b></span>
            <span><span className="muted">Rok prijave </span><b>{date(t.registrationDeadline)}</b></span>
          </div>
        </div>
        <div className="row wrap-row" style={{ position: 'relative', justifyContent: 'flex-end' }}>
          {t.status === 'DRAFT' && <><button className="btn-ghost" onClick={() => setDialog('edit')}>Uredi</button><button className="btn" onClick={() => setStatus('REGISTRATION')}>Odpri prijave</button></>}
          {t.status === 'REGISTRATION' && <><button className="btn-ghost" onClick={() => setStatus('CANCELLED')}>Prekliči turnir</button><button className="btn" onClick={start}>Začni turnir</button></>}
          {(t.status === 'DRAFT' || t.status === 'CANCELLED') && <button className="btn-danger" onClick={() => setDialog('delete')}>Izbriši</button>}
          {missingMatches && <button className="btn" onClick={start}>Ustvari manjkajoče tekme</button>}
          {t.status === 'IN_PROGRESS' && <span className="badge" style={{ background: '#3A1414', color: 'var(--live)' }}>Turnir poteka</span>}
        </div>
      </section>
      <Notice error={actionError} />

      <div className="split">
        <section aria-labelledby="regs" className="panel pad stack side">
          <h2 id="regs" className="cond h2">Prijavljene ekipe</h2>
          <Notice error={regs.error} loading={regs.loading} />
          {[...list].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99)).map((r) => (
            <div key={r.teamId} className="row inset" style={{ padding: '10px 12px', background: myIds.has(r.teamId) ? 'var(--accent-bg)' : undefined }}>
              <span className="cond" style={{ width: 26, fontSize: 22, color: 'var(--accent)' }}>{r.seed ?? '–'}</span>
              <Crest name={nameOf(r.teamId)} size={40} />
              <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                <b>{nameOf(r.teamId)}</b><span className="tiny muted">{eloOf(r.teamId) ?? '–'} Elo</span>
              </span>
              {t.status === 'REGISTRATION' && <button className="btn-ghost btn-sm" aria-label={`Odjavi ${nameOf(r.teamId)}`}
                onClick={() => run(() => api(`/tournaments/${id}/registrations/${r.teamId}`, 'DELETE'))}>Odjavi</button>}
            </div>
          ))}
          {regs.data && list.length === 0 && <p className="muted" style={{ margin: 0 }}>Še nobena ekipa. {t.status === 'DRAFT' && 'Odpri prijave, da se ekipe lahko prijavijo.'}</p>}
          {t.status === 'REGISTRATION' && candidates.length > 0 && (
            <div className="stack" style={{ paddingTop: 12, borderTop: '1px solid var(--line)', gap: 10 }}>
              <span className="field">Prijavi ekipo</span>
              <div className="row wrap-row" style={{ gap: 8 }}>
                {candidates.map((c) => <button key={c.id} className="btn-ghost btn-sm"
                  onClick={() => run(() => api(`/tournaments/${id}/registrations`, 'POST', { teamId: c.id }))}>+ {c.name}</button>)}
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="bracket" className="panel pad stack main" style={{ gap: 16 }}>
          <h2 id="bracket" className="cond h2">Bracket</h2>
          <Notice error={bracket.error} />
          {bracket.data?.length ? <Bracket matches={bracket.data} /> : (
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
          <form className="stack" style={{ gap: 14 }} onSubmit={save}>
            <TournamentFields t={t} />
            <button className="btn">Shrani</button>
          </form>
        </Dialog>
      )}
      {dialog === 'delete' && (
        <Dialog title="Izbrišem turnir?" role="alertdialog" onClose={() => setDialog(null)}>
          <p className="muted" style={{ margin: 0 }}>{t.name} in vse prijave bodo trajno izbrisani.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-ghost" onClick={() => setDialog(null)}>Prekliči</button>
            <button className="btn-danger" onClick={() => api(`/tournaments/${id}`, 'DELETE').then(() => navigate('/turnirji'), (e: Error) => { setDialog(null); setActionError(e.message) })}>Izbriši</button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
