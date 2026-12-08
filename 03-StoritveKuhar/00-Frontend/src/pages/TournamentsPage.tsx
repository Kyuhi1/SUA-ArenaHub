import { useState } from 'react'
import { Link } from 'react-router'
import { GAMES, STATUS, type Game, type TournamentStatus } from '../data/games'
import { TOURNAMENTS } from '../data/mock'
import { Dialog, GamePicker, GameTabs, Icon, PageHead, Progress, StatusBadge, Tabs } from '../components/ui'

type StatusFilter = TournamentStatus | 'ALL'

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL', label: 'Vsi' },
  { key: 'REGISTRATION', label: 'Prijave' },
  { key: 'IN_PROGRESS', label: STATUS.IN_PROGRESS[0] },
  { key: 'DRAFT', label: 'Osnutki' },
  { key: 'FINISHED', label: 'Končani' },
  { key: 'CANCELLED', label: 'Preklicani' },
]

/** Seznam turnirjev s filtroma po statusu in igri ter obrazcem za nov turnir. */
export default function TournamentsPage() {
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [game, setGame] = useState<Game | 'ALL'>('ALL')
  const [creating, setCreating] = useState(false)
  const [newGame, setNewGame] = useState<Game>('CS2')

  const list = TOURNAMENTS.filter((t) => (status === 'ALL' || t.status === status) && (game === 'ALL' || t.game === game))

  return (
    <main className="wrap">
      <PageHead title="Turnirji" sub="Vsi turnirji na ArenaHub. Odpri turnir za prijavo ekipe in bracket.">
        <button className="btn" onClick={() => setCreating(true)}>+ Ustvari turnir</button>
      </PageHead>

      <div className="row wrap-row between">
        <Tabs label="Status" items={STATUS_TABS} value={status} onChange={setStatus} />
        <GameTabs value={game} onChange={setGame} />
      </div>

      <div className="grid-cards">
        {list.map((t) => {
          const g = GAMES[t.game]
          return (
            <Link key={t.id} to={`/turnirji/${t.id}`} className="panel lift" style={{ overflow: 'hidden', textDecoration: 'none', display: 'flex', flexDirection: 'column' }}>
              <div style={{ position: 'relative', height: 140, background: g.bg }}>
                <span style={{ position: 'absolute', right: 18, top: 20, color: g.fg, opacity: 0.9 }}><Icon d={g.icon} size={100} stroke={1.4} /></span>
                <span className="cond" style={{ position: 'absolute', left: 18, bottom: 14, fontSize: 40, color: g.fg }}>{g.short}</span>
                <span style={{ position: 'absolute', top: 12, left: 12 }}><StatusBadge status={t.status} /></span>
              </div>
              <div className="stack" style={{ padding: '16px 18px 18px', gap: 10 }}>
                <h2 className="h3" style={{ fontSize: 19 }}>{t.name}</h2>
                <span className="small muted">Rok prijave {t.deadline} · {t.note}</span>
                <div className="row between small"><span className="muted">Ekipe</span><b>{t.teams.length} / {t.maxTeams}</b></div>
                <Progress value={t.teams.length} max={t.maxTeams} />
              </div>
            </Link>
          )
        })}
      </div>
      {list.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Ni turnirjev za ta izbor. Ustvari prvega!</p>}

      {creating && (
        <Dialog title="Nov turnir" onClose={() => setCreating(false)}>
          <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); setCreating(false) }}>
            <label className="field">Ime turnirja<input required placeholder="npr. FERI Spring Cup" /></label>
            <span className="field">Igra</span>
            <GamePicker value={newGame} onChange={setNewGame} />
            <div className="form-grid">
              <label className="field">Min. ekip<input type="number" min={2} defaultValue={2} /></label>
              <label className="field">Maks. ekip<input type="number" min={2} defaultValue={8} /></label>
              <label className="field">Rok prijave<input type="date" /></label>
            </div>
            <button className="btn">Shrani kot osnutek</button>
          </form>
        </Dialog>
      )}
    </main>
  )
}
