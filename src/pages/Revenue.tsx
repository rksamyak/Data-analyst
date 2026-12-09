import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { downloadCSV, fmtD, lastMonths, money, moneyS } from '../lib/format'
import { useLookup } from '../lib/hooks'
import { BarChart, Card, ErrorState, HBars, Icon, Kpi, PageHeader, SkelCards, EmptyState } from '../components/ui'

/** Workflow step: Deals / Pipeline -> Revenue Tracking */
export default function Revenue() {
  const team = useLookup('team'), companies = useLookup('companies')
  const q = useQuery({ queryKey: ['all', 'deals'], queryFn: () => repo.all('deals') })
  if (q.isLoading) return <SkelCards />
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const deals = q.data!, sum = (r: typeof deals) => r.reduce((a, d) => a + Number(d.amount || 0), 0)
  const won = deals.filter(d => d.stage === 'Won'), open = deals.filter(d => !['Won', 'Lost'].includes(d.stage))
  const forecast = open.reduce((a, d) => a + Number(d.amount) * Number(d.probability) / 100, 0)
  const when = (d: (typeof deals)[number]) => String(d.closedAt || d.closeDate || d.created).slice(0, 7)
  const monthly = lastMonths(6).map(m => ({ l: m.label, v: sum(won.filter(d => when(d) === m.key)) }))
  const byOwner = team.options.map(t => ({ l: t.label.split(' ')[0], v: sum(won.filter(d => d.owner === t.id)) })).filter(x => x.v > 0)
  return (
    <>
      <PageHeader title="Revenue tracking" sub="Closed-won revenue and forecast from your pipeline">
        <button className="btn" onClick={() => { if (!downloadCSV('won-deals', won)) alert('No won deals yet') }}><Icon n="download" /> Export</button>
      </PageHeader>
      <div className="grid g4">
        <Kpi label="Revenue won" value={moneyS(sum(won))} /><Kpi label="Open pipeline" value={moneyS(sum(open))} />
        <Kpi label="Weighted forecast" value={moneyS(forecast)} /><Kpi label="Avg. won deal" value={moneyS(won.length ? sum(won) / won.length : 0)} />
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card title="Won revenue per month"><BarChart data={monthly} fmt={moneyS} color="#10b981" /></Card>
        <Card title="Revenue by rep">{byOwner.length ? <HBars data={byOwner} fmt={moneyS} /> : <p className="muted">No closed deals yet.</p>}</Card>
      </div>
      <Card title="Won deals" style={{ marginTop: 16 }}>
        {!won.length ? <EmptyState icon="deal" title="No won deals yet" msg="Move a deal to Won to see revenue here." /> :
          <div className="tbl-wrap"><table><thead><tr><th>Deal</th><th>Company</th><th>Owner</th><th>Closed</th><th className="right">Amount</th></tr></thead>
            <tbody>{[...won].sort((a, b) => String(b.closedAt || b.closeDate).localeCompare(String(a.closedAt || a.closeDate))).map(d => <tr key={d.id}><td><b>{d.title}</b></td><td>{companies.label(d.company)}</td><td>{team.label(d.owner)}</td><td>{fmtD(d.closedAt || d.closeDate)}</td><td className="right mono">{money(d.amount)}</td></tr>)}</tbody></table></div>}
      </Card>
    </>
  )
}
