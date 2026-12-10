import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { repo } from '../data'
import { ENTITIES, type Filter } from '../lib/entities'
import { useDebounced, useLookup } from '../lib/hooks'
import { distinct, downloadCSV } from '../lib/format'
import type { EntityName, Rec } from '../lib/types'
import { useAuth } from '../auth/AuthProvider'
import { COLUMNS } from './columns'
import { EmptyState, ErrorState, Icon, PageHeader, SkelRows } from './ui'
import { useFeedback } from './feedback'
import { EntityForm } from './EntityForm'
import { EntityDetail } from './EntityDetail'
import { ImportModal } from './ImportModal'

function FilterSelect({ entity, f, value, onChange }: { entity: EntityName; f: Filter; value: string; onChange: (v: string) => void }) {
  const lk = useLookup(f.lookup ?? 'team')
  const data = useQuery({ queryKey: ['all', entity], queryFn: () => repo.all(entity), enabled: !!f.fromData })
  const names = f.fromData ? distinct((data.data ?? []).map(r => r[f.key])) : f.options ?? []
  const opts = f.lookup ? lk.options.map(o => ({ v: o.id, l: o.label })) : names.map(o => ({ v: o, l: o }))
  return <select className="input" aria-label={f.label} value={value} onChange={e => onChange(e.target.value)}><option value="">{f.label}</option>{opts.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
}

export function EntityPage({ name, embedded }: { name: EntityName; embedded?: boolean }) {
  const cfg = ENTITIES[name], cols = COLUMNS[name]!
  const { can } = useAuth(), { toast, confirm } = useFeedback(), qc = useQueryClient()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') ?? '')
  const dq = useDebounced(q)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [sort, setSort] = useState(cfg.defaultSort)
  const [page, setPage] = useState(1), [size, setSize] = useState(8)
  const [form, setForm] = useState<Partial<Rec> | null>(null), [open, setOpen] = useState<Rec | null>(null)
  const [importing, setImporting] = useState(false)
  const team = useLookup('team'), companies = useLookup('companies')
  const L = { team: team.label, companies: companies.label }
  useEffect(() => { setPage(1) }, [dq, filters, size])
  useEffect(() => { if (!embedded && sp.has('q')) { const n = new URLSearchParams(sp); if (dq) n.set('q', dq); else n.delete('q'); setSp(n, { replace: true }) } }, [dq]) // eslint-disable-line react-hooks/exhaustive-deps

  const query = useQuery({
    queryKey: ['page', name, { dq, filters, sort, page, size }],
    queryFn: () => repo.page(name, { q: dq, filters, sort, page, size }),
    placeholderData: keepPreviousData,
  })
  const del = useMutation({
    mutationFn: (id: string) => repo.remove(name, id),
    onSuccess: () => { toast(cfg.label + ' deleted'); void qc.invalidateQueries() }, onError: (e: Error) => toast(e.message, 'err'),
  })
  const rows = query.data?.rows ?? [], total = query.data?.total ?? 0, pages = Math.max(1, Math.ceil(total / size))
  const hasFilter = !!dq || Object.values(filters).some(Boolean)
  const onDelete = async (r: Rec) => { if (await confirm(<>Delete <b>{r[cfg.titleKey]}</b>?</>)) del.mutate(r.id) }
  const exportCsv = async () => {
    try { const all = await repo.all(name); if (!downloadCSV(name, all)) toast('Nothing to export', 'err') } catch (e) { toast((e as Error).message, 'err') }
  }
  const sortBy = (k: string) => setSort(s => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))

  return (
    <>
      {!embedded && <PageHeader title={cfg.plural} sub={cfg.sub}>
        <button className="btn hide-m" onClick={() => void exportCsv()}><Icon n="download" /> Export</button>
        {can('rep') && <button className="btn" onClick={() => setImporting(true)}>Import CSV</button>}
        {can('rep') && <button className="btn primary" onClick={() => setForm({})}><Icon n="plus" /> {name === 'leads' ? 'Capture lead' : `Add ${cfg.label.toLowerCase()}`}</button>}
      </PageHeader>}
      {embedded && can('rep') && <div className="row between" style={{ marginBottom: 12 }}><button className="btn" onClick={() => setImporting(true)}>Import CSV</button><button className="btn primary" onClick={() => setForm({})}><Icon n="plus" /> Add {cfg.label.toLowerCase()}</button></div>}
      <div className="card">
        <div className="toolbar">
          <div className="search"><Icon n="search" /><input className="input" placeholder={`Search ${cfg.plural.toLowerCase()}…`} aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
          {cfg.filters.map(f => <FilterSelect key={f.key} entity={name} f={f} value={filters[f.key] ?? ''} onChange={v => setFilters(s => ({ ...s, [f.key]: v }))} />)}
        </div>
        {query.isLoading ? <SkelRows />
          : query.error ? <ErrorState error={query.error} onRetry={() => query.refetch()} />
          : total === 0 ? (hasFilter ? <EmptyState icon="search" title="No results" msg="Try changing your search or filters." action={<button className="btn" onClick={() => { setQ(''); setFilters({}) }}>Clear filters</button>} />
            : <EmptyState icon={cfg.name === 'leads' ? 'target' : 'inbox'} title={`No ${cfg.plural.toLowerCase()} yet`} msg={`Create your first ${cfg.label.toLowerCase()} to get started.`} action={can('rep') && <button className="btn primary" onClick={() => setForm({})}><Icon n="plus" /> Add {cfg.label.toLowerCase()}</button>} />)
          : <>
            <div className="tbl-wrap" style={{ opacity: query.isPlaceholderData ? .6 : 1 }}><table>
              <thead><tr>{cols.map(c => <th key={c.key} className={(c.sortable ? 'sort ' : '') + (c.num ? 'right ' : '') + (c.hideM ? 'hide-m' : '')} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} onClick={c.sortable ? () => sortBy(c.key) : undefined}>{c.label} {sort.key === c.key ? (sort.dir > 0 ? '↑' : '↓') : ''}</th>)}<th /></tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.id} onClick={() => setOpen(r)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setOpen(r) }}>
                  {cols.map(c => <td key={c.key} className={(c.num ? 'right mono ' : '') + (c.hideM ? 'hide-m' : '')}>{c.render ? c.render(r, L) : String(r[c.key] ?? '—')}</td>)}
                  <td className="right" onClick={e => e.stopPropagation()}>{can('rep') && <><button className="btn sm ghost" aria-label="Edit" onClick={() => setForm(r)}><Icon n="edit" /></button><button className="btn sm ghost" aria-label="Delete" onClick={() => void onDelete(r)}><Icon n="trash" /></button></>}</td>
                </tr>))}</tbody></table></div>
            <div className="pager"><span className="muted small">{(page - 1) * size + 1}–{(page - 1) * size + rows.length} of {total}</span>
              <div className="row"><select className="input" aria-label="Rows per page" value={size} onChange={e => setSize(+e.target.value)} style={{ width: 'auto', height: 30 }}>{[8, 15, 30].map(n => <option key={n}>{n}</option>)}</select>
                <button className="btn sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page"><Icon n="chevL" /></button><span className="small">{page} / {pages}</span>
                <button className="btn sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)} aria-label="Next page"><Icon n="chevR" /></button></div></div></>}
      </div>
      {importing && <ImportModal entity={name} onClose={() => setImporting(false)} />}
      {form && <EntityForm entity={name as EntityName} initial={form} title={name === 'leads' && !form.id ? 'Capture lead' : undefined} onClose={() => setForm(null)} />}
      {open && <EntityDetail entity={name} rec={open} onClose={() => setOpen(null)} />}
    </>
  )
}
