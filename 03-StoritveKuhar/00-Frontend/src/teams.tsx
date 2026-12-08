// Ekipe iz Team Service, skupne vsem stranem: imena po ID-ju in ekipe prijavljenega igralca.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, session, shortId, type TeamDetail } from './api'

interface Teams {
  teams: TeamDetail[]
  error?: string
  /** Ime ekipe ali kratek ID, če ekipe Team Service ne pozna. */
  nameOf: (id: string | null | undefined) => string
  /** Ekipe, v katerih je prijavljeni igralec. */
  mine: TeamDetail[]
  reload: () => void
}

const TeamsContext = createContext<Teams | null>(null)

export function TeamsProvider({ children }: { children: ReactNode }) {
  const [teams, setTeams] = useState<TeamDetail[]>([])
  const [error, setError] = useState<string>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // seznam ne vsebuje članov, zato naložimo še podrobnosti vsake ekipe
    api<{ id: string }[]>('/teams')
      .then((list) => Promise.all(list.map((t) => api<TeamDetail>(`/teams/${t.id}`))))
      .then((all) => { setTeams(all); setError(undefined) })
      .catch((e: Error) => setError(`Ekip ni bilo mogoče naložiti: ${e.message}`))
  }, [version])

  const me = session.get()?.playerId
  const value: Teams = {
    teams,
    error,
    nameOf: (id) => (id ? teams.find((t) => t.id === id)?.name ?? `Ekipa ${shortId(id)}` : 'TBD'),
    mine: teams.filter((t) => t.members.some((m) => m.playerId === me)),
    reload: () => setVersion((v) => v + 1),
  }
  return <TeamsContext value={value}>{children}</TeamsContext>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTeams = () => useContext(TeamsContext)!
