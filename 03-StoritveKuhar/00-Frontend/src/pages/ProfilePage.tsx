import { useState } from 'react'
import { Link } from 'react-router'
import { GAMES, type Game } from '../data/games'
import { ME, TEAMS } from '../data/mock'
import { Crest, Dialog, GameIcon, GamePicker } from '../components/ui'

/** Profil igralca: urejanje podatkov, moje ekipe in izbris računa. */
export default function ProfilePage() {
  const [mainGame, setMainGame] = useState<Game>(ME.mainGame)
  const [confirm, setConfirm] = useState(false)
  const myTeams = TEAMS.filter((t) => t.name === ME.team || t.name === 'Kranj Comets')

  return (
    <main className="wrap">
      <section aria-labelledby="pname" className="panel vs-hero row wrap-row" style={{ gap: 28 }}>
        <svg className="bg" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H520 L430 240 H0 Z" fill="#FF7A1A" fillOpacity="0.08" /></svg>
        <span style={{ position: 'relative' }}><Crest name={ME.nick} size={120} mine /></span>
        <div className="stack" style={{ position: 'relative', flex: '1 1 320px', gap: 8 }}>
          <span className="tiny" style={{ fontWeight: 700, letterSpacing: 2, color: 'var(--accent-soft)' }}>IGRALEC · LVL {ME.level}</span>
          <h1 id="pname" className="cond h1">{ME.nick}</h1>
          <span className="muted">{ME.region} · glavna igra {GAMES[mainGame].name}</span>
        </div>
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, 110px)', gap: 10, textAlign: 'center' }}>
          <div className="inset"><div className="cond" style={{ fontSize: 30 }}>27</div><div className="tiny muted">tekem</div></div>
          <div className="inset"><div className="cond" style={{ fontSize: 30, color: 'var(--ok)' }}>63 %</div><div className="tiny muted">zmag</div></div>
          <div className="inset"><div className="cond" style={{ fontSize: 30 }}>4</div><div className="tiny muted">turnirji</div></div>
        </div>
      </section>

      <div className="split">
        <form aria-labelledby="edit" className="panel pad stack main" style={{ gap: 16 }} onSubmit={(e) => e.preventDefault()}>
          <h2 id="edit" className="cond h2">Uredi profil</h2>
          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            <label className="field">Vzdevek<input defaultValue={ME.nick} /></label>
            <label className="field">E-pošta<input type="email" defaultValue="novastrike@arena.test" /></label>
            <label className="field">Ime<input defaultValue="Nova" /></label>
            <label className="field">Regija<select defaultValue={ME.region}><option>Štajerska</option><option>Osrednja Slovenija</option><option>Dolenjska</option></select></label>
          </div>
          <span className="field">Glavna igra</span>
          <GamePicker value={mainGame} onChange={setMainGame} />
          <label className="field">O meni<textarea rows={3} defaultValue="Entry fragger, iščem scrime ob vikendih." /></label>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="reset" className="btn-ghost">Prekliči</button>
            <button className="btn">Shrani spremembe</button>
          </div>
        </form>

        <div className="stack side" style={{ gap: 24 }}>
          <section aria-labelledby="myteams" className="panel pad stack">
            <h2 id="myteams" className="cond" style={{ margin: 0, fontSize: 22 }}>Moje ekipe</h2>
            {myTeams.map((t) => (
              <Link key={t.id} to="/ekipe" className="row inset" style={{ padding: 10, textDecoration: 'none' }}>
                <Crest name={t.name} game={t.game} />
                <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                  <b>{t.name}</b><span className="tiny muted">{t.captain === ME.nick ? 'Kapetan' : 'Rezerva'} · {t.elo} Elo</span>
                </span>
                <GameIcon game={t.game} size={20} />
              </Link>
            ))}
          </section>
          <section aria-labelledby="danger" className="panel pad stack" style={{ borderColor: '#4a1f1f' }}>
            <h2 id="danger" className="cond" style={{ margin: 0, fontSize: 22, color: 'var(--danger)' }}>Nevarno območje</h2>
            <p className="small muted" style={{ margin: 0 }}>Izbris računa te odstrani iz vseh ekip. Pretekli rezultati ostanejo anonimni.</p>
            <div className="row wrap-row">
              <Link to="/prijava" className="btn-ghost btn-sm">Odjava</Link>
              <button className="btn-danger btn-sm" onClick={() => setConfirm(true)}>Izbriši račun</button>
            </div>
          </section>
        </div>
      </div>

      {confirm && (
        <Dialog title="Izbrišem račun?" role="alertdialog" onClose={() => setConfirm(false)}>
          <p className="muted" style={{ margin: 0 }}>Račun {ME.nick} bo trajno izbrisan. Tega ni mogoče razveljaviti.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-ghost" onClick={() => setConfirm(false)}>Prekliči</button>
            <button className="btn-danger" onClick={() => setConfirm(false)}>Izbriši trajno</button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
