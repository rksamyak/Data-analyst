import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { LEAD_SOURCES, LEAD_STATUS, STAGES } from '../lib/entities'
import { downloadCSV, lastMonths, moneyS } from '../lib/format'
import { useLookup } from '../lib/hooks'
import { BarChart, Card, Donut, ErrorState, HBars, Icon, Kpi, PageHeader, SkelCards } from '../components/ui'

export default function Reports() {
  const [range, setRange] = useState(6), team = useLookup('team')
  const leads = useQuery({ queryKey: ['all', 'leads'], queryFn: () => repo.all('leads') })
  const deals = useQuery({ queryKey: ['all', 'deals'], queryFn: () => repo.all('deals') })
  const tasks = useQuery({ queryKey: ['all', 'tasks'], queryFn: () => repo.all('tasks') })
  const err = leads.error ?? deals.error ?? tasks.error
  if (err) return <ErrorState error={err} onRetry={() => { void leads.refetch(); void deals.refetch(); void tasks.refetch() }} />
  if (!leads.data || !deals.data || !tasks.data) return <SkelCards />
  const L = leads.data, D = deals.data, T = tasks.data
  const won = D.filter(d => d.stage === 'Won'), lost = D.filter(d => d.stage === 'Lost')
  const winRate = won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) : 0
  const months = lastMonths(range)
  const perMonth = months.map(m => ({ l: m.label, v: L.filter(x => String(x.created).slice(0, 7) === m.key).length }))
  const bySource = LEAD_SOURCES.map(s => ({ l: s, v: L.filter(x => x.source === s).length }))
  const funnel = LEAD_STATUS.map(s => ({ l: s, v: L.filter(x => x.status === s).length }))
  const board = team.options.map(t => ({ l: t.label.split(' ')[0], v: D.filter(d => d.owner === t.id && d.stage === 'Won').reduce((a, d) => a + Number(d.amount), 0) })).filter(x => x.v > 0)
  return (
    <>
      <PageHeader title="Reports & analytics" sub="Performance across leads, deals and team">
        <select className="input" style={{ width: 'auto' }} value={range} onChange={e => setRange(+e.target.value)} aria-label="Range"><option value={6}>Last 6 months</option><option value={3}>Last 3 months</option></select>
        <button className="btn" onClick={() => downloadCSV('leads-report', L)}><Icon n="download" /> Leads CSV</button>
        <button className="btn" onClick={() => downloadCSV('deals-report', D)}><Icon n="download" /> Deals CSV</button>
      </PageHeader>
      <div className="grid g4">
        <Kpi label="Win rate" value={winRate + '%'} /><Kpi label="Avg deal size" value={moneyS(D.length ? D.reduce((a, d) => a + Number(d.amount), 0) / D.length : 0)} />
        <Kpi label="Tasks completed" value={`${T.filter(t => t.status === 'Done').length}/${T.length}`} /><Kpi label="Leads converted" value={`${L.filter(l => l.convertedContactId).length}/${L.length}`} />
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card title="New leads per month"><BarChart data={perMonth} color="#0ea5e9" /></Card>
        <Card title="Revenue by rep">{board.length ? <HBars data={board} fmt={moneyS} /> : <p className="muted">No closed deals yet.</p>}</Card>
        <Card title="Lead sources"><Donut data={bySource} /></Card>
        <Card title="Lead funnel"><HBars data={funnel} /></Card>
        <Card title="Deal stages"><HBars data={STAGES.map(s => ({ l: s, v: D.filter(d => d.stage === s).length }))} /></Card>
      </div>
    </>
  )
}
