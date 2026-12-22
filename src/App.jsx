import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import AuthProvider from './components/AuthProvider.jsx'
import LoginPage from './pages/LoginPage.jsx'

const PrivateRoute = lazy(() => import('./components/PrivateRoute.jsx'))
const AppLayout = lazy(() => import('./components/AppLayout.jsx'))
const ChallengeDetailPage = lazy(() => import('./pages/ChallengeDetailPage.jsx'))
const ChallengesPage = lazy(() => import('./pages/ChallengesPage.jsx'))
const HistoryPage = lazy(() => import('./pages/HistoryPage.jsx'))
const HomePage = lazy(() => import('./pages/HomePage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))
const ParticipantDetailPage = lazy(() => import('./pages/ParticipantDetailPage.jsx'))
const ParticipantsPage = lazy(() => import('./pages/ParticipantsPage.jsx'))
const RulesPage = lazy(() => import('./pages/RulesPage.jsx'))
const ReviewsPage = lazy(() => import('./pages/ReviewsPage.jsx'))
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const RivalriesPage = lazy(() => import('./pages/RivalriesPage.jsx'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.jsx'))
const HallOfFamePage = lazy(() => import('./pages/HallOfFamePage.jsx'))

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="recuperar" element={<LoginPage mode="request" />} />
        <Route path="nova-contrasenya" element={<LoginPage mode="reset" />} />
        <Route element={
          <Suspense fallback={<p className="p-8 text-center" role="status">Carregant la competició…</p>}>
            <PrivateRoute />
          </Suspense>
        }>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="reptes" element={<ChallengesPage />} />
            <Route path="reptes/:challengeId" element={<ChallengeDetailPage />} />
            <Route path="participants" element={<ParticipantsPage />} />
            <Route path="participants/:participantId" element={<ParticipantDetailPage />} />
            <Route path="historial" element={<HistoryPage />} />
            <Route path="rivalitats" element={<RivalriesPage />} />
            <Route path="notificacions" element={<NotificationsPage />} />
            <Route path="palmares" element={<HallOfFamePage />} />
            <Route path="duels" element={<ChallengesPage />} />
            <Route path="validacions" element={<ReviewsPage />} />
            <Route path="administracio" element={<AdminPage />} />
            <Route path="reglament" element={<RulesPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
