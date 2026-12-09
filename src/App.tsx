import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider'
import Layout from './components/Layout'
import { EntityPage } from './components/EntityPage'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Deals from './pages/Deals'
import Tasks from './pages/Tasks'
import Team from './pages/Team'
import Revenue from './pages/Revenue'
import Reports from './pages/Reports'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'

function Protected() {
  const { me, loading } = useAuth(), loc = useLocation()
  if (loading) return <div style={{ padding: 40 }} aria-busy="true"><div className="skel" style={{ width: 200, height: 24 }} /></div>
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="leads" element={<EntityPage name="leads" key="leads" />} />
          <Route path="contacts" element={<EntityPage name="contacts" key="contacts" />} />
          <Route path="companies" element={<EntityPage name="companies" key="companies" />} />
          <Route path="deals" element={<Deals />} />
          <Route path="revenue" element={<Revenue />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="team" element={<Team />} />
          <Route path="reports" element={<Reports />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
