// Statični testni podatki za postavitev strani.
// V naslednjem koraku jih zamenjajo klici storitev prek Gatewaya.
import type { Game, MatchStatus, TournamentStatus } from './games'

export interface Team { id: string; name: string; game: Game; captain: string; members: number; elo: number; wl: string; trend: number }
export interface Tournament {
  id: string; name: string; game: Game; status: TournamentStatus
  minTeams: number; maxTeams: number; deadline: string; teams: string[]; note: string
}
export interface Match {
  id: string; tournament: string; round: string; game: Game; status: MatchStatus
  teamA: string; teamB: string; scoreA?: number; scoreB?: number; when: string
}
export interface Player { nick: string; role: string; online: 'online' | 'ingame' | 'away' }

/** Prijavljeni igralec (do povezave s Player & Auth Service). */
export const ME = { nick: 'NovaStrike', team: 'Novo Mesto Ninjas', level: 12, region: 'Štajerska', mainGame: 'CS2' as Game }

const team = (n: number) => `a0000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`

export const TEAMS: Team[] = [
  { id: team(1), name: 'Ljubljana Lions', game: 'CS2', captain: 'Leo', members: 6, elo: 1339, wl: '12 / 5', trend: 9 },
  { id: team(2), name: 'Maribor Wolves', game: 'CS2', captain: 'Volk', members: 5, elo: 1281, wl: '9 / 8', trend: -18 },
  { id: team(3), name: 'Celje Cobras', game: 'CS2', captain: 'Krt', members: 5, elo: 1388, wl: '14 / 3', trend: 18 },
  { id: team(4), name: 'Koper Krakens', game: 'CS2', captain: 'Morje', members: 5, elo: 1310, wl: '10 / 6', trend: 4 },
  { id: team(5), name: 'Novo Mesto Ninjas', game: 'CS2', captain: 'NovaStrike', members: 5, elo: 1240, wl: '8 / 7', trend: 12 },
  { id: team(6), name: 'Bled Dragons', game: 'LEAGUE OF LEGENDS', captain: 'Zmaj', members: 5, elo: 1409, wl: '11 / 2', trend: 15 },
  { id: team(7), name: 'Piran Pirates', game: 'LEAGUE OF LEGENDS', captain: 'Kapitan', members: 5, elo: 1361, wl: '9 / 4', trend: 6 },
  { id: team(8), name: 'Kamnik Knights', game: 'LEAGUE OF LEGENDS', captain: 'Vitez', members: 5, elo: 1220, wl: '6 / 7', trend: -15 },
  { id: team(9), name: 'Ptuj Pilots', game: 'ROCKET LEAGUE', captain: 'Pilot', members: 3, elo: 1260, wl: '10 / 4', trend: 16 },
  { id: team(10), name: 'Kranj Comets', game: 'ROCKET LEAGUE', captain: 'Komet', members: 4, elo: 1250, wl: '9 / 5', trend: 3 },
  { id: team(11), name: 'Velenje Vipers', game: 'ROCKET LEAGUE', captain: 'Gad', members: 3, elo: 1110, wl: '4 / 9', trend: -16 },
]

