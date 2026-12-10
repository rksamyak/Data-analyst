import { ENTITIES, STAGES, LEAD_STATUS } from '../lib/entities'
import { addDays, lastMonths, today } from '../lib/format'
import type { Activity, CallLog, Attachment, EntityName, Invitation, Me, Notif, Page, Rec, Repo, Role, Stats } from '../lib/types'

/* Local demo backend: same Repo contract as Supabase, data kept in localStorage. */
const KEY = 'mtz_demo_v2'
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms))
export const demoControls = { fail: false, latency: 150 }
const uid = () => crypto.randomUUID()

interface DB {
  session: boolean; org: { id: string; name: string }; me: Me
  leads: Rec[]; contacts: Rec[]; companies: Rec[]; deals: Rec[]; tasks: Rec[]; team: Rec[]
  notifs: Notif[]; acts: (Activity & { entity: string; entityId: string })[]
  calls?: CallLog[]; invites: Invitation[]; files: (Attachment & { entity: string; entityId: string; data: string })[]
}

function seed(): DB {
  const org = { id: uid(), name: 'MyTechZ' }
  const names = ['Ravi Kumar', 'Anita Desai', 'Karthik Rao', 'Meera Nair', 'Sanjay Gupta']
  const roles = ['Owner', 'Manager', 'Rep', 'Rep', 'Viewer']
  const team: Rec[] = names.map((n, i) => ({ id: uid(), name: n, email: n.split(' ')[0].toLowerCase() + '@mytechz.in', phone: '+91 98' + String(10000000 + i * 1234567), role: roles[i], status: i === 4 ? 'Away' : 'Active', created: addDays(-300 + i * 20) }))
  const cn = ['Acme Logistics', 'Brightwave Media', 'CloudNine Tech', 'Dhruva Pharma', 'EcoBuild Infra', 'Fintrail Capital', 'GreenLeaf Foods', 'Helix Health', 'Indus Retail', 'JetStream Travel', 'Kaveri Textiles', 'Lumen Education']
  const inds = ['Logistics', 'Media', 'Technology', 'Healthcare', 'Construction', 'Finance', 'Food', 'Healthcare', 'Retail', 'Travel', 'Manufacturing', 'Education']
  const cities = ['Bengaluru', 'Mumbai', 'Chennai', 'Hyderabad', 'Pune', 'Delhi']
  const own = (i: number) => team[i % 4].id
  const companies: Rec[] = cn.map((n, i) => ({ id: uid(), name: n, industry: inds[i], website: n.split(' ')[0].toLowerCase() + '.com', city: cities[i % 6], size: ['1-10', '11-50', '51-200', '201-500', '500+'][i % 5], revenue: (i + 2) * 2500000, owner: own(i), created: addDays(-120 + i * 9) }))
  const fn = ['Aarav', 'Diya', 'Vihaan', 'Isha', 'Rohan', 'Priya', 'Aditya', 'Neha', 'Kabir', 'Sneha', 'Arjun', 'Pooja', 'Manish', 'Divya', 'Nikhil', 'Riya', 'Suresh', 'Lakshmi']
  const ln = ['Sharma', 'Iyer', 'Patel', 'Reddy', 'Menon', 'Joshi', 'Singh', 'Das', 'Kulkarni', 'Nambiar']
  const contacts: Rec[] = fn.map((f, i) => ({ id: uid(), name: `${f} ${ln[i % 10]}`, email: `${f.toLowerCase()}@${companies[i % 12].website}`, phone: '+91 9' + String(800000000 + i * 7654321).slice(0, 9), title: ['CEO', 'CTO', 'Procurement Head', 'Marketing Lead', 'Founder', 'Ops Manager'][i % 6], company: companies[i % 12].id, owner: own(i), created: addDays(-90 + i * 4) }))
  const src = ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Event', 'Ads']
  const leads: Rec[] = Array.from({ length: 34 }, (_, i) => ({ id: uid(), name: `${fn[i % 18]} ${ln[(i * 3) % 10]}`, email: `${fn[i % 18].toLowerCase()}${i}@lead.com`, phone: '+91 9' + String(700000000 + i * 3331113).slice(0, 9), company: cn[(i * 5) % 12], source: src[i % 6], status: LEAD_STATUS[(i * 7) % 6 === i % 6 ? i % 6 : (i * 7) % 6], value: (i % 9 + 1) * 45000, owner: own(i), notes: '', created: addDays(-i * 5 - 1) }))
  const dn = ['Website Revamp', 'CRM Rollout', 'Mobile App', 'Cloud Migration', 'Annual Support', 'SEO Retainer', 'ERP Setup', 'Data Analytics']
  const deals: Rec[] = Array.from({ length: 22 }, (_, i) => {
    const stage = STAGES[(i * 5) % 6 === i % 6 ? i % 6 : (i * 5) % 6]
    const closeDate = addDays(i * 4 - 60)
    return { id: uid(), title: `${dn[i % 8]} – ${cn[i % 12].split(' ')[0]}`, company: companies[i % 12].id, contact: contacts[i % 18].id, amount: (i % 7 + 1) * 180000 + i * 5000, stage, probability: [10, 25, 50, 75, 100, 0][STAGES.indexOf(stage)], closeDate, closedAt: stage === 'Won' || stage === 'Lost' ? closeDate : '', owner: own(i), created: addDays(-i * 5 - 20) }
  })
  const tt = ['Call to discuss proposal', 'Send pricing deck', 'Product demo', 'Contract review', 'Check-in with decision maker', 'Share case study', 'Negotiate terms', 'Onboarding kickoff']
  const types = ['Call', 'Email', 'Meeting', 'Follow-up', 'Demo']
  const tasks: Rec[] = Array.from({ length: 24 }, (_, i) => ({ id: uid(), title: tt[i % 8], type: types[i % 5], due: addDays(i - 8), priority: ['Low', 'Medium', 'High'][i % 3], status: i < 7 ? 'Done' : i % 6 === 0 ? 'In Progress' : 'Open', assignee: own(i), leadId: i % 4 === 0 ? leads[i].id : '', dealId: '', notes: '', created: addDays(-10) }))
  const me: Me = { id: team[0].id, name: team[0].name, email: 'ravi@mytechz.in', phone: team[0].phone, bio: '', role: 'owner', orgId: org.id, orgName: org.name, avatarPath: null, prefs: { email: true, push: true, digest: false } }
  const h = 3600e3
  const notifs: Notif[] = ([['Deal won', 'Cloud Migration – CloudNine closed for ₹9,60,000', 'ok', 1], ['Lead assigned to you', 'Priya Reddy', 'info', 2], ['Task overdue', '"Send pricing deck"', 'err', 5], ['Task due today', '"Product demo"', 'warn', 8], ['Deal moved', 'ERP Setup moved to Negotiation', 'info', 50]] as const)
    .map((n, i) => ({ id: uid(), title: n[0], body: n[1], kind: n[2], read: i > 2, at: new Date(Date.now() - n[3] * h).toISOString() }))
  return { session: false, org, me, leads, contacts, companies, deals, tasks, team, notifs, acts: [], invites: [], files: [] }
}

