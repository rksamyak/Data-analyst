import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { STAGES } from '../lib/entities'
import { fmtD, money, moneyS } from '../lib/format'
import { useLookup } from '../lib/hooks'
import type { Rec } from '../lib/types'
import { Avatar, EmptyState, ErrorState, Icon, PageHeader, Pill, SkelRows } from '../components/ui'
import { EntityForm } from '../components/EntityForm'
import { EntityDetail } from '../components/EntityDetail'
import { useFeedback } from '../components/feedback'
import { ImportModal } from '../components/ImportModal'

export default function Deals() {
  const { can } = useAuth(), { toast } = useFeedback(), qc = useQueryClient()
  const [importing, setImporting] = useState(false)
  const team = useLookup('team'), companies = useLookup('companies')
  const [form, setForm] = useState(false), [open, setOpen] = useState<Rec | null>(null), [over, setOver] = useState('')
  const q = useQuery({ queryKey: ['all', 'deals'], queryFn: () => repo.all('deals') })
  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => repo.update('deals', id, { stage }),
    onMutate: async ({ id, stage }) => {
      await qc.cancelQueries({ queryKey: ['all', 'deals'] })
      const prev = qc.getQueryData<Rec[]>(['all', 'deals'])
      qc.setQueryData<Rec[]>(['all', 'deals'], d => d?.map(x => (x.id === id ? { ...x, stage } : x)))
      return { prev }
    },
    onError: (e: Error, _v, ctx) => { qc.setQueryData(['all', 'deals'], ctx?.prev); toast(e.message, 'err') },
    onSuccess: (_r, v) => toast('Moved to ' + v.stage),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['all', 'deals'] }); void qc.invalidateQueries({ queryKey: ['stats'] }) },
  })
  if (q.isLoading) return <><PageHeader title="Deals pipeline" /><div className="card"><SkelRows /></div></>
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const deals = q.data!
  const openAmt = deals.filter(d => !['Won', 'Lost'].includes(d.stage)).reduce((a, d) => a + Number(d.amount), 0)
  return (
    <>
      <PageHeader title="Deals pipeline" sub={`Drag cards between stages · ${deals.length} deals · ${moneyS(openAmt)} open`}>
        {can('rep') && <button className="btn" onClick={() => setImporting(true)}>Import CSV</button>}
        {can('rep') && <button className="btn primary" onClick={() => setForm(true)}><Icon n="plus" /> Add deal</button>}
      </PageHeader>
      {!deals.length ? <div className="card"><EmptyState icon="deal" title="No deals yet" msg="Create a deal to start building your pipeline." action={can('rep') && <button className="btn primary" onClick={() => setForm(true)}><Icon n="plus" /> Add deal</button>} /></div> : (
        <div className="board">{STAGES.map(s => {
          const ds = deals.filter(d => d.stage === s)
          return (
            <div key={s} className={'lane' + (over === s ? ' over' : '')} onDragOver={e => { if (can('rep')) { e.preventDefault(); setOver(s) } }} onDragLeave={() => setOver('')}
              onDrop={e => { e.preventDefault(); setOver(''); const id = e.dataTransfer.getData('text/plain'); const d = deals.find(x => x.id === id); if (d && d.stage !== s) move.mutate({ id, stage: s }) }}>
              <div className="lane-h"><span><Pill v={s} /> <span className="muted small">{ds.length}</span></span><span className="small mono muted">{moneyS(ds.reduce((a, d) => a + Number(d.amount), 0))}</span></div>
              {ds.map(d => (
                <div key={d.id} className="deal" draggable={can('rep')} onDragStart={e => e.dataTransfer.setData('text/plain', d.id)} onClick={() => setOpen(d)}>
                  <div className="amt mono">{money(d.amount)}</div><div style={{ margin: '3px 0' }}><b>{d.title}</b></div><div className="muted small">{companies.label(d.company)}</div>
                  <div className="row between" style={{ marginTop: 10 }}><span className="small muted">{fmtD(d.closeDate).replace(/ \d{4}/, '')}</span><Avatar name={team.label(d.owner)} /></div>
                  {can('rep') && <select className="input" style={{ height: 30, marginTop: 8, fontSize: 12 }} aria-label="Move deal" value={d.stage} onClick={e => e.stopPropagation()} onChange={e => move.mutate({ id: d.id, stage: e.target.value })}>{STAGES.map(x => <option key={x}>{x}</option>)}</select>}
                </div>))}
              {!ds.length && <div className="muted small" style={{ padding: 14, textAlign: 'center' }}>Drop deals here</div>}
            </div>)
        })}</div>)}
      {importing && <ImportModal entity="deals" onClose={() => setImporting(false)} />}
      {form && <EntityForm entity="deals" onClose={() => setForm(false)} />}
      {open && <EntityDetail entity="deals" rec={open} onClose={() => setOpen(null)} />}
    </>
  )
}
