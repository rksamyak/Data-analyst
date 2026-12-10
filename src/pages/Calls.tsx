import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { ATTEMPTS, CALL_TABS, callRows, fmtDT, inTab, outcomeLabel, outcomeTone, type CallRow, type CallTab } from '../lib/calls'
import { distinct, downloadCSV } from '../lib/format'
import { CallLogModal } from '../components/CallLogModal'
import { EntityForm } from '../components/EntityForm'
import { ImportModal } from '../components/ImportModal'
import { EmptyState, ErrorState, Icon, PageHeader, Pill, SkelRows } from '../components/ui'

export default function Calls() {
  const { can } = useAuth()
  const [tab, setTab] = useState<CallTab>('all'), [q, setQ] = useState('')
  const [category, setCategory] = useState(''), [area, setArea] = useState('')
  const [edit, setEdit] = useState<{ row: CallRow; n: number } | null>(null), [adding, setAdding] = useState(false), [importing, setImporting] = useState(false)
  const contacts = useQuery({ queryKey: ['all', 'contacts'], queryFn: () => repo.all('contacts') })
  // Refetching once a minute also moves follow-ups into "due" while the page stays open.
  const calls = useQuery({ queryKey: ['calls'], queryFn: () => repo.calls.list(), refetchInterval: 60_000 })

  // A contact's category and area come from its company.
  const companies = useQuery({ queryKey: ['all', 'companies'], queryFn: () => repo.all('companies') })
  const byId = new Map((companies.data ?? []).map(c => [c.id, c]))
  const companyName = (id: string) => String(byId.get(id)?.name ?? '')

  const error = contacts.error ?? calls.error ?? companies.error
  if (contacts.isLoading || calls.isLoading || companies.isLoading) return <><PageHeader title="Calls" /><div className="card"><SkelRows /></div></>
  if (error) return <ErrorState error={error} onRetry={() => { void contacts.refetch(); void calls.refetch(); void companies.refetch() }} />

  const rows = callRows(contacts.data!, calls.data!)
  const picked = rows.filter(r => (!category || byId.get(r.contact.company)?.industry === category) && (!area || byId.get(r.contact.company)?.city === area))
  const s = q.trim().toLowerCase()
  const shown = picked.filter(r => inTab(r, tab) && (!s || [r.contact.name, r.contact.phone, companyName(r.contact.company)].some(v => String(v).toLowerCase().includes(s))))
  if (tab === 'due') shown.sort((a, b) => a.last!.followUpAt.localeCompare(b.last!.followUpAt))
  const exportCsv = () => downloadCSV('calls', shown.map(r => ({
    name: r.contact.name, phone: r.contact.phone, company: companyName(r.contact.company),
    ...Object.fromEntries(ATTEMPTS.flatMap(n => { const c = r.calls[n - 1]; return [[`call ${n}`, c ? outcomeLabel(c) : ''], [`call ${n} message`, c?.message ?? '']] })),
    'next follow-up': r.last?.followUpAt ? fmtDT(r.last.followUpAt) : '',
  })))

  return (
    <>
      <PageHeader title="Calls" sub="Three call attempts for each contact, with the answer and the next follow-up">
        <button className="btn hide-m" disabled={!shown.length} onClick={exportCsv}><Icon n="download" /> Export</button>
        {can('rep') && <><button className="btn" onClick={() => setImporting(true)}>Import CSV</button>
          <button className="btn primary" onClick={() => setAdding(true)}><Icon n="plus" /> Add contact</button></>}
      </PageHeader>
      <div className="card">
        <div className="tabs" role="tablist" style={{ padding: '0 8px', marginBottom: 0 }}>{Object.entries(CALL_TABS).map(([k, l]) =>
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k as CallTab)}>{l} ({picked.filter(r => inTab(r, k as CallTab)).length})</button>)}</div>
        <div className="toolbar"><div className="search"><Icon n="search" /><input className="input" placeholder="Search name, phone or company…" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
          <select className="input" aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{distinct((companies.data ?? []).map(c => c.industry)).map(v => <option key={v}>{v}</option>)}</select>
          <select className="input" aria-label="Area" value={area} onChange={e => setArea(e.target.value)}><option value="">All areas</option>{distinct((companies.data ?? []).map(c => c.city)).map(v => <option key={v}>{v}</option>)}</select></div>
        {!shown.length ? <EmptyState icon="users" title={rows.length ? 'Nothing here' : 'No contacts yet'} msg={rows.length ? 'No contacts match this view.' : 'Add a contact or import a CSV to start calling.'} /> : (
          <div className="tbl-wrap"><table>
            <thead><tr><th>Contact</th>{ATTEMPTS.map(n => <th key={n}>Call {n}</th>)}<th>Next follow-up</th></tr></thead>
            <tbody>{shown.map(r => (
              <tr key={r.contact.id} style={{ cursor: 'default' }}>
                <td><b>{r.contact.name}</b><div className="muted small">{[r.contact.phone, companyName(r.contact.company)].filter(Boolean).join(' · ') || 'No phone number'}</div></td>
                {ATTEMPTS.map(n => { const c = r.calls[n - 1], open = can('rep') && (!!c || n === 1 || !!r.calls[n - 2]); return (
                  <td key={n}>{c
                    ? <button className="btn ghost sm" style={{ height: 'auto', flexDirection: 'column', alignItems: 'flex-start' }} disabled={!can('rep')} onClick={() => setEdit({ row: r, n })} title={c.message}>
                      <Pill v={outcomeLabel(c)} tone={outcomeTone(c)} />{c.message && <span className="muted" style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.message}</span>}</button>
                    : <button className="btn sm" disabled={!open} onClick={() => setEdit({ row: r, n })}>Log call</button>}</td>) })}
                <td>{r.last?.followUpAt ? <Pill v={fmtDT(r.last.followUpAt)} tone={r.due ? 'err' : 'info'} /> : <span className="muted">—</span>}</td>
              </tr>))}</tbody></table></div>)}
      </div>
      {edit && <CallLogModal contact={edit.row.contact} attempt={edit.n} log={edit.row.calls[edit.n - 1]} onClose={() => setEdit(null)} />}
      {adding && <EntityForm entity="contacts" onClose={() => setAdding(false)} />}
      {importing && <ImportModal entity="contacts" onClose={() => setImporting(false)} />}
    </>
  )
}