export const TOURNAMENTS: Tournament[] = [
  { id: 'c0000000-0000-4000-8000-000000000001', name: 'FERI CS2 Winter Cup', game: 'CS2', status: 'REGISTRATION', minTeams: 2, maxTeams: 8, deadline: '22. 12. 2026', teams: ['Ljubljana Lions', 'Maribor Wolves', 'Novo Mesto Ninjas'], note: 'single elim.' },
  { id: 'c0000000-0000-4000-8000-000000000004', name: 'Študentska CS2 liga', game: 'CS2', status: 'IN_PROGRESS', minTeams: 4, maxTeams: 8, deadline: '1. 12. 2026', teams: ['Celje Cobras', 'Ljubljana Lions', 'Koper Krakens', 'Maribor Wolves'], note: 'finale v nedeljo ob 19.00' },
  { id: 'c0000000-0000-4000-8000-000000000005', name: 'Ljubljana RL Showdown', game: 'ROCKET LEAGUE', status: 'REGISTRATION', minTeams: 4, maxTeams: 8, deadline: '12. 12. 2026', teams: ['Ptuj Pilots', 'Kranj Comets', 'Velenje Vipers'], note: 'min. 4 ekipe' },
  { id: 'c0000000-0000-4000-8000-000000000006', name: 'Bled LoL Clash', game: 'LEAGUE OF LEGENDS', status: 'REGISTRATION', minTeams: 4, maxTeams: 8, deadline: '10. 12. 2026', teams: ['Bled Dragons', 'Piran Pirates', 'Kamnik Knights'], note: 'skoraj polno' },
  { id: 'c0000000-0000-4000-8000-000000000003', name: 'Rocket League LAN Party', game: 'ROCKET LEAGUE', status: 'DRAFT', minTeams: 4, maxTeams: 16, deadline: '29. 12. 2026', teams: [], note: 'tvoj osnutek' },
  { id: 'c0000000-0000-4000-8000-000000000002', name: 'Maribor LoL League', game: 'LEAGUE OF LEGENDS', status: 'CANCELLED', minTeams: 4, maxTeams: 8, deadline: '22. 12. 2026', teams: [], note: 'preklican' },
  { id: 'c0000000-0000-4000-8000-000000000007', name: 'FERI Autumn Cup', game: 'CS2', status: 'FINISHED', minTeams: 2, maxTeams: 8, deadline: '1. 11. 2026', teams: ['Celje Cobras', 'Ljubljana Lions', 'Koper Krakens', 'Maribor Wolves'], note: 'prvak Celje Cobras' },
]

export const MATCHES: Match[] = [
  { id: 'd0000000-0000-4000-8000-000000000001', tournament: 'FERI CS2 Winter Cup', round: '1. krog', game: 'CS2', status: 'SCHEDULED', teamA: 'Novo Mesto Ninjas', teamB: 'Ljubljana Lions', when: 'Sobota 27. 12. ob 18.00' },
  { id: 'd0000000-0000-4000-8000-000000000002', tournament: 'Študentska CS2 liga', round: 'Polfinale', game: 'CS2', status: 'LIVE', teamA: 'Ljubljana Lions', teamB: 'Koper Krakens', scoreA: 11, scoreB: 8, when: 'V živo od 20.15' },
  { id: 'd0000000-0000-4000-8000-000000000003', tournament: 'Študentska CS2 liga', round: 'Polfinale', game: 'CS2', status: 'COMPLETED', teamA: 'Celje Cobras', teamB: 'Maribor Wolves', scoreA: 16, scoreB: 9, when: 'Končano včeraj' },
  { id: 'd0000000-0000-4000-8000-000000000004', tournament: 'Ljubljana RL Showdown', round: 'Prijateljska', game: 'ROCKET LEAGUE', status: 'COMPLETED', teamA: 'Ptuj Pilots', teamB: 'Velenje Vipers', scoreA: 3, scoreB: 1, when: 'Končano 2. 12.' },
  { id: 'd0000000-0000-4000-8000-000000000005', tournament: 'Bled LoL Clash', round: '1. krog', game: 'LEAGUE OF LEGENDS', status: 'SCHEDULED', teamA: 'Bled Dragons', teamB: 'Kamnik Knights', when: 'Nedelja 14. 12. ob 17.00' },
]

export const ROSTER: Player[] = [
  { nick: 'NovaStrike', role: 'Kapetan', online: 'online' },
  { nick: 'Hiro', role: 'Entry', online: 'ingame' },
  { nick: 'Vesna', role: 'Support', online: 'online' },
  { nick: 'Luka_K', role: 'AWP', online: 'away' },
  { nick: 'Tjaša', role: 'Lurker', online: 'online' },
]

/** Elo rating ekipe po imenu (do povezave z Rating Service). */
export const eloOf = (name: string) => TEAMS.find((t) => t.name === name)?.elo ?? 1000
export const teamByName = (name: string) => TEAMS.find((t) => t.name === name)
