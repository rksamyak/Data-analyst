export const money = (n: unknown) => '₹' + Number(n || 0).toLocaleString('en-IN')
export const moneyS = (n: number) =>
  n >= 1e7 ? '₹' + (n / 1e7).toFixed(1) + 'Cr' : n >= 1e5 ? '₹' + (n / 1e5).toFixed(1) + 'L' : n >= 1e3 ? '₹' + (n / 1e3).toFixed(0) + 'K' : '₹' + Math.round(n)
export const fmtD = (d?: string | null) => (d ? new Date(d.slice(0, 10) + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }
export const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6']
export const colorOf = (s: string) => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length]
export const initials = (n: string) => String(n || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()
export const ago = (t: string | number) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000))
  return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'
}
/** 'In Progress' <-> 'in_progress', 'Follow-up' <-> 'follow-up' */
export const enumToDb = (v: string) => String(v).trim().toLowerCase().replace(/\s+/g, '_')
export const enumFromDb = (v: string) => String(v).split(/[_ ]/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
export const monthKey = (d: Date) => d.toISOString().slice(0, 7)
export function lastMonths(n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - i))
    return { key: monthKey(d), label: d.toLocaleString('en', { month: 'short' }) }
  })
}
/** Sorted unique non-empty values, for filter dropdowns. */
export const distinct = (values: unknown[]) => [...new Set(values.map(v => String(v ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b))
export function downloadCSV(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return false
  const keys = Object.keys(rows[0])
  const csv = [keys.join(','), ...rows.map(r => keys.map(k => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name + '.csv'; a.click()
  return true
}
