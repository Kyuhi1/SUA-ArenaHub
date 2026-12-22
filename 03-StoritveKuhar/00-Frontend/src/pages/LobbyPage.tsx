import { useState } from 'react'
import { Link } from 'react-router'
import { api, date, matchTime, useApi, useElo, type BracketMatch, type Match, type TeamDetail, type Tournament } from '../api'
import { gameInfo, initials, type Game } from '../data/games'
import { useTeams } from '../teams'
import { Bracket } from '../components/Bracket'
import { GameTabs, HeroBackground, Notice, OpponentCrest, StatusBadge, TournamentCover } from '../components/ui'

/** Lobby: naslednja tekma igralca, odprti turnirji in bracket turnirja v teku. */
export default function LobbyPage() {
  const [game, setGame] = useState<Game | 'ALL'>('ALL')
  const [joined, setJoined] = useState<Record<string, string>>({})   // turnir → sporočilo po prijavi
  const { mine } = useTeams()
  const tournaments = useApi<Tournament[]>('/tournaments')
  const matches = useApi<Match[]>('/matches')

  const myIds = new Set(mine.map((t) => t.id))
  const next = matches.data?.find((m) => m.status !== 'COMPLETED' && (myIds.has(m.team_a_id) || myIds.has(m.team_b_id)))
  const open = (tournaments.data ?? []).filter((t) => t.status === 'REGISTRATION' && (game === 'ALL' || t.game === game))
  const live = tournaments.data?.find((t) => t.status === 'IN_PROGRESS')
  const bracket = useApi<BracketMatch[]>(live ? `/tournaments/${live.id}/bracket` : null)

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
        <HeroBackground blue />
        {next ? <NextMatch m={next} mine={mine} tournament={tournaments.data?.find((t) => t.id === next.tournament_id)?.name ?? ''} /> : (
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
            const team = mine.find((m) => m.game === t.game)
            return (
              <article key={t.id} className="panel lift" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <Link to={`/turnirji/${t.id}`} aria-label={t.name} style={{ textDecoration: 'none' }}><TournamentCover game={t.game} /></Link>
                <div className="stack" style={{ padding: '16px 18px 18px', flexGrow: 1 }}>
                  <div>
                    <h3 className="h3"><Link to={`/turnirji/${t.id}`} style={{ textDecoration: 'none' }}>{t.name}</Link></h3>
                    <p className="small muted" style={{ margin: '2px 0 0' }}>Rok {date(t.registrationDeadline)} · {t.minTeams}–{t.maxTeams} ekip</p>
                  </div>
                  {joined[t.id] && <span className="small" style={{ marginTop: 'auto', fontWeight: 700 }}>{joined[t.id]}</span>}
                  {!joined[t.id] && team && <button className="btn" style={{ marginTop: 'auto' }} onClick={() => join(t, team.id)}>Prijavi {team.name}</button>}
                  {!joined[t.id] && !team && <Link to="/ekipe" className="btn-ghost" style={{ marginTop: 'auto' }}>Nimaš ekipe za {gameInfo(t.game).short} · najdi ekipo</Link>}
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

/** VS kartica: igralčeva ekipa levo, nasprotnik desno. */
function NextMatch({ m, mine, tournament }: { m: Match; mine: TeamDetail[]; tournament: string }) {
  const { nameOf } = useTeams()
  const { eloOf } = useElo(m.game)
  const iAmTeamA = mine.some((t) => t.id === m.team_a_id)
  const own = iAmTeamA ? m.team_a_id : m.team_b_id
  const other = iAmTeamA ? m.team_b_id : m.team_a_id

  return (
    <>
      <p className="small" style={{ position: 'relative', margin: '0 0 22px', textAlign: 'center', fontWeight: 700, letterSpacing: 2, color: 'var(--accent-soft)' }}>
        TVOJA NASLEDNJA TEKMA · {tournament.toUpperCase()} · {m.round}. KROG
      </p>
      <div className="vs-grid">
        <div className="vs-side left">
          <span className="vs-team">
            <span className="cond" style={{ fontSize: 40 }}>{nameOf(own)}</span>
            <span className="muted">{eloOf(own)} Elo</span>
            <span className="tiny" style={{ fontWeight: 700, color: 'var(--accent-soft)' }}>TVOJA EKIPA</span>
          </span>
          <span className="crest" style={{ width: 112, height: 112, borderRadius: 28, fontSize: 48, background: 'var(--accent-bg)', border: '3px solid var(--accent)', color: 'var(--accent)' }}>{initials(nameOf(own))}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <span className="cond" style={{ fontSize: 64, color: 'var(--accent)' }}>VS</span>
          <StatusBadge status={m.status} />
        </div>
        <div className="vs-side">
          <OpponentCrest name={nameOf(other)} size={112} />
          <span className="vs-team">
            <span className="cond" style={{ fontSize: 40 }}>{nameOf(other)}</span>
            <span className="muted">{eloOf(other)} Elo</span>
          </span>
        </div>
      </div>
      <div className="row wrap-row" style={{ position: 'relative', marginTop: 28, justifyContent: 'center' }}>
        <span className="inset small">{matchTime(m)}</span>
        <Link to={`/tekme?id=${m.id}`} className="btn">Odpri tekmo</Link>
      </div>
    </>
  )
}
