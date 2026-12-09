import type { ReactNode } from 'react'
import type { EntityName, Rec } from '../lib/types'
import { fmtD, money, moneyS, today } from '../lib/format'
import { Avatar, Pill } from './ui'

export interface Lk { team: (id?: string | null) => string; companies: (id?: string | null) => string }
export interface Col { key: string; label: string; sortable?: boolean; num?: boolean; hideM?: boolean; render?: (r: Rec, L: Lk) => ReactNode }

const who = (r: Rec, sub: string) => (
  <div className="row"><Avatar name={r.name} /><div><b>{r.name}</b><div className="muted small">{sub}</div></div></div>
)
export const COLUMNS: Partial<Record<EntityName, Col[]>> = {
  leads: [
    { key: 'name', label: 'Lead', sortable: true, render: r => who(r, r.email || '—') },
    { key: 'company', label: 'Company', sortable: true, hideM: true },
    { key: 'status', label: 'Status', sortable: true, render: r => <Pill v={r.status} /> },
    { key: 'source', label: 'Source', hideM: true },
    { key: 'value', label: 'Value', sortable: true, num: true, render: r => money(r.value) },
    { key: 'owner', label: 'Assigned to', render: (r, L) => L.team(r.owner), hideM: true },
    { key: 'created', label: 'Captured', sortable: true, render: r => fmtD(r.created), hideM: true },
  ],
  contacts: [
    { key: 'name', label: 'Name', sortable: true, render: r => who(r, r.title || '—') },
    { key: 'email', label: 'Email', sortable: true, hideM: true },
    { key: 'phone', label: 'Phone', hideM: true },
    { key: 'company', label: 'Company', render: (r, L) => L.companies(r.company) },
    { key: 'owner', label: 'Owner', render: (r, L) => L.team(r.owner), hideM: true },
  ],
  companies: [
    { key: 'name', label: 'Company', sortable: true, render: r => who(r, r.website || '—') },
    { key: 'industry', label: 'Industry', sortable: true },
    { key: 'city', label: 'City', sortable: true, hideM: true },
    { key: 'size', label: 'Size', hideM: true },
    { key: 'revenue', label: 'Revenue', sortable: true, num: true, render: r => moneyS(Number(r.revenue || 0)) },
    { key: 'owner', label: 'Owner', render: (r, L) => L.team(r.owner), hideM: true },
  ],
  tasks: [
    { key: 'title', label: 'Task', sortable: true, render: r => <b>{r.title}</b> },
    { key: 'type', label: 'Type', sortable: true, hideM: true },
    { key: 'priority', label: 'Priority', sortable: true, render: r => <Pill v={r.priority} /> },
    { key: 'status', label: 'Status', sortable: true, render: r => <Pill v={r.status} /> },
    { key: 'due', label: 'Due', sortable: true, render: r => {
      const od = r.status !== 'Done' && r.due < today()
      return <span style={od ? { color: 'var(--err)', fontWeight: 600 } : undefined}>{fmtD(r.due)}{od ? ' · overdue' : ''}</span>
    } },
    { key: 'assignee', label: 'Assignee', render: (r, L) => L.team(r.assignee), hideM: true },
  ],
}
