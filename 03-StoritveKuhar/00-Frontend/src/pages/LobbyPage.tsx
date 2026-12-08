import { useState } from 'react'
import { Link } from 'react-router'
import { api, date, useApi, useElo, type BracketMatch, type Match, type Tournament } from '../api'
import { gameInfo, initials, type Game } from '../data/games'
import { useTeams } from '../teams'
import { Bracket } from '../components/Bracket'
import { GameTabs, Icon, Notice, StatusBadge } from '../components/ui'

/** Lobby: naslednja tekma igralca, odprti turnirji in bracket turnirja v teku. */
export default function LobbyPage() {
  const [game, setGame] = useState<Game | 'ALL'>('ALL')
  const [joined, setJoined] = useState<Record<string, string>>({})   // turnir → sporočilo po prijavi
  const { mine, nameOf } = useTeams()
  const tournaments = useApi<Tournament[]>('/tournaments')
  const matches = useApi<Match[]>('/matches')

  const myIds = new Set(mine.map((t) => t.id))
  const next = matches.data?.find((m) => m.status !== 'COMPLETED' && (myIds.has(m.team_a_id) || myIds.has(m.team_b_id)))
  const open = (tournaments.data ?? []).filter((t) => t.status === 'REGISTRATION' && (game === 'ALL' || t.game === game))
  const live = tournaments.data?.find((t) => t.status === 'IN_PROGRESS')
  const bracket = useApi<BracketMatch[]>(live ? `/tournaments/${live.id}/bracket` : null)
  const eloOf = useElo(next?.game)

  // prijava moje ekipe (Tournament Service preveri ekipo pri Team Service)
  async function join(t: Tournament, teamId: string) {
    try {
      await api(`/tournaments/${t.id}/registrations`, 'POST', { teamId })
      setJoined((j) => ({ ...j, [t.id]: 'Prijavljeni ✓' }))
    } catch (e) {
      setJoined((j) => ({ ...j, [t.id]: (e as Error).message }))
    }
  }

  return (
    <main className="wrap">
      <Notice error={tournaments.error ?? matches.error} />
      <section aria-label="Tvoja naslednja tekma" className="panel vs-hero">
        <svg className="bg" viewBox="0 0 1200 360" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 H560 L460 360 H0 Z" fill="#FF7A1A" fillOpacity="0.08" />
          <path d="M740 0 H1200 V360 H640 Z" fill="#60A5FA" fillOpacity="0.06" />
        </svg>
        {next ? (() => {
          const [own, other] = myIds.has(next.team_a_id) ? [next.team_a_id, next.team_b_id] : [next.team_b_id, next.team_a_id]
          return (
            <>
              <p className="small" style={{ position: 'relative', margin: '0 0 22px', textAlign: 'center', fontWeight: 700, letterSpacing: 2, color: 'var(--accent-soft)' }}>
                TVOJA NASLEDNJA TEKMA · {(tournaments.data?.find((t) => t.id === next.tournament_id)?.name ?? '').toUpperCase()} · {next.round}. KROG
              </p>
              <div className="vs-grid">
                <div className="vs-side left">
                  <span className="vs-team">
                    <span className="cond" style={{ fontSize: 40 }}>{nameOf(own)}</span>
                    <span className="muted">{eloOf(own) ?? '–'} Elo</span>
                    <span className="tiny" style={{ fontWeight: 700, color: 'var(--accent-soft)' }}>TVOJA EKIPA</span>
                  </span>
                  <span className="crest" style={{ width: 112, height: 112, borderRadius: 28, fontSize: 48, background: 'var(--accent-bg)', border: '3px solid var(--accent)', color: 'var(--accent)' }}>{initials(nameOf(own))}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                  <span className="cond" style={{ fontSize: 64, color: 'var(--accent)' }}>VS</span>
                  <StatusBadge status={next.status} />
                </div>
                <div className="vs-side">
                  <span className="crest" style={{ width: 112, height: 112, borderRadius: 28, fontSize: 48, background: 'var(--blue-bg)', border: '3px solid var(--blue)', color: 'var(--blue)' }}>{initials(nameOf(other))}</span>
                  <span className="vs-team">
                    <span className="cond" style={{ fontSize: 40 }}>{nameOf(other)}</span>
                    <span className="muted">{eloOf(other) ?? '–'} Elo</span>
                  </span>
                </div>
              </div>
              <div className="row wrap-row" style={{ position: 'relative', marginTop: 28, justifyContent: 'center' }}>
                <span className="inset small">{next.scheduled_at ? new Date(next.scheduled_at).toLocaleString('sl-SI') : 'Termin še ni dogovorjen'}</span>
                <Link to={`/tekme?id=${next.id}`} className="btn">Odpri tekmo</Link>
              </div>
            </>
          )
        })() : (
          <div className="stack" style={{ position: 'relative', alignItems: 'center', textAlign: 'center', gap: 14 }}>
            <h1 className="cond h1">Arena te čaka</h1>
            <p className="muted" style={{ margin: 0, maxWidth: 520 }}>
              {mine.length ? 'Tvoje ekipe trenutno nimajo načrtovane tekme. Prijavi se na odprt turnir spodaj.' : 'Najprej ustvari ekipo ali se pridruži obstoječi, nato prijavi ekipo na turnir.'}
            </p>
            <Link to={mine.length ? '/turnirji' : '/ekipe'} className="btn">{mine.length ? 'Vsi turnirji' : 'Na ekipe'}</Link>
          </div>
        )}
      </section>

      <section aria-labelledby="join" className="stack" style={{ gap: 18 }}>
        <div className="row wrap-row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <h2 id="join" className="cond" style={{ margin: 0, fontSize: 34 }}>Najdi naslednji izziv</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>Turnirji z odprtimi prijavami.</p>
          </div>
          <GameTabs value={game} onChange={setGame} />
        </div>
        <div className="grid-cards">
          {open.map((t) => {
            const g = gameInfo(t.game)
            const team = mine.find((m) => m.game === t.game)
            return (
              <article key={t.id} className="panel lift" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <Link to={`/turnirji/${t.id}`} aria-label={t.name} style={{ position: 'relative', height: 140, background: g.bg, display: 'block' }}>
                  <span style={{ position: 'absolute', right: 18, top: 20, color: g.fg, opacity: 0.9 }}><Icon d={g.icon} size={100} stroke={1.4} /></span>
                  <span className="cond" style={{ position: 'absolute', left: 18, bottom: 14, fontSize: 40, color: g.fg }}>{g.short}</span>
                </Link>
                <div className="stack" style={{ padding: '16px 18px 18px', flexGrow: 1 }}>
                  <div>
                    <h3 className="h3"><Link to={`/turnirji/${t.id}`} style={{ textDecoration: 'none' }}>{t.name}</Link></h3>
                    <p className="small muted" style={{ margin: '2px 0 0' }}>Rok {date(t.registrationDeadline)} · {t.minTeams}–{t.maxTeams} ekip</p>
                  </div>
                  {joined[t.id] ? <span className="small" style={{ marginTop: 'auto', fontWeight: 700 }}>{joined[t.id]}</span>
                    : team ? <button className="btn" style={{ marginTop: 'auto' }} onClick={() => join(t, team.id)}>Prijavi {team.name}</button>
                      : <Link to="/ekipe" className="btn-ghost" style={{ marginTop: 'auto' }}>Nimaš ekipe za {g.short} · najdi ekipo</Link>}
                </div>
              </article>
            )
          })}
        </div>
        {tournaments.data && open.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Za to igro trenutno ni odprtih prijav.</p>}
      </section>

      {live && (
        <section aria-labelledby="bracket" className="panel pad stack" style={{ gap: 18 }}>
          <div className="row wrap-row between">
            <h2 id="bracket" className="cond h2">{live.name} · bracket</h2>
            <Link to={`/turnirji/${live.id}`} className="small muted">Podrobnosti turnirja →</Link>
          </div>
          {bracket.data && <Bracket matches={bracket.data} />}
        </section>
      )}
    </main>
  )
}
