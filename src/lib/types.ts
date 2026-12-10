export type Role = 'viewer' | 'rep' | 'manager' | 'admin' | 'owner'
export const ROLE_RANK: Record<Role, number> = { viewer: 0, rep: 1, manager: 2, admin: 3, owner: 4 }
export const atLeast = (role: Role | undefined, min: Role) => !!role && ROLE_RANK[role] >= ROLE_RANK[min]

export type EntityName = 'leads' | 'contacts' | 'companies' | 'deals' | 'tasks' | 'team'
export type Rec = { id: string; created?: string } & Record<string, any>

export interface Me {
  id: string; name: string; email: string; phone: string; bio: string
  role: Role; orgId: string; orgName: string; avatarPath: string | null
  prefs: { email: boolean; push: boolean; digest: boolean }
}
export interface PageQuery {
  q?: string; filters?: Record<string, string>
  sort?: { key: string; dir: 1 | -1 }; page: number; size: number
}
export interface Page { rows: Rec[]; total: number }
export interface Notif { id: string; title: string; body: string; kind: 'info' | 'ok' | 'warn' | 'err'; read: boolean; at: string; link?: string }
export interface Activity { id: string; type: string; summary: string; actorId: string | null; at: string }
export interface Attachment { id: string; fileName: string; mime: string; size: number; path: string; at: string; uploadedBy: string | null }
export interface Invitation { id: string; email: string; role: Role; token: string; expiresAt: string; accepted: boolean }
export interface Stats {
  totalLeads: number; openPipeline: number; wonRevenue: number; conversionPct: number
  leadsByStatus: Record<string, number>; pipelineByStage: Record<string, number>
  monthlyRevenue: { month: string; revenue: number }[]
}
export interface SignUpInput { email: string; password: string; fullName: string; orgName?: string; inviteToken?: string }
export interface ConvertResult { contactId: string; companyId: string | null; dealId: string | null; already: boolean }

export interface CallInput { contactId: string; attempt: number; connected: boolean; outcome: string; message: string; followUpAt: string }
export interface CallLog extends CallInput { id: string; at: string }

export interface Repo {
  /** save() creates the attempt, or replaces it if it was already logged. */
  calls: { list(): Promise<CallLog[]>; save(c: CallInput): Promise<void>; remove(id: string): Promise<void> }
  mode: 'supabase' | 'demo'
  auth: {
    getMe(): Promise<Me | null>
    signIn(email: string, password: string): Promise<Me>
    signInWithGoogle(): Promise<Me | null>
    signUp(i: SignUpInput): Promise<{ me: Me | null; needsConfirm: boolean }>
    signOut(): Promise<void>
    onChange(cb: () => void): () => void
  }
  page(e: EntityName, q: PageQuery): Promise<Page>
  all(e: EntityName): Promise<Rec[]>
  create(e: EntityName, v: Record<string, any>): Promise<Rec>
  update(e: EntityName, id: string, v: Record<string, any>): Promise<Rec>
  remove(e: EntityName, id: string): Promise<void>
  convertLead(id: string, deal?: { title: string; amount?: number }): Promise<ConvertResult>
  stats(): Promise<Stats>
  notifications: {
    list(): Promise<Notif[]>; markRead(id: string | 'all'): Promise<void>
    remove(id: string | 'all'): Promise<void>; subscribe(cb: () => void): () => void
  }
  activities(e: EntityName, id: string): Promise<Activity[]>
  addNote(e: EntityName, id: string, text: string): Promise<void>
  attachments: {
    list(e: EntityName, id: string): Promise<Attachment[]>; upload(e: EntityName, id: string, f: File): Promise<void>
    remove(a: Attachment): Promise<void>; url(a: Attachment): Promise<string>
  }
  profile: { update(p: Partial<Pick<Me, 'name' | 'phone' | 'bio' | 'prefs'>>): Promise<Me>; uploadAvatar(f: File): Promise<Me>; avatarUrl(path: string): Promise<string | null> }
  org: { rename(name: string): Promise<void> }
  invitations: { list(): Promise<Invitation[]>; create(email: string, role: Role): Promise<Invitation>; revoke(id: string): Promise<void> }
}
