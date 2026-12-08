import { useState } from 'react'
import { Link } from 'react-router'
import { GAMES, ICONS, type Game } from '../data/games'
import { MATCHES, ME, TOURNAMENTS, eloOf, teamByName } from '../data/mock'
import { Crest, GameTabs, Icon, Progress } from '../components/ui'

/** Lobby: naslednja tekma igralca, odprti turnirji in bracket turnirja v teku. */
export default function LobbyPage() {
  const [game, setGame] = useState<Game | 'ALL'>('ALL')
  const next = MATCHES[0]
  const myGame = teamByName(ME.team)!.game
  const open = TOURNAMENTS.filter((t) => t.status === 'REGISTRATION' && (game === 'ALL' || t.game === game))
  const live = TOURNAMENTS.find((t) => t.status === 'IN_PROGRESS')!
  const semis = MATCHES.filter((m) => m.tournament === live.name)

  return (
    <main className="wrap">
      <section aria-label="Tvoja naslednja tekma" className="panel vs-hero">
        <svg className="bg" viewBox="0 0 1200 360" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 H560 L460 360 H0 Z" fill="#FF7A1A" fillOpacity="0.08" />
          <path d="M740 0 H1200 V360 H640 Z" fill="#60A5FA" fillOpacity="0.06" />
        </svg>
        <p className="small" style={{ position: 'relative', margin: '0 0 22px', textAlign: 'center', fontWeight: 700, letterSpacing: 2, color: 'var(--accent-soft)' }}>
          TVOJA NASLEDNJA TEKMA · {next.tournament.toUpperCase()} · {next.round.toUpperCase()}
        </p>
        <div className="vs-grid">
          <div className="vs-side left">
            <span className="vs-team">
              <span className="cond" style={{ fontSize: 40 }}>{next.teamA}</span>
              <span className="muted">{eloOf(next.teamA)} Elo · forma W W L</span>
              <span className="tiny" style={{ fontWeight: 700, color: 'var(--accent-soft)' }}>TVOJA EKIPA</span>
            </span>
            <span className="crest" style={{ width: 112, height: 112, borderRadius: 28, fontSize: 48, background: 'var(--accent-bg)', border: '3px solid var(--accent)', color: 'var(--accent)' }}>NN</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <span className="cond" style={{ fontSize: 64, color: 'var(--accent)' }}>VS</span>
            <span className="inset" style={{ padding: '6px 14px', borderRadius: 999, fontWeight: 700 }}>čez 2 d 4 h 37 min</span>
          </div>
          <div className="vs-side">
            <span className="crest" style={{ width: 112, height: 112, borderRadius: 28, fontSize: 48, background: 'var(--blue-bg)', border: '3px solid var(--blue)', color: 'var(--blue)' }}>LL</span>
            <span className="vs-team">
              <span className="cond" style={{ fontSize: 40 }}>{next.teamB}</span>
              <span className="muted">{eloOf(next.teamB)} Elo · forma W W W</span>
              <span className="tiny" style={{ fontWeight: 700, color: '#93C5FD' }}>FAVORIT · 64 %</span>
            </span>
          </div>
        </div>
        <div className="row wrap-row" style={{ position: 'relative', marginTop: 28, justifyContent: 'center' }}>
          <span className="inset small"><b>BO1</b> · single elim.</span>
          <span className="inset small">{next.when}</span>
          <button className="btn">Check-in za tekmo</button>
        </div>
      </section>

      <section aria-labelledby="join" className="stack" style={{ gap: 18 }}>
        <div className="row wrap-row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <h2 id="join" className="cond" style={{ margin: 0, fontSize: 34 }}>Najdi naslednji izziv</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>Odprte prijave za ekipo {ME.team}.</p>
          </div>
          <GameTabs value={game} onChange={setGame} />
        </div>
        <div className="grid-cards">
          {open.map((t) => {
            const g = GAMES[t.game]
            const mine = t.teams.includes(ME.team)
            return (
              <article key={t.id} className={`panel lift ${mine ? 'selected' : ''}`} style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <Link to={`/turnirji/${t.id}`} aria-label={t.name} style={{ position: 'relative', height: 140, background: g.bg, display: 'block' }}>
                  <span style={{ position: 'absolute', right: 18, top: 20, color: g.fg, opacity: 0.9 }}><Icon d={g.icon} size={100} stroke={1.4} /></span>
                  <span className="cond" style={{ position: 'absolute', left: 18, bottom: 14, fontSize: 40, color: g.fg }}>{g.short}</span>
                </Link>
                <div className="stack" style={{ padding: '16px 18px 18px', flexGrow: 1 }}>
                  <div>
                    <h3 className="h3"><Link to={`/turnirji/${t.id}`} style={{ textDecoration: 'none' }}>{t.name}</Link></h3>
                    <p className="small muted" style={{ margin: '2px 0 0' }}>Rok {t.deadline} · {t.note}</p>
                  </div>
                  <div className="row between small"><span className="muted">Ekipe</span><b>{t.teams.length} / {t.maxTeams}</b></div>
                  <Progress value={t.teams.length} max={t.maxTeams} />
                  {t.game === myGame ? (
                    <button className={mine ? 'btn-ghost' : 'btn'} style={{ marginTop: 'auto' }}>
                      {mine ? 'Prijavljeni ✓ · Odjavi' : `Prijavi ${ME.team}`}
                    </button>
                  ) : (
                    <Link to="/ekipe" className="btn-ghost" style={{ marginTop: 'auto' }}>Nimaš ekipe za {g.short} · najdi ekipo</Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
        {open.length === 0 && <p className="panel pad muted" style={{ margin: 0 }}>Za to igro trenutno ni odprtih prijav.</p>}
      </section>

      <section aria-labelledby="bracket" className="panel pad stack" style={{ gap: 18 }}>
        <div className="row wrap-row between">
          <h2 id="bracket" className="cond h2">{live.name} · bracket</h2>
          <span className="small muted">{live.note}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 1fr) 60px minmax(180px, 1fr) 60px minmax(170px, 220px)', alignItems: 'center', overflowX: 'auto' }}>
          <div className="stack" style={{ gap: 28 }}>
            {semis.map((m) => {
              const done = m.status === 'COMPLETED'
              return (
                <Link key={m.id} to="/tekme" className="inset" style={{ padding: 0, overflow: 'hidden', textDecoration: 'none' }}>
                  <span className="tiny" style={{ display: 'block', padding: '6px 14px', fontWeight: 700, letterSpacing: 1, color: m.status === 'LIVE' ? 'var(--live)' : 'var(--muted)' }}>
                    {m.round.toUpperCase()} · {m.status === 'LIVE' ? 'V ŽIVO' : 'KONČANO'}
                  </span>
                  <div className="row between" style={{ padding: '10px 14px', fontWeight: 700 }}><span>{m.teamA}</span><span className="cond" style={{ fontSize: 22 }}>{m.scoreA}</span></div>
                  <div className="row between" style={{ padding: '10px 14px', fontWeight: 700, borderTop: '1px solid #1c2335', color: done ? '#6b7590' : undefined }}><span>{m.teamB}</span><span className="cond" style={{ fontSize: 22 }}>{m.scoreB}</span></div>
                </Link>
              )
            })}
          </div>
          <svg viewBox="0 0 60 240" width="60" height="240" aria-hidden="true"><path d="M0 60 H30 V180 H0 M30 120 H60" fill="none" stroke="var(--accent)" strokeWidth="2" /></svg>
          <div className="inset" style={{ padding: 0, overflow: 'hidden', border: '2px solid var(--accent)' }}>
            <span className="tiny" style={{ display: 'block', padding: '6px 14px', fontWeight: 700, letterSpacing: 1, color: 'var(--accent-soft)' }}>FINALE · NED 19.00</span>
            <div style={{ padding: '10px 14px', fontWeight: 700 }}>Celje Cobras</div>
            <div className="muted" style={{ padding: '10px 14px', fontWeight: 700, borderTop: '1px solid #1c2335' }}>Lions ali Krakens</div>
          </div>
          <svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true"><path d="M0 20 H60" fill="none" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="4 4" /></svg>
          <div style={{ padding: 20, borderRadius: 16, background: 'var(--accent-bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', color: 'var(--accent)' }}>
            <Icon d={ICONS.trophy} size={44} stroke={1.8} />
            <span className="cond" style={{ fontSize: 22, color: 'var(--text)' }}>Prvak</span>
            <span className="tiny" style={{ color: 'var(--text-soft)' }}>+40 Elo in mesto v Hall of Fame</span>
          </div>
        </div>
        <div className="row wrap-row small muted">
          {live.teams.map((n) => <span key={n} className="row" style={{ gap: 6 }}><Crest name={n} game={live.game} size={24} />{n}</span>)}
        </div>
      </section>
    </main>
  )
}
