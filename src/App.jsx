import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import AuthProvider from './components/AuthProvider.jsx'
import LoginPage from './pages/LoginPage.jsx'

const PrivateRoute = lazy(() => import('./components/PrivateRoute.jsx'))
const AppLayout = lazy(() => import('./components/AppLayout.jsx'))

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
          <Route path="reptes/:challengeId" element={<AppLayout />} />
          <Route path="participants/:participantId" element={<AppLayout />} />
          <Route path="*" element={<AppLayout />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
