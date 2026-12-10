import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { repo } from '../data'
import { ENTITIES, LEAD_STATUS, type Field } from '../lib/entities'
import { addDays, ago, fmtD, money } from '../lib/format'
import { useLookup } from '../lib/hooks'
import type { Attachment, EntityName, Rec } from '../lib/types'
import { useAuth } from '../auth/AuthProvider'
import { EmptyState, ErrorState, Icon, Modal, Pill, SkelRows } from './ui'
import { useFeedback } from './feedback'
import { EntityForm } from './EntityForm'
import { CallHistory } from './CallHistory'

function FieldValue({ f, rec }: { f: Field; rec: Rec }) {
  const lk = useLookup(f.lookup ?? 'team')
  const v = rec[f.key]
  if (v === '' || v == null) return <>—</>
  if (f.lookup) return <>{lk.label(v)}</>
  if (f.type === 'date') return <>{fmtD(v)}</>
  if (f.type === 'number') return <>{/amount|value|revenue/i.test(f.key) ? money(v) : String(v)}</>
  if (f.enum || f.key === 'status') return <Pill v={String(v)} />
  return <>{String(v)}</>
}

function ConvertModal({ lead, onClose, onDone }: { lead: Rec; onClose: () => void; onDone: (contactId: string) => void }) {
  const { toast } = useFeedback(), qc = useQueryClient()
  const [mk, setMk] = useState(true), [title, setTitle] = useState(`${lead.company || lead.name} – new deal`), [amount, setAmount] = useState(String(lead.value ?? ''))
  const m = useMutation({
    mutationFn: () => repo.convertLead(lead.id, mk && title.trim() ? { title, amount: amount === '' ? undefined : Number(amount) } : undefined),
    onSuccess: r => { void qc.invalidateQueries(); toast(r.already ? 'Already converted' : 'Converted to customer'); onDone(r.contactId) },
    onError: (e: Error) => toast(e.message, 'err'),
  })
  return (
    <Modal title="Convert to customer" onClose={onClose} foot={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending ? 'Converting…' : 'Convert'}</button></>}>
      <p className="muted" style={{ marginBottom: 14 }}>This creates a <b>contact</b>{lead.company ? <> and a <b>company</b> ({lead.company})</> : null}, and marks the lead as won.</p>
      <label className="row" style={{ marginBottom: 12 }}><input type="checkbox" checked={mk} onChange={e => setMk(e.target.checked)} /> Also create a deal in the pipeline</label>
      {mk && <div className="form-grid"><div className="full"><label className="f">Deal title</label><input className="input" value={title} onChange={e => setTitle(e.target.value)} /></div><div><label className="f">Amount (₹)</label><input className="input" type="number" min={0} value={amount} onChange={e => setAmount(e.target.value)} /></div></div>}
    </Modal>
  )
}

