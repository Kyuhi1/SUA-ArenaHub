// Igre in statusi: kanonična imena iger so enaka kot v storitvah (velike črke).

export type Game = 'CS2' | 'LEAGUE OF LEGENDS' | 'ROCKET LEAGUE'

export type TournamentStatus = 'DRAFT' | 'REGISTRATION' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELLED'
export type MatchStatus = 'SCHEDULED' | 'READY' | 'IN_PROGRESS' | 'AWAITING_CONFIRMATION' | 'COMPLETED' | 'DISPUTED'

const TARGET = 'M12 2 V6 M12 18 V22 M2 12 H6 M18 12 H22 M12 5 A7 7 0 1 0 12 19 A7 7 0 1 0 12 5 Z M12 10.5 A1.5 1.5 0 1 0 12 13.5 A1.5 1.5 0 1 0 12 10.5 Z'
const SWORDS = 'M4 3 L16 15 M13 17 L18 12 M16 15 L20 19 M20 3 L8 15 M6 12 L11 17 M8 15 L4 19'
const BALL = 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 Z M12 8 L15.8 10.8 L14.3 15.2 H9.7 L8.2 10.8 Z M12 3 V8 M15.8 10.8 L20.5 9 M14.3 15.2 L17 19.5 M9.7 15.2 L7 19.5 M8.2 10.8 L3.5 9'

/** Barve, ikona in kratko ime za vsako igro. */
export const GAMES: Record<Game, { name: string; short: string; bg: string; fg: string; icon: string }> = {
  'CS2': { name: 'CS2', short: 'CS2', bg: '#2A1A0C', fg: '#FF7A1A', icon: TARGET },
  'LEAGUE OF LEGENDS': { name: 'League of Legends', short: 'LoL', bg: '#0B2422', fg: '#2DD4BF', icon: SWORDS },
  'ROCKET LEAGUE': { name: 'Rocket League', short: 'RL', bg: '#0E1C38', fg: '#60A5FA', icon: BALL },
}

/** Igra iz storitve; neznana igra (npr. VALORANT) dobi nevtralne barve. */
export const gameInfo = (game: string) =>
  GAMES[game as Game] ?? { name: game, short: game.slice(0, 4), bg: '#232C42', fg: '#C3CADB', icon: ICONS.all }

/** Oznaka, ozadje in barva značke za vsak status turnirja ali tekme. */
export const STATUS: Record<string, [string, string, string]> = {
  DRAFT: ['Osnutek', '#232C42', '#C3CADB'],
  REGISTRATION: ['Prijave odprte', '#103626', '#34D399'],
  IN_PROGRESS: ['V teku', '#3A1414', '#FF5A5A'],
  FINISHED: ['Končan', '#2A1A0C', '#FF9C55'],
  CANCELLED: ['Preklican', '#26262C', '#FCA5A5'],
  SCHEDULED: ['Načrtovana', '#232C42', '#C3CADB'],
  READY: ['Termin potrjen', '#0E1C38', '#60A5FA'],
  AWAITING_CONFIRMATION: ['Čaka potrditev', '#2A1A0C', '#FF9C55'],
  COMPLETED: ['Končana', '#2A1A0C', '#FF9C55'],
  DISPUTED: ['Spor', '#3A1414', '#FCA5A5'],
  UP: ['UP', '#103626', '#34D399'],
  DOWN: ['DOWN', '#3A1414', '#FF5A5A'],
}

/** Kratica iz imena ("Novo Mesto Ninjas" → "NM"). */
export const initials = (name: string) => {
  const words = name.split(/[ _]/).filter(Boolean)
  const caps = name.match(/[A-ZČŠŽ]/g) ?? []
  if (words.length > 1) return words.map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  return (caps.length > 1 ? caps.join('') : name).slice(0, 2).toUpperCase()
}

/** Poti splošnih ikon (24×24, obroba). */
export const ICONS = {
  target: 'M12 2 V6 M12 18 V22 M2 12 H6 M18 12 H22 M12 5 A7 7 0 1 0 12 19 A7 7 0 1 0 12 5 Z M12 10.5 A1.5 1.5 0 1 0 12 13.5 A1.5 1.5 0 1 0 12 10.5 Z',
  swords: 'M4 3 L16 15 M13 17 L18 12 M16 15 L20 19 M20 3 L8 15 M6 12 L11 17 M8 15 L4 19',
  ball: 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 Z M12 8 L15.8 10.8 L14.3 15.2 H9.7 L8.2 10.8 Z M12 3 V8 M15.8 10.8 L20.5 9 M14.3 15.2 L17 19.5 M9.7 15.2 L7 19.5 M8.2 10.8 L3.5 9',
  all: 'M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 H20 V20 H14 Z',
  trophy: 'M8 4 H16 V9 A4 4 0 0 1 8 9 Z M12 13 V17 M8 20 H16 M5 5 H8 V7 A2 2 0 0 1 5 7 Z M16 5 H19 V7 A2 2 0 0 1 16 7 Z',
  search: 'M11 4 A7 7 0 1 0 11 18 A7 7 0 1 0 11 4 Z M20 20 L16 16',
  lock: 'M6 11 H18 V20 H6 Z M8 11 V8 A4 4 0 0 1 16 8 V11',
  close: 'M6 6 L18 18 M18 6 L6 18',
} as const