let db: DB = seed()
try { const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (saved && saved.leads) db = saved } catch { /* fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* quota */ } }
export const resetDemo = () => { db = seed(); db.session = true; save() }

const gate = async () => { await wait(demoControls.latency); if (demoControls.fail) throw new Error('Network error (simulated). Check your connection and try again.') }
const list = (e: EntityName): Rec[] => db[e]
const canWrite = () => db.me.role !== 'viewer'
const deny = () => { throw new Error('You don’t have permission to do that.') }
const rank = (r: Role) => ['viewer', 'rep', 'manager', 'admin', 'owner'].indexOf(r)
const log = (entity: string, entityId: string, type: string, summary: string) =>
  db.acts.unshift({ id: uid(), entity, entityId, type, summary, actorId: db.me.id, at: new Date().toISOString() })

const cmp = (a: any, b: any) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? '')))
const notifyAssign = (e: EntityName, r: Rec, ownerKey: string) => {
  const o = r[ownerKey]
  if (o && o === db.me.id) return // assigned to self: no notification (matches DB trigger behaviour)
  if (o) db.notifs.unshift({ id: uid(), title: `${ENTITIES[e].label} assigned to you`, body: `"${r[ENTITIES[e].titleKey]}"`, kind: 'info', read: false, at: new Date().toISOString() })
}

