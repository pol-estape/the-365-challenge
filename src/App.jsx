import { Route, Routes } from 'react-router'
import AppLayout from './components/AppLayout.jsx'
import ChallengeDetailPage from './pages/ChallengeDetailPage.jsx'
import ChallengesPage from './pages/ChallengesPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import HomePage from './pages/HomePage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import ParticipantDetailPage from './pages/ParticipantDetailPage.jsx'
import ParticipantsPage from './pages/ParticipantsPage.jsx'
import RulesPage from './pages/RulesPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="reptes" element={<ChallengesPage />} />
        <Route path="reptes/:challengeId" element={<ChallengeDetailPage />} />
        <Route path="participants" element={<ParticipantsPage />} />
        <Route path="participants/:participantId" element={<ParticipantDetailPage />} />
        <Route path="historial" element={<HistoryPage />} />
        <Route path="reglament" element={<RulesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
