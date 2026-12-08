import { useEffect, useState, type FormEvent } from 'react'
import { api, session, shortId, useElo, type Invitation, type Member, type Player } from '../api'
import { ICONS, gameInfo, type Game } from '../data/games'
import { useTeams } from '../teams'
import { Crest, Dialog, GamePicker, GameTabs, GameIcon, Icon, Notice, PageHead } from '../components/ui'

const ROLES: Record<Member['role'], string> = { CAPTAIN: 'Kapetan', PLAYER: 'Igralec', SUBSTITUTE: 'Rezerva' }

/** Ekipe: seznam, podrobnosti izbrane ekipe, zasedba in povabila. */
export default function TeamsPage() {
  const me = session.get()!.playerId
  const { teams, mine, error, reload } = useTeams()
  const [game, setGame] = useState<Game | 'ALL'>('ALL')
  const [query, setQuery] = useState('')
  const [selId, setSelId] = useState<string>()
  const [dialog, setDialog] = useState<'create' | 'edit' | 'delete' | null>(null)
  const [formGame, setFormGame] = useState<Game>('CS2')
  const [message, setMessage] = useState<{ error?: string; info?: string }>({})
  const names = usePlayerNames(teams.flatMap((t) => t.members.map((m) => m.playerId)))

  const list = teams.filter((t) => (game === 'ALL' || t.game === game) && t.name.toLowerCase().includes(query.toLowerCase()))
  const sel = teams.find((t) => t.id === selId) ?? mine[0] ?? teams[0]
  const eloOf = useElo(sel?.game)
  const captain = sel?.members.some((m) => m.playerId === me && m.role === 'CAPTAIN')

  // vsako dejanje: klic Team Service, nato osvežitev ekip ali prikaz napake
  async function run(action: () => Promise<unknown>, info?: string) {
    setMessage({})
    try {
      await action()
      setMessage({ info })
      reload()
    } catch (e) {
      setMessage({ error: (e as Error).message })
    }
  }

  async function saveTeam(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const body = { name: f.get('name'), maxSize: Number(f.get('maxSize')) }
    const edit = dialog === 'edit'
    setDialog(null)
    await run(() => edit
      ? api(`/teams/${sel!.id}`, 'PUT', body)
      : api<{ id: string }>('/teams', 'POST', { ...body, game: formGame, captainPlayerId: me }).then((t) => setSelId(t.id)))
  }

  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    let inv: Invitation | undefined
    await run(async () => { inv = await api<Invitation>(`/teams/${sel!.id}/invitations`, 'POST', { playerId: f.get('playerId'), role: f.get('role') }) })
    if (inv) setMessage({ info: `Povabilo poslano. ID povabila za igralca: ${inv.id}` })
  }

  function answer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const accept = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'accept'
    run(() => api(`/invitations/${f.get('invitationId')}/${accept ? 'accept' : 'decline'}`, 'PUT'), accept ? 'Povabilo sprejeto.' : 'Povabilo zavrnjeno.')
  }

  return (
    <main className="wrap">
      <PageHead title="Ekipe" sub="Poišči ekipo, upravljaj zasedbo in povabi soigralce.">
        <button className="btn" onClick={() => { setFormGame('CS2'); setDialog('create') }}>+ Ustvari ekipo</button>
      </PageHead>

      <form aria-label="Povabilo" className="panel row wrap-row" style={{ padding: '16px 20px', gap: 12, alignItems: 'flex-end' }} onSubmit={answer}>
        <label className="field" style={{ flex: '1 1 300px' }}>Imaš povabilo v ekipo? Vnesi ID povabila<input name="invitationId" required placeholder="npr. 3f2a…" /></label>
        <button className="btn-ghost btn-sm" value="decline">Zavrni</button>
        <button className="btn btn-sm" value="accept">Sprejmi</button>
      </form>
      <Notice error={message.error ?? error} />
      {message.info && <p role="status" className="panel pad" style={{ margin: 0, color: 'var(--ok)' }}>{message.info}</p>}

      <div className="split">
        <section aria-label="Seznam ekip" className="stack side">
          <label className="panel row" style={{ padding: '0 14px', borderRadius: 14 }}>
            <span className="muted"><Icon d={ICONS.search} size={18} /></span>
            <span className="sr-only">Išči ekipe</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Išči ekipe …" style={{ flexGrow: 1, padding: '13px 0', border: 0, background: 'transparent', color: 'var(--text)', outline: 'none' }} />
          </label>
          <GameTabs value={game} onChange={setGame} />
          {list.map((t) => (
            <button key={t.id} onClick={() => setSelId(t.id)} aria-pressed={t.id === sel?.id}
              className={`panel row lift ${t.id === sel?.id ? 'selected' : ''}`} style={{ padding: '12px 14px', color: 'var(--text)', textAlign: 'left' }}>
              <Crest name={t.name} game={t.game} size={46} />
              <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                <b>{t.name}</b><span className="tiny muted">{t.members.length} / {t.maxSize} igralcev · {t.wins} / {t.losses}</span>
              </span>
              <GameIcon game={t.game} size={20} />
            </button>
          ))}
          {teams.length > 0 && list.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Ni ekip za ta izbor.</p>}
        </section>

        {sel && (
          <section aria-labelledby="tdetail" className="panel pad stack main" style={{ gap: 22 }}>
            <div className="row wrap-row" style={{ gap: 18 }}>
              <Crest name={sel.name} game={sel.game} size={96} />
              <div className="stack" style={{ flex: '1 1 260px', gap: 6 }}>
                <span className="row small" style={{ gap: 6, fontWeight: 700, color: gameInfo(sel.game).fg }}><GameIcon game={sel.game} size={18} />{gameInfo(sel.game).name}</span>
                <h2 id="tdetail" className="cond" style={{ margin: 0, fontSize: 40 }}>{sel.name}</h2>
                <span className="muted">{eloOf(sel.id) ?? '–'} Elo · zmage / porazi {sel.wins} / {sel.losses}</span>
              </div>
              {captain && <div className="row"><button className="btn-ghost btn-sm" onClick={() => setDialog('edit')}>Uredi</button><button className="btn-danger btn-sm" onClick={() => setDialog('delete')}>Izbriši</button></div>}
            </div>

            {captain && (
              <div className="row wrap-row inset">
                <span className="muted"><Icon d={ICONS.lock} /></span>
                <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column' }}>
                  <b>Zasedba je {sel.rosterLocked ? 'zaklenjena' : 'odklenjena'}</b>
                  <span className="tiny muted">{sel.rosterLocked ? 'Članov ni mogoče spreminjati.' : 'Člane lahko dodajaš in odstranjuješ. Pred turnirjem zakleni zasedbo.'}</span>
                </span>
                <button className="btn-ghost btn-sm" onClick={() => run(() => api(`/teams/${sel.id}/roster-lock`, 'PUT', { locked: !sel.rosterLocked }))}>
                  {sel.rosterLocked ? 'Odkleni zasedbo' : 'Zakleni zasedbo'}
                </button>
              </div>
            )}

            <div className="stack" style={{ gap: 10 }}>
              <h3 className="cond" style={{ margin: 0, fontSize: 22 }}>Zasedba</h3>
              {sel.members.map((m) => {
                const nick = names[m.playerId] ?? `Igralec ${shortId(m.playerId)}`
                return (
                  <div key={m.playerId} className="row inset" style={{ padding: '10px 12px', background: m.playerId === me ? 'var(--accent-bg)' : undefined }}>
                    <span className="crest" style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--line)', fontSize: 14 }}>{nick.slice(0, 2).toUpperCase()}</span>
                    <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}><b>{nick}</b><span className="tiny muted">{ROLES[m.role]}</span></span>
                    {captain && m.playerId !== me ? (
                      <>
                        <label className="sr-only" htmlFor={`role-${m.playerId}`}>Vloga {nick}</label>
                        <select id={`role-${m.playerId}`} className="input" style={{ padding: '8px 10px' }} value={m.role}
                          onChange={(e) => run(() => api(`/teams/${sel.id}/members/${m.playerId}`, 'PUT', { role: e.target.value }))}>
                          {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <button className="btn-danger btn-sm" aria-label={`Odstrani ${nick}`} onClick={() => run(() => api(`/teams/${sel.id}/members/${m.playerId}`, 'DELETE'))}>Odstrani</button>
                      </>
                    ) : <span className="badge" style={{ background: 'var(--line)', color: 'var(--text-soft)' }}>{ROLES[m.role]}</span>}
                  </div>
                )
              })}
            </div>

            {captain && (
              <form className="row wrap-row" style={{ alignItems: 'flex-end', paddingTop: 16, borderTop: '1px solid var(--line)' }} onSubmit={invite}>
                <label className="field" style={{ flex: '1 1 260px' }}>Povabi igralca (ID igralca)<input name="playerId" required placeholder="UUID igralca s profila" /></label>
                <label className="field">Vloga<select name="role" defaultValue="PLAYER"><option value="PLAYER">Igralec</option><option value="SUBSTITUTE">Rezerva</option></select></label>
                <button className="btn">Pošlji povabilo</button>
              </form>
            )}
          </section>
        )}
      </div>

      {(dialog === 'create' || dialog === 'edit') && (
        <Dialog title={dialog === 'edit' ? 'Uredi ekipo' : 'Nova ekipa'} onClose={() => setDialog(null)}>
          <form className="stack" style={{ gap: 14 }} onSubmit={saveTeam}>
            <label className="field">Ime ekipe<input name="name" required maxLength={80} defaultValue={dialog === 'edit' ? sel?.name : ''} placeholder="npr. Celje Cobras" /></label>
            <label className="field">Največ igralcev<input name="maxSize" type="number" min={2} max={100} required defaultValue={dialog === 'edit' ? sel?.maxSize : 5} /></label>
            {dialog === 'create' && <><span className="field">Igra</span><GamePicker value={formGame} onChange={setFormGame} /></>}
            <button className="btn">Shrani</button>
          </form>
        </Dialog>
      )}
      {dialog === 'delete' && sel && (
        <Dialog title="Razpustim ekipo?" role="alertdialog" onClose={() => setDialog(null)}>
          <p className="muted" style={{ margin: 0 }}>Ekipa {sel.name} bo izbrisana, člani pa odstranjeni.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-ghost" onClick={() => setDialog(null)}>Prekliči</button>
            <button className="btn-danger" onClick={() => { setDialog(null); setSelId(undefined); run(() => api(`/teams/${sel.id}`, 'DELETE')) }}>Izbriši</button>
          </div>
        </Dialog>
      )}
    </main>
  )
}

/** Imena igralcev iz Player & Auth (zasebni profili ostanejo prikazani s kratkim ID-jem). */
function usePlayerNames(ids: string[]) {
  const [names, setNames] = useState<Record<string, string>>({})
  const key = [...new Set(ids)].sort().join(',')

  useEffect(() => {
    if (!key) return
    Promise.all(key.split(',').map((id) => api<Player>(`/players/${id}`).then((p) => [id, p.displayName || p.username], () => null)))
      .then((pairs) => setNames(Object.fromEntries(pairs.filter((p) => p !== null))))
  }, [key])
  return names
}
