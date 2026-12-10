import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider'
import Layout from './components/Layout'

// Each page is downloaded the first time it is opened.
const Login = lazy(() => import('./pages/Login'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Calls = lazy(() => import('./pages/Calls'))
const Deals = lazy(() => import('./pages/Deals'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Team = lazy(() => import('./pages/Team'))
const Revenue = lazy(() => import('./pages/Revenue'))
const Reports = lazy(() => import('./pages/Reports'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Settings = lazy(() => import('./pages/Settings'))
const EntityPage = lazy(() => import('./components/EntityPage').then(m => ({ default: m.EntityPage })))

function Protected() {
  const { me, loading } = useAuth(), loc = useLocation()
  if (loading) return <div style={{ padding: 40 }} aria-busy="true"><div className="skel" style={{ width: 200, height: 24 }} /></div>
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  return <Outlet />
}

export default function App() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }} aria-busy="true"><div className="skel" style={{ width: 200, height: 24 }} /></div>}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="leads" element={<EntityPage name="leads" key="leads" />} />
          <Route path="contacts" element={<EntityPage name="contacts" key="contacts" />} />
          <Route path="companies" element={<EntityPage name="companies" key="companies" />} />
          <Route path="calls" element={<Calls />} />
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
    </Suspense>
  )
}
