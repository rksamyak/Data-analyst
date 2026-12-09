import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { P } from '../lib/icons'
import { colorOf, initials, COLORS } from '../lib/format'

export const Icon = ({ n }: { n: string }) => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n] ?? ''} /></svg>
)

export function Avatar({ name, lg, src }: { name: string; lg?: boolean; src?: string | null }) {
  if (src) return <img className={'avatar' + (lg ? ' lg' : '')} src={src} alt="" style={{ objectFit: 'cover' }} />
  return <span className={'avatar' + (lg ? ' lg' : '')} style={{ background: colorOf(name) }}>{initials(name)}</span>
}

const TONE: Record<string, string> = {
  New: 'info', Contacted: 'pri', Qualified: 'warn', Proposal: 'pri', Won: 'ok', Lost: 'err', Prospecting: 'info', Qualification: 'pri', Negotiation: 'warn',
  Open: 'info', 'In Progress': 'warn', Done: 'ok', High: 'err', Medium: 'warn', Active: 'ok', Away: 'warn', Inactive: 'err', Owner: 'pri', Admin: 'pri', Manager: 'info',
}
export const Pill = ({ v, tone }: { v: string; tone?: string }) => <span className={'pill ' + (tone ?? TONE[v] ?? '')}>{v}</span>

export function Modal({ title, onClose, children, foot, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button:not([data-x])')?.focus()
    return () => { document.removeEventListener('keydown', k); prev?.focus() }
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-modal="true" ref={ref} style={wide ? { maxWidth: 780 } : undefined}>
        <div className="modal-h"><h2>{title}</h2><button className="icon-btn" data-x onClick={onClose} aria-label="Close"><Icon n="x" /></button></div>
        <div className="modal-b">{children}</div>
        {foot && <div className="modal-f">{foot}</div>}
      </div>
    </div>
  )
}

export const EmptyState = ({ icon, title, msg, action }: { icon: string; title: string; msg: string; action?: ReactNode }) => (
  <div className="empty"><div className="ic"><Icon n={icon} /></div><h3>{title}</h3><p>{msg}</p>{action && <div style={{ marginTop: 14 }}>{action}</div>}</div>
)
export const ErrorState = ({ error, onRetry }: { error: unknown; onRetry?: () => void }) => (
  <div className="empty" role="alert">
    <div className="ic" style={{ background: 'var(--err-l)', color: 'var(--err)' }}><Icon n="alert" /></div>
    <h3>Something went wrong</h3><p>{(error as Error)?.message ?? 'Unexpected error'}</p>
    {onRetry && <div style={{ marginTop: 14 }}><button className="btn primary" onClick={onRetry}>Try again</button></div>}
  </div>
)
export const SkelRows = ({ n = 6 }: { n?: number }) => (
  <div style={{ padding: 16 }} className="col" aria-busy="true">{Array.from({ length: n }, (_, i) => <div key={i} className="skel" style={{ height: 34 }} />)}</div>
)
export const SkelCards = ({ n = 4 }: { n?: number }) => (
  <div className="grid g4" aria-busy="true">{Array.from({ length: n }, (_, i) => <div key={i} className="card kpi"><div className="skel" style={{ width: '50%' }} /><div className="skel" style={{ height: 30, margin: '10px 0' }} /></div>)}</div>
)
export const Card = ({ title, right, children, style }: { title?: ReactNode; right?: ReactNode; children: ReactNode; style?: CSSProperties }) => (
  <div className="card" style={style}>{title && <div className="card-h"><h2>{title}</h2>{right}</div>}<div className="card-b">{children}</div></div>
)
export const Kpi = ({ label, value, delta, up = true }: { label: string; value: ReactNode; delta?: string; up?: boolean }) => (
  <div className="card kpi"><div className="l">{label}</div><div className="v mono">{value}</div>{delta && <div className={'delta ' + (up ? 'up' : 'down')}>{up ? '▲' : '▼'} {delta}</div>}</div>
)
export const PageHeader = ({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) => (
  <div className="page-h"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="row wrap">{children}</div>}</div>
)

