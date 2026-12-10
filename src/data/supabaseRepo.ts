import type { RealtimeChannel } from '@supabase/supabase-js'
import { sb } from './supabaseClient'
import { friendly } from './errors'
import { ENTITIES, dbCol, fromRow, toRow } from '../lib/entities'
import { enumFromDb, enumToDb } from '../lib/format'
import type { Activity, Attachment, ConvertResult, EntityName, Invitation, Me, Notif, Page, PageQuery, Repo, Role, Stats } from '../lib/types'

const MAX_ROWS = 1000
const ok = async <T,>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> => {
  const { data, error } = await p
  if (error) throw friendly(error)
  return data
}

let cachedMe: Me | null = null

async function loadMe(): Promise<Me | null> {
  const { data: { session } } = await sb.auth.getSession()
  if (!session) { cachedMe = null; return null }
  const { data, error } = await sb.from('profiles').select('*, organizations(name)').eq('id', session.user.id).maybeSingle()
  if (error) throw friendly(error)
  if (!data) { cachedMe = null; return null }
  cachedMe = {
    id: data.id, name: data.full_name, email: data.email, phone: data.phone ?? '', bio: data.bio ?? '',
    role: data.role as Role, orgId: data.org_id, orgName: (data.organizations as { name: string } | null)?.name ?? '',
    avatarPath: data.avatar_path, prefs: data.prefs,
  }
  return cachedMe
}
const me = () => { if (!cachedMe) throw new Error('Not signed in'); return cachedMe }
const signed = new Map<string, { url: string; exp: number }>()

