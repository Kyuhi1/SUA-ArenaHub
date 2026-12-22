import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { matchScore, matchTime, useApi, type Match, type Tournament } from '../api'
import { gameInfo } from '../data/games'
import { useTeams } from '../teams'
import { MatchDetail } from '../components/MatchDetail'
import { GameIcon, Notice, PageHead, StatusBadge, Tabs } from '../components/ui'

type Filter = 'ALL' | 'UPCOMING' | 'PLAYING' | 'COMPLETED' | 'DISPUTED'
const GROUPS: Record<Filter, string[]> = {
  ALL: [], UPCOMING: ['SCHEDULED', 'READY'], PLAYING: ['IN_PROGRESS', 'AWAITING_CONFIRMATION'], COMPLETED: ['COMPLETED'], DISPUTED: ['DISPUTED'],
}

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
                <span className="cond" style={{ fontSize: 22 }}>{matchScore(x)}</span>
                <span>{nameOf(x.team_b_id)}</span>
              </span>
              <span className="tiny muted">{x.round}. krog · {matchTime(x)}</span>
            </button>
          ))}
          {matches.data && list.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Ni tekem s tem statusom.</p>}
        </section>

        {m && <MatchDetail key={m.id} m={m} tournament={tName(m.tournament_id)} myTeam={mine.find((t) => t.id === m.team_a_id || t.id === m.team_b_id)?.id} onChange={matches.reload} />}
      </div>
    </main>
  )
}