/* ---------- charts (SVG, no dependency) ---------- */
type Datum = { l: string; v: number }
export function BarChart({ data, fmt = (n: number) => String(n), color = '#6366f1', h = 220 }: { data: Datum[]; fmt?: (n: number) => string; color?: string; h?: number }) {
  const w = 560, pad = { l: 46, r: 8, t: 10, b: 26 }, max = Math.max(...data.map(d => d.v), 1) * 1.1, bw = (w - pad.l - pad.r) / Math.max(data.length, 1)
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="Bar chart">
      {[0, .25, .5, .75, 1].map(t => { const y = pad.t + (h - pad.t - pad.b) * (1 - t); return <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y} y2={y} stroke="var(--border)" /><text x={pad.l - 6} y={y + 4} textAnchor="end">{fmt(Math.round(t * max))}</text></g> })}
      {data.map((d, i) => { const bh = (h - pad.t - pad.b) * d.v / max, x = pad.l + i * bw + bw * .2; return <g key={d.l}><rect x={x} y={h - pad.b - bh} width={bw * .6} height={bh} rx={4} fill={color}><title>{d.l}: {fmt(d.v)}</title></rect><text x={x + bw * .3} y={h - 8} textAnchor="middle">{d.l}</text></g> })}
    </svg>
  )
}
export function LineChart({ data, fmt = (n: number) => String(n), color = '#6366f1', h = 220 }: { data: Datum[]; fmt?: (n: number) => string; color?: string; h?: number }) {
  const w = 560, pad = { l: 46, r: 12, t: 10, b: 26 }, max = Math.max(...data.map(d => d.v), 1) * 1.1, step = (w - pad.l - pad.r) / (data.length - 1 || 1)
  const pts = data.map((d, i) => [pad.l + i * step, pad.t + (h - pad.t - pad.b) * (1 - d.v / max)] as const)
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
  const last = pts[pts.length - 1] ?? [0, 0]
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="Line chart">
      {[0, .5, 1].map(t => { const y = pad.t + (h - pad.t - pad.b) * (1 - t); return <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y} y2={y} stroke="var(--border)" /><text x={pad.l - 6} y={y + 4} textAnchor="end">{fmt(Math.round(t * max))}</text></g> })}
      <defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".25" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {pts.length > 0 && <path d={`${path} L${last[0]} ${h - pad.b} L${pts[0][0]} ${h - pad.b}Z`} fill="url(#lg)" />}
      <path d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      {pts.map((p, i) => <g key={i}><circle cx={p[0]} cy={p[1]} r={4} fill="var(--surface)" stroke={color} strokeWidth={2}><title>{data[i].l}: {fmt(data[i].v)}</title></circle><text x={p[0]} y={h - 8} textAnchor="middle">{data[i].l}</text></g>)}
    </svg>
  )
}
export function Donut({ data }: { data: Datum[] }) {
  const tot = data.reduce((a, d) => a + d.v, 0), r = 60, c = 2 * Math.PI * r
  let off = 0
  return (
    <div className="row wrap" style={{ gap: 20, justifyContent: 'center' }}>
      <svg viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="Donut chart">
        <g transform="rotate(-90 80 80)">
          {tot === 0 && <circle cx="80" cy="80" r={r} fill="none" stroke="var(--border)" strokeWidth={22} />}
          {data.map((d, i) => { const len = c * d.v / (tot || 1); const el = <circle key={d.l} cx="80" cy="80" r={r} fill="none" stroke={COLORS[i % 8]} strokeWidth={22} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off}><title>{d.l}: {d.v}</title></circle>; off += len; return el })}
        </g>
        <text x="80" y="78" textAnchor="middle" style={{ fill: 'var(--text)', fontSize: 24, fontWeight: 700 }}>{tot}</text>
        <text x="80" y="96" textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 11 }}>total</text>
      </svg>
      <div className="col" style={{ gap: 6 }}>{data.map((d, i) => <div key={d.l} className="legend"><span><i style={{ background: COLORS[i % 8] }} />{d.l} · <b style={{ color: 'var(--text)' }}>{d.v}</b></span></div>)}</div>
    </div>
  )
}
export function HBars({ data, fmt = (n: number) => String(n) }: { data: Datum[]; fmt?: (n: number) => string }) {
  const m = Math.max(...data.map(d => d.v), 1)
  return <>{data.map((d, i) => <div className="hbar" key={d.l}><span className="muted">{d.l}</span><div className="t"><i style={{ width: `${d.v / m * 100}%`, background: COLORS[i % 8] }} /></div><b className="right mono">{fmt(d.v)}</b></div>)}</>
}