export const supabaseRepo: Repo = {
  mode: 'supabase',
  auth: {
    getMe: loadMe,
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (error) throw friendly(error)
      const m = await loadMe()
      if (!m) throw new Error('Your account has no profile. Contact your administrator.')
      return m
    },
    async signInWithGoogle() {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
      if (error) throw friendly(error)
      return null // browser redirects to Google; session is picked up on return
    },
    async signUp(i) {
      const { data, error } = await sb.auth.signUp({
        email: i.email, password: i.password,
        options: { data: { full_name: i.fullName, ...(i.orgName ? { org_name: i.orgName } : {}), ...(i.inviteToken ? { invite_token: i.inviteToken } : {}) } },
      })
      if (error) throw friendly(error)
      if (!data.session) return { me: null, needsConfirm: true }
      return { me: await loadMe(), needsConfirm: false }
    },
    async signOut() { await sb.auth.signOut(); cachedMe = null },
    onChange(cb) {
      const { data } = sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' || ev === 'TOKEN_REFRESHED') cb() })
      return () => data.subscription.unsubscribe()
    },
  },

  async page(e, q: PageQuery): Promise<Page> {
    const cfg = ENTITIES[e]
    let query = sb.from(cfg.table).select('*', { count: 'exact' })
    const s = (q.q ?? '').replace(/[,()%*\\]/g, ' ').trim()
    if (s) query = query.or(cfg.search.map(k => `${dbCol(e, k)}.ilike.%${s}%`).join(','))
    for (const [k, v] of Object.entries(q.filters ?? {})) {
      if (!v) continue
      const f = cfg.fields.find(x => x.key === k)
      query = query.eq(dbCol(e, k), f?.enum ? enumToDb(v) : v)
    }
    const sort = q.sort ?? cfg.defaultSort
    query = query.order(dbCol(e, sort.key), { ascending: sort.dir === 1, nullsFirst: false }).order('id')
    const from = (q.page - 1) * q.size
    const { data, error, count } = await query.range(from, from + q.size - 1)
    if (error) throw friendly(error)
    return { rows: (data ?? []).map(r => fromRow(e, r)), total: count ?? 0 }
  },
  async all(e) {
    const cfg = ENTITIES[e]
    const sort = cfg.defaultSort
    const data = await ok(sb.from(cfg.table).select('*').order(dbCol(e, sort.key), { ascending: sort.dir === 1 }).limit(MAX_ROWS))
    return (data as Record<string, any>[]).map(r => fromRow(e, r))
  },
  async create(e, v) {
    if (e === 'team') throw new Error('Invite people from the Team page.')
    const row = await ok(sb.from(ENTITIES[e].table).insert(toRow(e, v)).select().single())
    return fromRow(e, row as Record<string, any>)
  },
  async update(e, id, v) {
    const row = await ok(sb.from(ENTITIES[e].table).update(toRow(e, v)).eq('id', id).select().single())
    return fromRow(e, row as Record<string, any>)
  },
  async remove(e, id) {
    const { error, count } = await sb.from(ENTITIES[e].table).delete({ count: 'exact' }).eq('id', id)
    if (error) throw friendly(error)
    if (!count) throw new Error('Nothing was deleted. You may not have permission.')
  },

  async convertLead(id, deal): Promise<ConvertResult> {
    const r = await ok(sb.rpc('convert_lead', { p_lead_id: id, p_deal_title: deal?.title ?? null, p_deal_amount: deal?.amount ?? null }))
    const j = r as { contact_id: string; company_id: string | null; deal_id: string | null; already_converted: boolean }
    return { contactId: j.contact_id, companyId: j.company_id, dealId: j.deal_id, already: j.already_converted }
  },
  async stats(): Promise<Stats> {
    const j = (await ok(sb.rpc('dashboard_stats'))) as Record<string, any>
    return {
      totalLeads: Number(j.total_leads), openPipeline: Number(j.open_pipeline), wonRevenue: Number(j.won_revenue), conversionPct: Number(j.conversion_pct),
      leadsByStatus: Object.fromEntries(Object.entries(j.leads_by_status as Record<string, number>).map(([k, v]) => [enumFromDb(k), Number(v)])),
      pipelineByStage: Object.fromEntries(Object.entries(j.pipeline_by_stage as Record<string, number>).map(([k, v]) => [enumFromDb(k), Number(v)])),
      monthlyRevenue: (j.monthly_revenue as { month: string; revenue: number }[]).map(m => ({ month: m.month, revenue: Number(m.revenue) })),
    }
  },

  calls: {
    async list() {
      const rows = await ok(sb.from('call_logs').select('*').order('updated_at', { ascending: false }).limit(3000))
      return (rows as Record<string, any>[]).map(c => ({ id: c.id, contactId: c.contact_id, attempt: c.attempt, connected: c.connected, outcome: c.outcome, message: c.message ?? '', followUpAt: c.follow_up_at ?? '', at: c.updated_at }))
    },
    async save(c) {
      await ok(sb.from('call_logs').upsert({ contact_id: c.contactId, attempt: c.attempt, connected: c.connected, outcome: c.outcome, message: c.message || null, follow_up_at: c.followUpAt || null }, { onConflict: 'contact_id,attempt' }).select())
    },
    async remove(id) {
      const { error, count } = await sb.from('call_logs').delete({ count: 'exact' }).eq('id', id)
      if (error) throw friendly(error)
      if (!count) throw new Error('Nothing was deleted. You may not have permission.')
    },
  },

  notifications: {
    async list() {
      const rows = await ok(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(50))
      return (rows as Record<string, any>[]).map((n): Notif => ({ id: n.id, title: n.title, body: n.body ?? '', kind: n.kind, read: !!n.read_at, at: n.created_at, link: n.link ?? undefined }))
    },
    async markRead(id) {
      const q = sb.from('notifications').update({ read_at: new Date().toISOString() })
      const { error } = id === 'all' ? await q.is('read_at', null) : await q.eq('id', id)
      if (error) throw friendly(error)
    },
    async remove(id) {
      const q = sb.from('notifications').delete()
      const { error } = id === 'all' ? await q.not('id', 'is', null) : await q.eq('id', id)
      if (error) throw friendly(error)
    },
    subscribe(cb) {
      const ch: RealtimeChannel = sb.channel('notif-' + me().id)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me().id}` }, cb).subscribe()
      return () => { void sb.removeChannel(ch) }
    },
  },

  async activities(e, id): Promise<Activity[]> {
    const rows = await ok(sb.from('activities').select('*').eq('entity_type', ENTITIES[e].singular).eq('entity_id', id).order('created_at', { ascending: false }).limit(50))
    return (rows as Record<string, any>[]).map(a => ({ id: a.id, type: a.type, summary: a.summary ?? '', actorId: a.actor_id, at: a.created_at }))
  },
  async addNote(e, id, text) {
    const t = text.trim()
    if (!t) throw new Error('Write something first.')
    if (t.length > 1000) throw new Error('Notes are limited to 1000 characters.')
    await ok(sb.from('activities').insert({ type: 'note', entity_type: ENTITIES[e].singular, entity_id: id, summary: t }))
  },

  attachments: {
    async list(e, id) {
      const rows = await ok(sb.from('attachments').select('*').eq('entity_type', ENTITIES[e].singular).eq('entity_id', id).order('created_at', { ascending: false }))
      return (rows as Record<string, any>[]).map((a): Attachment => ({ id: a.id, fileName: a.file_name, mime: a.mime_type ?? '', size: Number(a.size_bytes ?? 0), path: a.storage_path, at: a.created_at, uploadedBy: a.uploaded_by }))
    },
    async upload(e, id, f) {
      if (f.size > 10 * 1024 * 1024) throw new Error('Files are limited to 10 MB.')
      const safe = f.name.replace(/[^\w.\-]+/g, '_').slice(-80)
      const path = `${me().orgId}/${ENTITIES[e].singular}/${id}/${crypto.randomUUID()}-${safe}`
      const up = await sb.storage.from('attachments').upload(path, f, { contentType: f.type || undefined })
      if (up.error) throw friendly(up.error)
      const { error } = await sb.from('attachments').insert({ entity_type: ENTITIES[e].singular, entity_id: id, storage_path: path, file_name: f.name, mime_type: f.type, size_bytes: f.size })
      if (error) { await sb.storage.from('attachments').remove([path]); throw friendly(error) }
    },
    async remove(a) {
      const { error } = await sb.from('attachments').delete().eq('id', a.id)
      if (error) throw friendly(error)
      await sb.storage.from('attachments').remove([a.path])
    },
    async url(a) {
      const { data, error } = await sb.storage.from('attachments').createSignedUrl(a.path, 60, { download: a.fileName })
      if (error) throw friendly(error)
      return data.signedUrl
    },
  },

  profile: {
    async update(p) {
      const patch: Record<string, unknown> = {}
      if (p.name !== undefined) patch.full_name = p.name.trim()
      if (p.phone !== undefined) patch.phone = p.phone.trim() || null
      if (p.bio !== undefined) patch.bio = p.bio.trim() || null
      if (p.prefs !== undefined) patch.prefs = p.prefs
      await ok(sb.from('profiles').update(patch).eq('id', me().id).select().single())
      return (await loadMe())!
    },
    async uploadAvatar(f) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error('Use a JPG, PNG or WebP image.')
      if (f.size > 2 * 1024 * 1024) throw new Error('Images are limited to 2 MB.')
      const path = `${me().orgId}/${me().id}/avatar-${Date.now()}.${f.type.split('/')[1]}`
      const up = await sb.storage.from('avatars').upload(path, f, { contentType: f.type })
      if (up.error) throw friendly(up.error)
      const old = me().avatarPath
      await ok(sb.from('profiles').update({ avatar_path: path }).eq('id', me().id).select().single())
      if (old) await sb.storage.from('avatars').remove([old])
      return (await loadMe())!
    },
    async avatarUrl(path) {
      const c = signed.get(path)
      if (c && c.exp > Date.now()) return c.url
      const { data } = await sb.storage.from('avatars').createSignedUrl(path, 3600)
      if (!data) return null
      signed.set(path, { url: data.signedUrl, exp: Date.now() + 3000 * 1000 })
      return data.signedUrl
    },
  },

  org: { async rename(name) { await ok(sb.from('organizations').update({ name: name.trim() }).eq('id', me().orgId).select().single()) } },

  invitations: {
    async list() {
      const rows = await ok(sb.from('invitations').select('*').is('accepted_at', null).order('created_at', { ascending: false }))
      return (rows as Record<string, any>[]).map((r): Invitation => ({ id: r.id, email: r.email, role: r.role, token: r.token, expiresAt: r.expires_at, accepted: !!r.accepted_at }))
    },
    async create(email, role) {
      const r = (await ok(sb.from('invitations').insert({ email: email.trim().toLowerCase(), role }).select().single())) as Record<string, any>
      return { id: r.id, email: r.email, role: r.role, token: r.token, expiresAt: r.expires_at, accepted: false }
    },
    async revoke(id) { await ok(sb.from('invitations').delete().eq('id', id).select()) },
  },
}

export type { EntityName }
