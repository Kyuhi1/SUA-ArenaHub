import type { ReactNode } from 'react'
import { GAMES, ICONS, STATUS, gameInfo, initials, type Game } from '../data/games'

/** Ikona iz nabora ICONS ali poljubne SVG poti. */
export function Icon({ d, size = 22, stroke = 2 }: { d: string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
      <path d={d} />
    </svg>
  )
}

/** Ikona igre (tarča, meča, žoga) v barvi igre. */
export function GameIcon({ game, size = 22 }: { game: string; size?: number }) {
  const g = gameInfo(game)
  return <span style={{ color: g.fg, display: 'inline-flex' }}><Icon d={g.icon} size={size} /></span>
}

/** Logotip ArenaHub. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" fill="none" stroke="var(--accent)" strokeWidth="2.5" aria-hidden="true">
      <path d="M15 3 L26 9 V21 L15 27 L4 21 V9 Z" /><path d="M10 19 L15 9 L20 19 M12 15.5 H18" />
    </svg>
  )
}

/** Značka statusa turnirja ali tekme. */
export function StatusBadge({ status }: { status: string }) {
  const [label, bg, fg] = STATUS[status] ?? [status, 'var(--line)', 'var(--text-soft)']
  return <span className="badge" style={{ background: bg, color: fg }}>{label}</span>
}

/** Grb ekipe (kratica) v barvah igre. */
export function Crest({ name, game, size = 44, mine = false }: { name: string; game?: string; size?: number; mine?: boolean }) {
  const g = game ? gameInfo(game) : undefined
  return (
    <span className="crest" style={{
      width: size, height: size, fontSize: size * 0.4,
      background: mine ? 'var(--accent)' : g?.bg ?? 'var(--line)',
      color: mine ? 'var(--accent-ink)' : g?.fg ?? 'var(--text)',
      border: g && !mine ? `2px solid ${g.fg}` : undefined,
    }}>{initials(name)}</span>
  )
}

/** Modri grb nasprotnika v VS kartici. */
export function OpponentCrest({ name, size }: { name: string; size: number }) {
  return (
    <span className="crest" style={{
      width: size, height: size, borderRadius: size / 4, fontSize: size * 0.42,
      background: 'var(--blue-bg)', border: '3px solid var(--blue)', color: 'var(--blue)',
    }}>{initials(name)}</span>
  )
}

/** Poševno ozadje kartice: oranžna leva in po želji modra desna stran. */
export function HeroBackground({ blue = false, height }: { blue?: boolean; height?: number }) {
  return (
    <svg className="bg" viewBox="0 0 1200 360" preserveAspectRatio="none" style={{ height }} aria-hidden="true">
      <path d="M0 0 H560 L460 360 H0 Z" fill="#FF7A1A" fillOpacity="0.08" />
      {blue && <path d="M740 0 H1200 V360 H640 Z" fill="#60A5FA" fillOpacity="0.06" />}
    </svg>
  )
}

/** Naslovnica turnirja v barvah igre. */
export function TournamentCover({ game }: { game: string }) {
  const g = gameInfo(game)
  return (
    <div style={{ position: 'relative', height: 140, background: g.bg, color: g.fg }}>
      <span style={{ position: 'absolute', right: 18, top: 20, opacity: 0.9 }}><Icon d={g.icon} size={100} stroke={1.4} /></span>
      <span className="cond" style={{ position: 'absolute', left: 18, bottom: 14, fontSize: 40 }}>{g.short}</span>
    </div>
  )
}

/** Sporočilo o napaki, uspehu ali nalaganju (prazno, če ni ničesar za prikaz). */
export function Notice({ error, info, loading }: { error?: string; info?: string; loading?: boolean }) {
  if (error) return <p role="alert" className="panel pad" style={{ margin: 0, color: 'var(--danger)', borderColor: 'var(--danger-line)' }}>{error}</p>
  if (info) return <p role="status" className="panel pad" style={{ margin: 0, color: 'var(--ok)' }}>{info}</p>
  if (loading) return <p className="muted" style={{ margin: 0 }}>Nalagam …</p>
  return null
}

/** Naslov strani z opisom in dejanji na desni. */
export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="row wrap-row between" style={{ alignItems: 'flex-end', gap: 16 }}>
      <div>
        <h1 className="cond h1">{title}</h1>
        {sub && <p className="muted" style={{ margin: '6px 0 0' }}>{sub}</p>}
      </div>
      {children && <div className="row wrap-row">{children}</div>}
    </div>
  )
}

/** Zavihki za izbiro ene vrednosti. */
export function Tabs<T extends string>({ label, items, value, onChange }: {
  label: string; items: { key: T; label: string; icon?: string }[]; value: T; onChange: (v: T) => void
}) {
  return (
    <div role="tablist" aria-label={label} className="tabs">
      {items.map((it) => (
        <button key={it.key} role="tab" className="tab" aria-selected={it.key === value} onClick={() => onChange(it.key)}>
          {it.icon && <Icon d={it.icon} size={18} />}{it.label}
        </button>
      ))}
    </div>
  )
}

/** Zavihki iger z ikonami (z izbiro "vse" ali brez). */
export function GameTabs({ value, onChange, withAll = true }: { value: Game | 'ALL'; onChange: (g: Game | 'ALL') => void; withAll?: boolean }) {
  const items = [
    ...(withAll ? [{ key: 'ALL' as const, label: 'Vse', icon: ICONS.all }] : []),
    ...(Object.keys(GAMES) as Game[]).map((g) => ({ key: g, label: GAMES[g].short, icon: GAMES[g].icon })),
  ]
  return <Tabs label="Igra" items={items} value={value} onChange={onChange} />
}

/** Izbira igre z velikimi ploščicami (obrazci). */
export function GamePicker({ value, onChange }: { value: Game; onChange: (g: Game) => void }) {
  return (
    <div role="radiogroup" aria-label="Igra" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
      {(Object.keys(GAMES) as Game[]).map((g) => {
        const on = g === value
        return (
          <button key={g} type="button" role="radio" aria-checked={on} onClick={() => onChange(g)} style={{
            padding: '14px 6px', borderRadius: 12, fontWeight: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            border: `2px solid ${on ? GAMES[g].fg : 'var(--line-strong)'}`, background: on ? GAMES[g].bg : 'var(--bg)', color: on ? GAMES[g].fg : 'var(--muted)',
          }}>
            <Icon d={GAMES[g].icon} size={26} />{GAMES[g].short}
          </button>
        )
      })}
    </div>
  )
}

/** Modalno okno. */
export function Dialog({ title, onClose, children, role = 'dialog' }: { title: string; onClose: () => void; children: ReactNode; role?: 'dialog' | 'alertdialog' }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div role={role} aria-modal="true" aria-label={title} className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2 className="cond h2">{title}</h2>
          <button type="button" className="btn-ghost btn-sm" onClick={onClose} aria-label="Zapri"><Icon d={ICONS.close} size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Potrditev brisanja. */
export function DeleteDialog({ title, text, onDelete, onClose }: { title: string; text: string; onDelete: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} role="alertdialog" onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>{text}</p>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn-ghost" onClick={onClose}>Prekliči</button>
        <button className="btn-danger" onClick={onDelete}>Izbriši</button>
      </div>
    </Dialog>
  )
}
