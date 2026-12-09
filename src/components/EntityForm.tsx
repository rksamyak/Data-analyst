import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { ENTITIES, validate, type Field } from '../lib/entities'
import { useLookup } from '../lib/hooks'
import type { EntityName, Rec } from '../lib/types'
import { Modal } from './ui'
import { useFeedback } from './feedback'

function Input({ f, value, onChange, error }: { f: Field; value: any; onChange: (v: string) => void; error?: string }) {
  const lk = useLookup(f.lookup ?? 'team')
  let el
  if (f.type === 'select') {
    const opts = f.lookup ? lk.options.map(o => ({ v: o.id, l: o.label })) : (f.options ?? []).map(o => ({ v: o, l: o }))
    el = <select className="input" value={value ?? ''} onChange={e => onChange(e.target.value)} aria-invalid={!!error}><option value="">{f.lookup && lk.loading ? 'Loading…' : 'Select…'}</option>{opts.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
  } else if (f.type === 'textarea') el = <textarea className="input" value={value ?? ''} onChange={e => onChange(e.target.value)} aria-invalid={!!error} />
  else el = <input className="input" type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} value={value ?? ''} disabled={f.readOnly} onChange={e => onChange(e.target.value)} aria-invalid={!!error} />
  return <div className={f.full ? 'full' : ''}><label className="f">{f.label}{f.req ? ' *' : ''}</label>{el}{error && <div className="err-t">{error}</div>}</div>
}

export function EntityForm({ entity, initial = {}, title, onClose, onSaved }: { entity: EntityName; initial?: Partial<Rec>; title?: string; onClose: () => void; onSaved?: (r: Rec) => void }) {
  const cfg = ENTITIES[entity], edit = !!initial.id
  const { toast } = useFeedback(), qc = useQueryClient()
  const [vals, setVals] = useState<Record<string, any>>(() => Object.fromEntries(cfg.fields.map(f => [f.key, initial[f.key] ?? f.def ?? ''])))
  const [errs, setErrs] = useState<Record<string, string>>({})
  const m = useMutation({
    mutationFn: (data: Record<string, any>) => (edit ? repo.update(entity, initial.id!, data) : repo.create(entity, data)),
    onSuccess: r => { void qc.invalidateQueries(); toast(`${cfg.label} ${edit ? 'updated' : 'created'}`); onSaved?.(r); onClose() },
    onError: (e: Error) => toast(e.message, 'err'),
  })
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const { data, errors, ok } = validate(entity, vals)
    setErrs(errors); if (ok) m.mutate(data)
  }
  return (
    <Modal title={title ?? `${edit ? 'Edit' : 'New'} ${cfg.label.toLowerCase()}`} onClose={onClose}
      foot={<><button className="btn" onClick={onClose} type="button">Cancel</button><button className="btn primary" form="ef" disabled={m.isPending}>{m.isPending ? 'Saving…' : edit ? 'Save changes' : 'Create'}</button></>}>
      <form id="ef" className="form-grid" onSubmit={submit} noValidate>
        {cfg.fields.filter(f => !f.hidden).map(f => <Input key={f.key} f={f} value={vals[f.key]} error={errs[f.key]} onChange={v => setVals(s => ({ ...s, [f.key]: v }))} />)}
      </form>
    </Modal>
  )
}
