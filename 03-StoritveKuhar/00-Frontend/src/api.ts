// Klici storitev: vse gre prek Gatewaya na /api (v razvoju Vite proxy, v Dockerju nginx).
import { useCallback, useEffect, useState } from 'react'

// ---- tipi odgovorov storitev ----

export interface Tournament {
  id: string; name: string; game: string; minTeams: number; maxTeams: number
  registrationDeadline: string; status: string; createdAt: string
}
export interface Registration { teamId: string; seed: number | null }
export interface BracketMatch { round: number; position: number; teamAId: string | null; teamBId: string | null; winnerTeamId: string | null; matchId: string | null }

export interface Match {
  id: string; tournament_id: string; round: number; game: string; status: string
  team_a_id: string; team_b_id: string; scheduled_at: string | null; proposed_at: string | null; proposed_by_team_id: string | null
  score_a: number | null; score_b: number | null; completed_at: string | null
  report_a: Score | null; report_b: Score | null   // rezultat, ki ga je vpisala ekipa A oz. B
}
export interface Score { score_a: number; score_b: number }
export interface Dispute { id: number; opened_by_team_id: string; reason: string; status: string; resolution: string | null }

export interface LeaderboardEntry { entity_id: string; game: string; rating: number; wins: number; losses: number; rank: number; provisional: boolean }
export interface RatingChange { old_rating: number; new_rating: number; match_id: string | null }
export interface Season { id: number; name: string; game: string; status: string }

export interface Team { id: string; name: string; game: string; maxSize: number; wins: number; losses: number; rosterLocked: boolean }
export interface Member { playerId: string; role: 'CAPTAIN' | 'PLAYER' | 'SUBSTITUTE' }
export interface TeamDetail extends Team { members: Member[] }
export interface Invitation { id: string; teamId: string; playerId: string; role: string; status: string }

export interface Player { id: string; username: string; displayName: string; profilePublic: boolean; createdAt: string }
export interface GameAccount { id: string; provider: string; displayName: string | null; externalId: string }

// ---- seja (JWT) ----

export interface Session { accessToken: string; refreshToken: string; playerId: string; username: string; role: string }
const KEY = 'arenahub.session'

export const session = {
  get: (): Session | null => JSON.parse(localStorage.getItem(KEY) ?? 'null'),
  set: (s: Session) => localStorage.setItem(KEY, JSON.stringify(s)),
  clear: () => localStorage.removeItem(KEY),
}

// ---- klic ----

/** Kliče /api{path}; doda JWT in X-Correlation-ID, ob 401 enkrat osveži žeton, napako pretvori v berljivo sporočilo. */
export async function api<T>(path: string, method = 'GET', body?: unknown, retry = true): Promise<T> {
  const s = session.get()
  const correlationId = crypto.randomUUID()
  const isAuth = path.startsWith('/auth/')   // javne poti: potekel žeton v glavi bi jih zavrnil
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'X-Correlation-ID': correlationId,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(s && !isAuth && { Authorization: `Bearer ${s.accessToken}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (res.status === 401 && s && retry && !isAuth) {
    if (await refresh(s)) return api<T>(path, method, body, false)
    session.clear()
    location.assign('/prijava')
  }
  if (!res.ok) {
    const message = await errorMessage(res)
    logError(path, correlationId, `${method} → ${res.status}: ${message}`)
    throw new Error(message)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

/** Neuspeli klic zabeleži v RabbitMQ (prek Gatewaya); izpad beleženja ne vpliva na uporabnika. */
function logError(path: string, correlationId: string, message: string) {
  fetch('/api/logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Correlation-ID': correlationId },
    body: JSON.stringify({ url: `${location.origin}/api${path}`, correlationId, message }),
  }).catch(() => {})
}

// Refresh žeton velja samo enkrat, zato si hkratni klici delijo eno osvežitev.
let refreshing: Promise<boolean> | null = null

async function refresh(s: Session) {
  const current = session.get()
  if (!current) return false
  if (current.accessToken !== s.accessToken) return true   // žeton je medtem osvežil drug klic
  if (!refreshing) {
    refreshing = requestTokens(s)
    refreshing.finally(() => { refreshing = null })
  }
  return refreshing
}

async function requestTokens(s: Session) {
  try {
    session.set({ ...s, ...(await api<Session>('/auth/refresh', 'POST', { refreshToken: s.refreshToken }, false)) })
    return true
  } catch {
    return false
  }
}

// ProblemDetails (title/detail), FastAPI (detail) ali Spring (message/error)
async function errorMessage(res: Response) {
  // Gateway vrne 502 ali 504, ko storitev ne deluje oz. ne odgovori
  if (res.status === 502 || res.status === 504) return 'Storitev trenutno ni dosegljiva.'
  const fallback = `Napaka ${res.status}`
  try {
    const e = await res.json()
    const detail = Array.isArray(e.detail) ? e.detail.map((d: { msg: string }) => d.msg).join(', ') : e.detail
    return detail || e.message || e.title || e.error || fallback
  } catch {
    return fallback
  }
}

/** Naloži podatke ob prikazu (in ob spremembi poti); reload() jih osveži po dejanju. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    let active = true
    api<T>(path)
      .then((data) => active && setState({ path, data }))
      .catch((e: Error) => active && setState({ path, error: e.message }))
    return () => { active = false }
  }, [path, version])

  const current = state.path === path
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: !!path && !current,
    reload: useCallback(() => setVersion((v) => v + 1), []),
  }
}

/** Datum v slovenski obliki (22. 12. 2026). */
export const date = (iso: string) => new Date(iso).toLocaleDateString('sl-SI')

/** Čas konca tekme ali njen termin. */
export function matchTime(m: Match) {
  if (m.completed_at) return `Končano ${new Date(m.completed_at).toLocaleString('sl-SI')}`
  if (m.scheduled_at) return new Date(m.scheduled_at).toLocaleString('sl-SI')
  return 'Termin še ni dogovorjen'
}

/** Rezultat tekme ali "vs", če še ni odigrana. */
export const matchScore = (m: Match) => (m.score_a === null ? 'vs' : `${m.score_a} : ${m.score_b}`)

/** Telo zahteve Tournament Service iz obrazca s polji TournamentFields. */
export function tournamentForm(form: HTMLFormElement) {
  const f = new FormData(form)
  return {
    name: f.get('name'),
    minTeams: Number(f.get('minTeams')),
    maxTeams: Number(f.get('maxTeams')),
    registrationDeadline: new Date(`${f.get('deadline')}T23:59:00`).toISOString(),
  }
}

/** Kratek prikaz ID-ja, ko ime ni znano ("a000…01"). */
export const shortId = (id: string) => `${id.slice(0, 4)}…${id.slice(-2)}`

/** Elo ekip za igro iz Rating Service; reload() ga osveži po končani tekmi. */
export function useElo(game: string | undefined) {
  const { data, reload } = useApi<LeaderboardEntry[]>(game ? `/leaderboards?game=${encodeURIComponent(game)}&limit=500` : null)
  const eloOf = (teamId: string) => data?.find((e) => e.entity_id === teamId)?.rating ?? '–'
  return { eloOf, reload }
}
