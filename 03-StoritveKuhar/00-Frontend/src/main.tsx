import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import './index.css'
import Layout from './components/Layout'
import LobbyPage from './pages/LobbyPage'
import TournamentsPage from './pages/TournamentsPage'
import TournamentDetailPage from './pages/TournamentDetailPage'
import TeamsPage from './pages/TeamsPage'
import MatchesPage from './pages/MatchesPage'
import LeaderboardPage from './pages/LeaderboardPage'
import ProfilePage from './pages/ProfilePage'
import StatusPage from './pages/StatusPage'
import LoginPage from './pages/LoginPage'

const router = createBrowserRouter([
  { path: '/prijava', element: <LoginPage /> },
  { path: '/status', element: <StatusPage /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <LobbyPage /> },
      { path: '/turnirji', element: <TournamentsPage /> },
      { path: '/turnirji/:id', element: <TournamentDetailPage /> },
      { path: '/ekipe', element: <TeamsPage /> },
      { path: '/tekme', element: <MatchesPage /> },
      { path: '/lestvice', element: <LeaderboardPage /> },
      { path: '/profil', element: <ProfilePage /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
