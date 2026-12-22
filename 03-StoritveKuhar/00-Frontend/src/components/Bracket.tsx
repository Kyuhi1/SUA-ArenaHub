import { Link } from 'react-router'
import type { BracketMatch } from '../api'
import { ICONS } from '../data/games'
import { useTeams } from '../teams'
import { Icon } from './ui'

/**
 * Bracket po krogih (Tournament Service). Tekme krogov, ki še niso določeni, so prikazane kot prazna mesta;
 * zadnji stolpec je prvak, ko je finale odigran.
 */
export function Bracket({ matches }: { matches: BracketMatch[] }) {
  const { nameOf } = useTeams()
  const first = matches.filter((m) => m.round === 1).length   // v vsakem naslednjem krogu pol manj tekem
  const rounds = Array.from({ length: Math.log2(first * 2) }, (_, i) => i + 1)
  const last = rounds.length
  const at = (round: number, position: number): BracketMatch =>
    matches.find((m) => m.round === round && m.position === position)
    ?? { round, position, teamAId: null, teamBId: null, winnerTeamId: null, matchId: null }
  const final = at(last, 1)

  function label(round: number) {
    if (round === last) return 'FINALE'
    if (round === last - 1) return 'POLFINALE'
    return `${round}. KROG`
  }
  function teamName(id: string | null, round: number) {
    if (id) return nameOf(id)
    return round === 1 ? 'prost prehod' : 'čaka zmagovalca'
  }
  function teamColor(id: string | null, winnerId: string | null) {
    if (!id) return 'var(--muted)'
    return winnerId && winnerId !== id ? '#6b7590' : undefined   // poraženec je zatemnjen
  }

  return (
    <div className="row" style={{ alignItems: 'stretch', gap: 28, overflowX: 'auto', paddingBottom: 4 }}>
      {rounds.map((r) => (
        <div key={r} className="stack" style={{ minWidth: 190, justifyContent: 'space-around', gap: 18 }}>
          {Array.from({ length: first / 2 ** (r - 1) }, (_, i) => at(r, i + 1)).map((m) => (
            <Link key={m.position} to={m.matchId ? `/tekme?id=${m.matchId}` : '#'} className="inset"
              style={{ padding: 0, overflow: 'hidden', textDecoration: 'none', border: r === last ? '2px solid var(--accent)' : undefined }}>
              <span className="tiny" style={{ display: 'block', padding: '6px 14px', fontWeight: 700, letterSpacing: 1, color: 'var(--accent-soft)' }}>{label(r)} · {m.position}</span>
              {[m.teamAId, m.teamBId].map((id, i) => (
                <div key={i} style={{ padding: '10px 14px', fontWeight: 700, borderTop: i ? '1px solid #1c2335' : undefined, color: teamColor(id, m.winnerTeamId) }}>
                  {teamName(id, r)}
                </div>
              ))}
            </Link>
          ))}
        </div>
      ))}
      <div style={{ minWidth: 150, padding: 18, borderRadius: 16, background: 'var(--accent-bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, textAlign: 'center', color: 'var(--accent)' }}>
        <Icon d={ICONS.trophy} size={40} stroke={1.8} />
        <span className="cond" style={{ fontSize: 20, color: 'var(--text)' }}>{final.winnerTeamId ? nameOf(final.winnerTeamId) : 'Prvak'}</span>
      </div>
    </div>
  )
}
