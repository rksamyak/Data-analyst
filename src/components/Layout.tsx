import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { useDebounced, useTheme } from '../lib/hooks'
import { ago } from '../lib/format'
import { Avatar, Icon } from './ui'

const NAV: [string, string, string][] = [
  ['/', 'Dashboard', 'home'], ['/leads', 'Leads', 'target'], ['/contacts', 'Contacts', 'users'], ['/calls', 'Calls', 'phone'], ['/companies', 'Companies', 'building'],
  ['/deals', 'Deals', 'deal'], ['/revenue', 'Revenue', 'chart'], ['/tasks', 'Tasks', 'check'], ['/team', 'Team', 'team'],
  ['/reports', 'Reports', 'chart'], ['/notifications', 'Notifications', 'bell'], ['/settings', 'Settings', 'cog'],
]
const MOBILE: [string, string, string][] = [['/', 'Home', 'home'], ['/leads', 'Leads', 'target'], ['/calls', 'Calls', 'phone'], ['/deals', 'Deals', 'deal'], ['/tasks', 'Tasks', 'check'], ['/settings', 'More', 'more']]

export function useNotifs() {
  return useQuery({ queryKey: ['notifications'], queryFn: () => repo.notifications.list(), refetchInterval: 60_000 })
}

function GlobalSearch() {
  const [q, setQ] = useState(''), dq = useDebounced(q.trim()), nav = useNavigate(), box = useRef<HTMLDivElement>(null)
  const res = useQuery({
    queryKey: ['gsearch', dq], enabled: dq.length > 1,
    queryFn: async () => (await Promise.all((['leads', 'contacts', 'companies', 'deals'] as const).map(async e => (await repo.page(e, { q: dq, page: 1, size: 3 })).rows.map(r => ({ e, r }))))).flat(),
  })
  useEffect(() => { const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setQ('') }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [])
  const go = (e: string, term: string) => { nav(`/${e === 'deals' ? 'deals' : e}?q=${encodeURIComponent(term)}`); setQ('') }
  return (
    <div className="search gsearch" style={{ position: 'relative', flex: 1 }} ref={box}>
      <span style={{ position: 'absolute', left: 11, top: 10, color: 'var(--muted)' }}><Icon n="search" /></span>
      <input className="input" placeholder="Search leads, contacts, companies, deals…" style={{ paddingLeft: 36 }} value={q} onChange={e => setQ(e.target.value)} aria-label="Global search" />
      {dq.length > 1 && q && (
        <div className="menu" style={{ left: 0, right: 'auto', width: '100%' }}>
          {res.isLoading ? <div className="skel" style={{ margin: 14 }} /> : !res.data?.length ? <div className="empty" style={{ padding: 20 }}>No matches</div>
            : res.data.map(({ e, r }) => <div key={e + r.id} className="list-i" style={{ cursor: 'pointer' }} onClick={() => go(e, String(r.name ?? r.title))}><span className="pill pri">{e}</span><b className="grow">{String(r.name ?? r.title)}</b></div>)}
        </div>)}
    </div>
  )
}

export default function Layout() {
  const { me, signOut } = useAuth(), qc = useQueryClient(), nav = useNavigate()
  const [theme, setTheme] = useTheme(), [bell, setBell] = useState(false), notifs = useNotifs()
  const [avatar, setAvatar] = useState<string | null>(null)
  const unread = notifs.data?.filter(n => !n.read).length ?? 0
  useEffect(() => repo.notifications.subscribe(() => { void qc.invalidateQueries({ queryKey: ['notifications'] }) }), [qc])
  useEffect(() => { let on = true; if (me?.avatarPath) void repo.profile.avatarUrl(me.avatarPath).then(u => { if (on) setAvatar(u) }); else setAvatar(null); return () => { on = false } }, [me?.avatarPath])
  useEffect(() => { if (!bell) return; const h = (e: MouseEvent) => { if (!(e.target as Element).closest('#bellwrap')) setBell(false) }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [bell])
  if (!me) return null
  return (
    <div id="app">
      <aside className="side">
        <div className="brand"><div className="logo">M</div><span>MyTechZ CRM</span></div>
        <nav className="nav" aria-label="Main">
          {NAV.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} title={l} className={({ isActive }) => (isActive ? 'on' : '')}><Icon n={i} /><span>{l}</span>{to === '/notifications' && unread > 0 && <b className="badge">{unread}</b>}</NavLink>)}
        </nav>
        <div className="side-foot row"><Avatar name={me.name} src={avatar} /><div className="who grow"><b>{me.name}</b><div className="muted small">{me.orgName} · {me.role}</div></div>
          <button className="icon-btn" onClick={() => void signOut()} title="Sign out" aria-label="Sign out"><Icon n="out" /></button></div>
      </aside>
      <div className="main">
        <header className="top">
          <GlobalSearch />
          <div style={{ position: 'relative' }} id="bellwrap">
            <button className="icon-btn" onClick={() => setBell(b => !b)} aria-label={`Notifications (${unread} unread)`}><Icon n="bell" />{unread > 0 && <span className="dot">{unread}</span>}</button>
            {bell && <div className="menu"><div className="row between" style={{ padding: '10px 0' }}><b>Notifications</b><a href="#" onClick={e => { e.preventDefault(); setBell(false); nav('/notifications') }}>View all</a></div>
              {!notifs.data?.length ? <div className="empty" style={{ padding: 20 }}>You’re all caught up</div> : notifs.data.slice(0, 6).map(n => <div className="list-i" key={n.id}><span className={'pill ' + n.kind} style={{ padding: 6 }}><Icon n={n.kind === 'err' ? 'alert' : n.kind === 'ok' ? 'check' : 'bell'} /></span><div className="grow"><b>{n.title}</b>{!n.read && <> <span className="badge" style={{ padding: '0 5px' }}>new</span></>}<div className="muted small">{n.body}</div></div><span className="muted small">{ago(n.at)}</span></div>)}</div>}
          </div>
          <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme"><Icon n="moon" /></button>
          <NavLink to="/settings" title="Profile"><Avatar name={me.name} src={avatar} /></NavLink>
        </header>
        <main className="page"><Outlet /></main>
      </div>
      <nav className="bottom" aria-label="Mobile">{MOBILE.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}><Icon n={i} />{l}</NavLink>)}</nav>
    </div>
  )
}