export const mockRepo: Repo = {
  mode: 'demo',
  auth: {
    async getMe() { return db.session ? db.me : null },
    async signIn(email, password) {
      await gate()
      if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6) throw new Error('Incorrect email or password.')
      db.session = true; save(); return db.me
    },
    async signInWithGoogle() {
      await gate(); db.session = true; save(); return db.me
    },
    async signUp(i) {
      await gate()
      db = seed(); db.session = true
      db.me = { ...db.me, name: i.fullName, email: i.email, orgName: i.orgName || `${i.fullName}'s workspace` }
      db.team[0] = { ...db.team[0], name: i.fullName, email: i.email }; db.org.name = db.me.orgName
      save(); return { me: db.me, needsConfirm: false }
    },
    async signOut() { db.session = false; save() },
    onChange() { return () => {} },
  },
  async page(e, q): Promise<Page> {
    await gate()
    const cfg = ENTITIES[e]
    let rows = list(e).filter(r => {
      if (q.q) { const s = q.q.toLowerCase(); if (!cfg.search.some(k => String(r[k] ?? '').toLowerCase().includes(s))) return false }
      return Object.entries(q.filters ?? {}).every(([k, v]) => !v || String(r[k]) === v)
    })
    const s = q.sort ?? cfg.defaultSort
    rows = [...rows].sort((a, b) => cmp(a[s.key], b[s.key]) * s.dir)
    return { rows: structuredClone(rows.slice((q.page - 1) * q.size, q.page * q.size)), total: rows.length }
  },
  async all(e) { await gate(); return structuredClone(list(e)) },
  async create(e, v) {
    await gate(); if (!canWrite() || e === 'team') deny()
    const r: Rec = { ...v, id: uid(), created: today() }
    if (e === 'deals') { if (r.stage === 'Won') { r.probability = 100; r.closedAt = today() } else if (r.stage === 'Lost') { r.probability = 0; r.closedAt = today() } }
    if (['leads', 'contacts', 'companies', 'deals'].includes(e) && !r.owner) r.owner = db.me.id
    if (e === 'tasks' && !r.assignee) r.assignee = db.me.id
    db[e].unshift(r); log(ENTITIES[e].singular, r.id, 'created', `Created ${ENTITIES[e].singular} "${r[ENTITIES[e].titleKey]}"`)
    if (e === 'leads' || e === 'deals') notifyAssign(e, r, 'owner'); if (e === 'tasks') notifyAssign(e, r, 'assignee')
    save(); return structuredClone(r)
  },
  async update(e, id, v) {
    await gate(); if (!canWrite()) deny()
    if (e === 'team' && rank(db.me.role) < 3 && id !== db.me.id) deny()
    const i = list(e).findIndex(r => r.id === id); if (i < 0) throw new Error('That record no longer exists.')
    const old = list(e)[i]; const r = { ...old, ...v }
    const sk = e === 'deals' ? 'stage' : 'status'
    if (e === 'deals' && r.stage !== old.stage) { r.closedAt = ''; if (r.stage === 'Won') { r.probability = 100; r.closedAt = today() } else if (r.stage === 'Lost') { r.probability = 0; r.closedAt = today() } }
    if (['leads', 'deals', 'tasks'].includes(e) && r[sk] !== old[sk]) log(ENTITIES[e].singular, id, 'status_changed', `${ENTITIES[e].label} "${r[ENTITIES[e].titleKey]}" moved ${old[sk]} → ${r[sk]}`)
    const ok = e === 'tasks' ? 'assignee' : 'owner'
    if (['leads', 'deals', 'tasks'].includes(e) && r[ok] !== old[ok]) notifyAssign(e, r, ok)
    db[e][i] = r
    if (e === 'team' && id === db.me.id) db.me = { ...db.me, name: r.name, phone: r.phone }
    save(); return structuredClone(r)
  },
  async remove(e, id) {
    await gate(); if (!canWrite()) deny()
    const rec = list(e).find(r => r.id === id)
    if (rank(db.me.role) < 2 && rec && (rec.owner ?? rec.assignee) !== db.me.id) deny()
    db[e] = list(e).filter(r => r.id !== id) as never; save()
  },
  async convertLead(id, deal) {
    await gate(); if (!canWrite()) deny()
    const l = db.leads.find(r => r.id === id); if (!l) throw new Error('That record no longer exists.')
    if (l.convertedContactId) return { contactId: l.convertedContactId, companyId: null, dealId: null, already: true }
    let co = l.company ? db.companies.find(c => c.name.toLowerCase() === String(l.company).trim().toLowerCase()) : undefined
    if (!co && l.company) { co = { id: uid(), name: String(l.company).trim(), owner: l.owner, created: today() }; db.companies.unshift(co) }
    const ct: Rec = { id: uid(), name: l.name, email: l.email, phone: l.phone, company: co?.id ?? '', owner: l.owner, created: today() }
    db.contacts.unshift(ct)
    let dealId: string | null = null
    if (deal?.title.trim()) {
      const d: Rec = { id: uid(), title: deal.title.trim(), company: co?.id ?? '', contact: ct.id, amount: deal.amount ?? l.value ?? 0, stage: 'Qualification', probability: 25, closeDate: '', closedAt: '', owner: l.owner, created: today() }
      db.deals.unshift(d); dealId = d.id
    }
    l.status = 'Won'; l.convertedContactId = ct.id
    log('lead', id, 'converted', `Converted "${l.name}" to a customer`); save()
    return { contactId: ct.id, companyId: co?.id ?? null, dealId, already: false }
  },
  async stats(): Promise<Stats> {
    await gate()
    const cnt = (rows: Rec[], k: string) => rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r[k]]: (a[r[k]] ?? 0) + 1 }), {})
    const sum = (rows: Rec[]) => rows.reduce((a, r) => a + Number(r.amount || 0), 0)
    const won = db.deals.filter(d => d.stage === 'Won')
    const pipe: Record<string, number> = {}; db.deals.forEach(d => { pipe[d.stage] = (pipe[d.stage] ?? 0) + Number(d.amount) })
    return {
      totalLeads: db.leads.length, openPipeline: sum(db.deals.filter(d => !['Won', 'Lost'].includes(d.stage))), wonRevenue: sum(won),
      conversionPct: db.leads.length ? Math.round(100 * db.leads.filter(l => l.status === 'Won').length / db.leads.length) : 0,
      leadsByStatus: cnt(db.leads, 'status'), pipelineByStage: pipe,
      monthlyRevenue: lastMonths(6).map(m => ({ month: m.key, revenue: sum(won.filter(d => String(d.closedAt || d.closeDate).slice(0, 7) === m.key)) })),
    }
  },
  calls: {
    async list() { await gate(); return structuredClone(db.calls ?? []) },
    async save(c) {
      await gate(); if (!canWrite()) deny()
      const old = (db.calls ?? []).find(x => x.contactId === c.contactId && x.attempt === c.attempt)
      db.calls = [{ ...c, id: old?.id ?? uid(), at: new Date().toISOString() }, ...(db.calls ?? []).filter(x => x !== old)]; save()
    },
    async remove(id) { await gate(); db.calls = (db.calls ?? []).filter(c => c.id !== id); save() },
  },
  notifications: {
    async list() { await gate(); return structuredClone(db.notifs) },
    async markRead(id) { await gate(); db.notifs.forEach(n => { if (id === 'all' || n.id === id) n.read = true }); save() },
    async remove(id) { await gate(); db.notifs = id === 'all' ? [] : db.notifs.filter(n => n.id !== id); save() },
    subscribe() { return () => {} },
  },
  async activities(e, id) { await gate(); return db.acts.filter(a => a.entity === ENTITIES[e].singular && a.entityId === id).map(({ entity: _e, entityId: _i, ...a }) => a) },
  async addNote(e, id, text) {
    await gate(); if (!text.trim()) throw new Error('Write something first.')
    log(ENTITIES[e].singular, id, 'note', text.trim()); save()
  },
  attachments: {
    async list(e, id) { await gate(); return db.files.filter(f => f.entity === ENTITIES[e].singular && f.entityId === id).map(({ data: _d, entity: _e, entityId: _i, ...a }) => a) },
    async upload(e, id, f) {
      await gate(); if (f.size > 300 * 1024) throw new Error('Demo mode accepts files up to 300 KB. Connect Supabase for 10 MB.')
      const data = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f) })
      db.files.unshift({ id: uid(), entity: ENTITIES[e].singular, entityId: id, fileName: f.name, mime: f.type, size: f.size, path: uid(), at: new Date().toISOString(), uploadedBy: db.me.id, data }); save()
    },
    async remove(a) { await gate(); db.files = db.files.filter(f => f.id !== a.id); save() },
    async url(a) { await gate(); return db.files.find(f => f.id === a.id)?.data ?? '' },
  },
  profile: {
    async update(p) {
      await gate(); db.me = { ...db.me, ...p }
      const t = db.team.find(x => x.id === db.me.id); if (t) Object.assign(t, { name: db.me.name, phone: db.me.phone }); save(); return db.me
    },
    async uploadAvatar(f) {
      await gate(); if (f.size > 300 * 1024) throw new Error('Demo mode accepts images up to 300 KB.')
      const data = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f) })
      db.me = { ...db.me, avatarPath: data }; save(); return db.me
    },
    async avatarUrl(path) { return path },
  },
  org: { async rename(name) { await gate(); db.org.name = name; db.me = { ...db.me, orgName: name }; save() } },
  invitations: {
    async list() { await gate(); return structuredClone(db.invites) },
    async create(email, role) {
      await gate(); if (db.invites.some(i => i.email === email.toLowerCase())) throw new Error('A record with these details already exists.')
      const inv: Invitation = { id: uid(), email: email.toLowerCase(), role, token: uid(), expiresAt: new Date(Date.now() + 7 * 864e5).toISOString(), accepted: false }
      db.invites.unshift(inv); save(); return inv
    },
    async revoke(id) { await gate(); db.invites = db.invites.filter(i => i.id !== id); save() },
  },
}