function LeadWorkflow({ rec, setRec }: { rec: Rec; setRec: (r: Rec) => void }) {
  const { can } = useAuth(), { toast } = useFeedback(), qc = useQueryClient(), nav = useNavigate()
  const team = useLookup('team')
  const [followUp, setFollowUp] = useState(false), [convert, setConvert] = useState(false)
  const tasks = useQuery({ queryKey: ['page', 'tasks', 'lead', rec.id], queryFn: () => repo.page('tasks', { filters: { leadId: rec.id }, page: 1, size: 50 }) })
  const upd = useMutation({
    mutationFn: (v: Record<string, any>) => repo.update('leads', rec.id, v),
    onSuccess: r => { setRec(r); void qc.invalidateQueries() },
    onError: (e: Error) => toast(e.message, 'err'),
  })
  const converted = !!rec.convertedContactId
  const steps = [
    { l: 'Captured', done: true }, { l: 'Assigned', done: !!rec.owner }, { l: 'Tracking', done: rec.status !== 'New' },
    { l: 'Follow-up', done: (tasks.data?.total ?? 0) > 0 }, { l: 'Customer', done: converted },
  ]
  return (
    <>
      <ol style={{ display: 'flex', gap: 6, listStyle: 'none', padding: 0, margin: '0 0 16px', flexWrap: 'wrap' }} aria-label="Lead progress">
        {steps.map((s, i) => <li key={s.l} className={'pill ' + (s.done ? 'ok' : '')} style={{ flex: '1 1 90px', justifyContent: 'center' }}>{s.done ? '✓' : i + 1} {s.l}</li>)}
      </ol>
      {can('rep') && (
        <div className="card card-b" style={{ marginBottom: 16, background: 'var(--surface2)' }}>
          <div className="form-grid">
            <div><label className="f">Assign to</label>
              <select className="input" value={rec.owner ?? ''} disabled={upd.isPending} onChange={e => upd.mutate({ owner: e.target.value })}><option value="">Unassigned</option>{team.options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></div>
            <div><label className="f">Status</label>
              <select className="input" value={rec.status} disabled={upd.isPending || converted} onChange={e => upd.mutate({ status: e.target.value })}>{LEAD_STATUS.map(s => <option key={s}>{s}</option>)}</select></div>
          </div>
          <div className="row wrap" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => setFollowUp(true)}><Icon n="cal" /> Schedule follow-up</button>
            {converted
              ? <button className="btn" onClick={() => nav('/contacts?q=' + encodeURIComponent(rec.name))}><Icon n="users" /> View customer</button>
              : <button className="btn primary" onClick={() => setConvert(true)}><Icon n="check" /> Convert to customer</button>}
          </div>
        </div>
      )}
      <h3 style={{ margin: '4px 0 8px' }}>Follow-ups</h3>
      {tasks.isLoading ? <SkelRows n={2} /> : tasks.error ? <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} />
        : !tasks.data?.rows.length ? <p className="muted small">No follow-ups scheduled.</p>
        : tasks.data.rows.map(t => (
          <div className="list-i" key={t.id}><Pill v={t.status} /><div className="grow"><b>{t.title}</b><div className="muted small">{t.type} · due {fmtD(t.due)} · {team.label(t.assignee)}</div></div>
            {t.status !== 'Done' && can('rep') && <button className="btn sm" onClick={() => { void repo.update('tasks', t.id, { status: 'Done' }).then(() => qc.invalidateQueries()).catch((e: Error) => toast(e.message, 'err')) }}>Mark done</button>}
          </div>))}
      {followUp && <EntityForm entity="tasks" title="Schedule follow-up" initial={{ title: `Follow up with ${rec.name}`, type: 'Follow-up', due: addDays(2), leadId: rec.id, assignee: rec.owner || '' }} onClose={() => setFollowUp(false)} />}
      {convert && <ConvertModal lead={rec} onClose={() => setConvert(false)} onDone={() => { setConvert(false); setRec({ ...rec, status: 'Won', convertedContactId: 'x' }) }} />}
    </>
  )
}

function ActivityTab({ entity, id }: { entity: EntityName; id: string }) {
  const { can } = useAuth(), { toast } = useFeedback(), qc = useQueryClient(), team = useLookup('team')
  const [note, setNote] = useState('')
  const q = useQuery({ queryKey: ['activities', entity, id], queryFn: () => repo.activities(entity, id) })
  const add = useMutation({ mutationFn: () => repo.addNote(entity, id, note), onSuccess: () => { setNote(''); void qc.invalidateQueries({ queryKey: ['activities', entity, id] }) }, onError: (e: Error) => toast(e.message, 'err') })
  return (
    <>
      {can('rep') && <form className="row" style={{ marginBottom: 12 }} onSubmit={e => { e.preventDefault(); add.mutate() }}>
        <input className="input" placeholder="Add a note…" value={note} maxLength={1000} onChange={e => setNote(e.target.value)} aria-label="Add a note" />
        <button className="btn primary" disabled={!note.trim() || add.isPending}>Add</button></form>}
      {q.isLoading ? <SkelRows n={3} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
        : !q.data?.length ? <EmptyState icon="inbox" title="No activity yet" msg="Changes and notes will appear here." />
        : q.data.map(a => (
          <div className="list-i" key={a.id}><span className={'pill ' + (a.type === 'note' ? 'warn' : 'pri')}>{a.type.replace('_', ' ')}</span>
            <div className="grow">{a.summary}<div className="muted small">{a.actorId ? team.label(a.actorId) : 'System'}</div></div><span className="muted small">{ago(a.at)}</span></div>))}
    </>
  )
}

