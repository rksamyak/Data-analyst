import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { iso, today } from '../lib/format'
import type { Rec } from '../lib/types'
import { ErrorState, Icon, PageHeader } from '../components/ui'
import { EntityPage } from '../components/EntityPage'
import { EntityForm } from '../components/EntityForm'

function Calendar() {
  const { can } = useAuth()
  const [cur, setCur] = useState(() => { const d = new Date(); d.setDate(1); return d })
  const [form, setForm] = useState<Partial<Rec> | null>(null)
  const q = useQuery({ queryKey: ['all', 'tasks'], queryFn: () => repo.all('tasks') })
  const y = cur.getFullYear(), mo = cur.getMonth(), first = new Date(y, mo, 1).getDay(), dim = new Date(y, mo + 1, 0).getDate()
  const cells: Date[] = []
  for (let i = 0; i < first; i++) cells.push(new Date(y, mo, 1 - first + i))
  for (let d = 1; d <= dim; d++) cells.push(new Date(y, mo, d))
  while (cells.length % 7) cells.push(new Date(y, mo, dim + (cells.length - first - dim) + 1))
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const tasks = q.data ?? []
  const shift = (n: number) => setCur(c => new Date(c.getFullYear(), c.getMonth() + n, 1))
  return (
    <div className="card">
      <div className="card-h" style={{ paddingBottom: 14 }}><h2>{cur.toLocaleString('en', { month: 'long', year: 'numeric' })}</h2>
        <div className="row"><button className="btn sm" onClick={() => shift(-1)} aria-label="Previous month"><Icon n="chevL" /></button><button className="btn sm" onClick={() => { const d = new Date(); d.setDate(1); setCur(d) }}>Today</button><button className="btn sm" onClick={() => shift(1)} aria-label="Next month"><Icon n="chevR" /></button></div></div>
      {q.isLoading ? <div className="skel" style={{ height: 420, margin: 16 }} /> : (
        <div className="cal">{[...'SMTWTFS'].map((d, i) => <div key={i} className="dh">{d}</div>)}
          {cells.map(d => {
            const k = iso(d), ts = tasks.filter(t => t.due === k)
            return (
              <div key={k} className={'day' + (d.getMonth() !== mo ? ' out' : '') + (k === today() ? ' today' : '')} onClick={() => can('rep') && setForm({ due: k, type: 'Follow-up' })}>
                <span className="n">{d.getDate()}</span>
                {ts.slice(0, 3).map(t => <span key={t.id} className={'chip' + (t.status === 'Done' ? ' done' : t.priority === 'High' ? ' hi' : '')} onClick={e => { e.stopPropagation(); if (can('rep')) setForm(t) }}>{t.title}</span>)}
                {ts.length > 3 && <span className="muted small">+{ts.length - 3} more</span>}
              </div>)
          })}</div>)}
      {form && <EntityForm entity="tasks" initial={form} onClose={() => setForm(null)} />}
    </div>
  )
}

export default function Tasks() {
  const [mode, setMode] = useState<'list' | 'cal'>(() => (sessionStorage.mtz_tv as 'list' | 'cal') || 'list')
  const pick = (m: 'list' | 'cal') => { setMode(m); sessionStorage.mtz_tv = m }
  return (
    <>
      <PageHeader title="Tasks & follow-ups" sub="Never miss a follow-up">
        <div className="tabs" style={{ margin: 0, border: 0 }}><button className={mode === 'list' ? 'on' : ''} onClick={() => pick('list')}>List</button><button className={mode === 'cal' ? 'on' : ''} onClick={() => pick('cal')}>Calendar</button></div>
      </PageHeader>
      {mode === 'list' ? <EntityPage name="tasks" embedded /> : <Calendar />}
    </>
  )
}
