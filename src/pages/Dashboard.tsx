import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { STAGES, LEAD_STATUS } from '../lib/entities'
import { addDays, fmtD, lastMonths, money, moneyS, today } from '../lib/format'
import { useLookup } from '../lib/hooks'
import { Avatar, Card, Donut, EmptyState, ErrorState, HBars, Icon, Kpi, LineChart, PageHeader, Pill, SkelCards } from '../components/ui'
import { EntityForm } from '../components/EntityForm'

export default function Dashboard() {
  const { me, can } = useAuth(), team = useLookup('team'), [capture, setCapture] = useState(false)
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => repo.stats() })
  const leads = useQuery({ queryKey: ['page', 'leads', 'recent'], queryFn: () => repo.page('leads', { page: 1, size: 5 }) })
  const tasks = useQuery({ queryKey: ['page', 'tasks', 'upcoming'], queryFn: () => repo.page('tasks', { filters: {}, page: 1, size: 100, sort: { key: 'due', dir: 1 } }) })
  if (stats.isLoading) return <SkelCards />
  if (stats.error) return <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
  const s = stats.data!
  const rev = lastMonths(6).map(m => ({ l: m.label, v: s.monthlyRevenue.find(x => x.month === m.key)?.revenue ?? 0 }))
  const due = (tasks.data?.rows ?? []).filter(t => t.status !== 'Done' && t.due <= addDays(7)).slice(0, 5)
  return (
    <>
      <PageHeader title={`Welcome back, ${me?.name.split(' ')[0]} 👋`} sub="Here’s what’s happening across your pipeline.">
        {can('rep') && <button className="btn primary" onClick={() => setCapture(true)}><Icon n="plus" /> Capture lead</button>}
      </PageHeader>
      <div className="grid g4">
        <Kpi label="Total leads" value={s.totalLeads} /><Kpi label="Open pipeline" value={moneyS(s.openPipeline)} />
        <Kpi label="Revenue won" value={moneyS(s.wonRevenue)} /><Kpi label="Lead conversion" value={s.conversionPct + '%'} />
      </div>
      <div className="grid g21" style={{ marginTop: 16 }}>
        <Card title="Revenue won" right={<span className="muted small">Last 6 months</span>}><LineChart data={rev} fmt={moneyS} /></Card>
        <Card title="Leads by status"><Donut data={LEAD_STATUS.map(k => ({ l: k, v: s.leadsByStatus[k] ?? 0 }))} /></Card>
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card title="Pipeline by stage" right={<Link to="/deals">View board</Link>}><HBars fmt={moneyS} data={STAGES.slice(0, 4).map(k => ({ l: k, v: s.pipelineByStage[k] ?? 0 }))} /></Card>
        <Card title="Upcoming follow-ups" right={<Link to="/tasks">All tasks</Link>}>
          {tasks.isLoading ? <div className="skel" /> : !due.length ? <EmptyState icon="check" title="All caught up" msg="Nothing due this week." /> : due.map(t => (
            <div className="list-i" key={t.id}><span className={'pill ' + (t.due < today() ? 'err' : 'pri')}>{fmtD(t.due).replace(/ \d{4}/, '')}</span><div className="grow"><b>{t.title}</b><div className="muted small">{t.type} · {team.label(t.assignee)}</div></div><Pill v={t.priority} /></div>))}
        </Card>
      </div>
      <Card title="Recent leads" right={<Link to="/leads">View all</Link>} style={{ marginTop: 16 }}>
        {leads.isLoading ? <div className="skel" /> : leads.error ? <ErrorState error={leads.error} onRetry={() => leads.refetch()} /> : (
          <div className="tbl-wrap"><table><tbody>{leads.data!.rows.map(l => <tr key={l.id}><td><div className="row"><Avatar name={l.name} /><b>{l.name}</b></div></td><td className="hide-m">{l.company}</td><td><Pill v={l.status} /></td><td className="right mono">{money(l.value)}</td></tr>)}</tbody></table></div>)}
      </Card>
      {capture && <EntityForm entity="leads" title="Capture lead" onClose={() => setCapture(false)} />}
    </>
  )
}