function FilesTab({ entity, id }: { entity: EntityName; id: string }) {
  const { can } = useAuth(), { toast, confirm } = useFeedback(), qc = useQueryClient(), file = useRef<HTMLInputElement>(null)
  const q = useQuery({ queryKey: ['files', entity, id], queryFn: () => repo.attachments.list(entity, id) })
  const up = useMutation({ mutationFn: (f: File) => repo.attachments.upload(entity, id, f), onSuccess: () => { toast('File uploaded'); void qc.invalidateQueries({ queryKey: ['files', entity, id] }) }, onError: (e: Error) => toast(e.message, 'err') })
  const open = async (a: Attachment) => { try { window.open(await repo.attachments.url(a), '_blank', 'noopener') } catch (e) { toast((e as Error).message, 'err') } }
  const del = async (a: Attachment) => {
    if (!(await confirm(<>Delete <b>{a.fileName}</b>?</>))) return
    try { await repo.attachments.remove(a); void qc.invalidateQueries({ queryKey: ['files', entity, id] }) } catch (e) { toast((e as Error).message, 'err') }
  }
  return (
    <>
      {can('rep') && <div style={{ marginBottom: 12 }}>
        <input ref={file} type="file" hidden onChange={e => { const f = e.target.files?.[0]; if (f) up.mutate(f); e.target.value = '' }} />
        <button className="btn" disabled={up.isPending} onClick={() => file.current?.click()}><Icon n="plus" /> {up.isPending ? 'Uploading…' : 'Upload file'}</button></div>}
      {q.isLoading ? <SkelRows n={2} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
        : !q.data?.length ? <EmptyState icon="inbox" title="No files" msg="Attach contracts, proposals or notes." />
        : q.data.map(a => (
          <div className="list-i" key={a.id}><div className="grow"><a href="#" onClick={e => { e.preventDefault(); void open(a) }}><b>{a.fileName}</b></a><div className="muted small">{(a.size / 1024).toFixed(0)} KB · {ago(a.at)} ago</div></div>
            {can('rep') && <button className="btn sm ghost" onClick={() => void del(a)} aria-label="Delete file"><Icon n="trash" /></button>}</div>))}
    </>
  )
}

export function EntityDetail({ entity, rec: initial, onClose }: { entity: EntityName; rec: Rec; onClose: () => void }) {
  const cfg = ENTITIES[entity], { can } = useAuth(), { toast, confirm } = useFeedback(), qc = useQueryClient()
  const [rec, setRec] = useState(initial), [tab, setTab] = useState('overview'), [edit, setEdit] = useState(false)
  const del = async () => {
    if (!(await confirm(<>Delete <b>{rec[cfg.titleKey]}</b>? This can’t be undone.</>))) return
    try { await repo.remove(entity, rec.id); toast(cfg.label + ' deleted'); void qc.invalidateQueries(); onClose() } catch (e) { toast((e as Error).message, 'err') }
  }
  const tabs = [['overview', 'Overview'], ['activity', 'Activity'], ['files', 'Files']]
  return (
    <>
      <Modal wide title={rec[cfg.titleKey]} onClose={onClose}
        foot={can('rep') && <><button className="btn danger" onClick={() => void del()}><Icon n="trash" /> Delete</button><button className="btn primary" onClick={() => setEdit(true)}><Icon n="edit" /> Edit</button></>}>
        <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'overview' && <>
          {entity === 'leads' && <LeadWorkflow rec={rec} setRec={setRec} />}
          <h3 style={{ margin: '18px 0 10px' }}>Details</h3><div className="detail"><dl>{cfg.fields.filter(f => !f.hidden).map(f => <div key={f.key} style={{ display: 'contents' }}><dt>{f.label}</dt><dd><FieldValue f={f} rec={rec} /></dd></div>)}<dt>Created</dt><dd>{fmtD(rec.created)}</dd></dl></div>
          {entity === 'contacts' && <CallHistory contact={rec} />}
        </>}
        {tab === 'activity' && <ActivityTab entity={entity} id={rec.id} />}
        {tab === 'files' && <FilesTab entity={entity} id={rec.id} />}
      </Modal>
      {edit && <EntityForm entity={entity} initial={rec} onClose={() => setEdit(false)} onSaved={r => setRec({ ...rec, ...r })} />}
    </>
  )
}
