import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { ENTITIES } from '../lib/entities'
import { importFields, planImport, type ImportPlan } from '../lib/csv'
import { useLookup } from '../lib/hooks'
import { downloadCSV } from '../lib/format'
import type { EntityName } from '../lib/types'
import { Modal } from './ui'
import { useFeedback } from './feedback'

export function ImportModal({ entity, onClose }: { entity: EntityName; onClose: () => void }) {
  const cfg = ENTITIES[entity], { toast } = useFeedback(), qc = useQueryClient()
  const team = useLookup('team'), companies = useLookup('companies'), contacts = useLookup('contacts')
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [done, setDone] = useState<number | null>(null), [failed, setFailed] = useState<string[]>([])

  const read = async (file: File) => {
    setPlan(null)
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('CSV files are limited to 2 MB.')
      setPlan(planImport(entity, await file.text(), { team: team.options, companies: companies.options, contacts: contacts.options }))
    } catch (x) { toast((x as Error).message, 'err') }
  }
  const run = async () => {
    const bad: string[] = []; let added = 0
    setDone(0)
    for (const [i, row] of plan!.valid.entries()) {
      try { await repo.create(entity, row); added++ } catch (x) { bad.push(`${row[cfg.titleKey]}: ${(x as Error).message}`) }
      setDone(i + 1)
    }
    setFailed(bad); void qc.invalidateQueries()
    toast(`Imported ${added} of ${plan!.valid.length}`, bad.length ? 'err' : undefined)
    if (!bad.length) onClose()
  }
  const template = () => downloadCSV(`${entity}-template`, [Object.fromEntries(importFields(entity).map(f => [f.key, '']))])
  const running = done !== null && !!plan && done < plan.valid.length
  const problems = [...(plan?.errors ?? []), ...failed]

  return (
    <Modal title={`Import ${cfg.plural.toLowerCase()} from CSV`} onClose={running ? () => {} : onClose}
      foot={<><button className="btn" disabled={running} onClick={onClose}>{done === null ? 'Cancel' : 'Close'}</button>
        {done === null && <button className="btn primary" disabled={!plan?.valid.length} onClick={() => void run()}>Import {plan?.valid.length ?? 0} rows</button>}</>}>
      <div className="col" style={{ gap: 10 }}>
        <p className="muted small">The first row must hold column names. Dates use YYYY-MM-DD. Importing the same file twice creates duplicates. <a href="#" onClick={e => { e.preventDefault(); template() }}>Download template</a></p>
        <input type="file" accept=".csv,text/csv" aria-label="CSV file" disabled={done !== null} onChange={e => { const f = e.target.files?.[0]; if (f) void read(f) }} />
        {plan && <p><b>{plan.valid.length}</b> ready to import, <b>{plan.errors.length}</b> with problems.{!!plan.ignored.length && <span className="muted"> Ignored columns: {plan.ignored.join(', ')}</span>}</p>}
        {running && <p role="status">Importing {done} of {plan.valid.length}…</p>}
        {!!problems.length && <div className="small" style={{ maxHeight: 180, overflow: 'auto' }}>{problems.map((m, i) => <div key={i} className="err-t">{m}</div>)}</div>}
      </div>
    </Modal>
  )
}
