import { z } from 'zod'
import type { EntityName } from './types'
import { enumFromDb, enumToDb } from './format'

export type LookupName = 'team' | 'companies' | 'contacts'
export interface Field {
  key: string; db: string; label: string
  type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'select'
  options?: string[]; lookup?: LookupName
  req?: boolean; full?: boolean; enum?: boolean; hidden?: boolean; readOnly?: boolean
  notNull?: boolean; def?: string | number; max?: number
}
export interface Filter { key: string; label: string; options?: string[]; lookup?: LookupName; fromData?: boolean }
export interface EntityConfig {
  name: EntityName; table: string; singular: string; label: string; plural: string; sub: string
  titleKey: string; fields: Field[]; filters: Filter[]; search: string[]
  defaultSort: { key: string; dir: 1 | -1 }
}

export const LEAD_STATUS = ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost']
export const LEAD_SOURCES = ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Event', 'Ads']
export const STAGES = ['Prospecting', 'Qualification', 'Proposal', 'Negotiation', 'Won', 'Lost']
export const INDUSTRIES = ['Technology', 'Healthcare', 'Finance', 'Retail', 'Education', 'Logistics', 'Media', 'Construction', 'Food', 'Travel', 'Manufacturing',
  'Restaurant & food', 'Health & medical', 'Gym & sports', 'Grocery & supermarket', 'Services & office', 'Other shop / retail', 'Beauty & spa', 'PG, hotel & stay', 'Other', 'Manufacturing & trade', 'Repair & auto']
export const TASK_TYPES = ['Call', 'Email', 'Meeting', 'Follow-up', 'Demo']
export const ROLES_UI = ['Viewer', 'Rep', 'Manager', 'Admin', 'Owner']

const owner: Field = { key: 'owner', db: 'owner_id', label: 'Owner', type: 'select', lookup: 'team' }

export const ENTITIES: Record<EntityName, EntityConfig> = {
  leads: {
    name: 'leads', table: 'leads', singular: 'lead', label: 'Lead', plural: 'Leads', sub: 'Capture, assign and track prospects until they convert',
    titleKey: 'name', search: ['name', 'email', 'company'], defaultSort: { key: 'created', dir: -1 },
    fields: [
      { key: 'name', db: 'full_name', label: 'Full name', req: true, max: 200 },
      { key: 'company', db: 'company_name', label: 'Company' },
      { key: 'email', db: 'email', label: 'Email', type: 'email' },
      { key: 'phone', db: 'phone', label: 'Phone' },
      { key: 'status', db: 'status', label: 'Status', type: 'select', options: LEAD_STATUS, enum: true, notNull: true, def: 'New' },
      { key: 'source', db: 'source', label: 'Source', type: 'select', options: LEAD_SOURCES },
      { key: 'value', db: 'est_value', label: 'Est. value (₹)', type: 'number' },
      { ...owner, label: 'Assigned to' },
      { key: 'notes', db: 'notes', label: 'Notes', type: 'textarea', full: true, max: 5000 },
      { key: 'convertedContactId', db: 'converted_contact_id', label: 'Converted contact', hidden: true, readOnly: true },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: LEAD_STATUS }, { key: 'source', label: 'All sources', options: LEAD_SOURCES }, { key: 'owner', label: 'Anyone', lookup: 'team' }],
  },
  contacts: {
    name: 'contacts', table: 'contacts', singular: 'contact', label: 'Contact', plural: 'Contacts', sub: 'People you work with',
    titleKey: 'name', search: ['name', 'email', 'title'], defaultSort: { key: 'name', dir: 1 },
    fields: [
      { key: 'name', db: 'full_name', label: 'Full name', req: true, max: 200 },
      { key: 'email', db: 'email', label: 'Email', type: 'email' },
      { key: 'phone', db: 'phone', label: 'Phone' },
      { key: 'title', db: 'job_title', label: 'Job title' },
      { key: 'company', db: 'company_id', label: 'Company', type: 'select', lookup: 'companies' },
      owner,
    ],
    filters: [{ key: 'company', label: 'All companies', lookup: 'companies' }, { key: 'owner', label: 'Anyone', lookup: 'team' }],
  },
  companies: {
    name: 'companies', table: 'companies', singular: 'company', label: 'Company', plural: 'Companies', sub: 'Accounts and organisations',
    titleKey: 'name', search: ['name', 'website', 'city'], defaultSort: { key: 'name', dir: 1 },
    fields: [
      { key: 'name', db: 'name', label: 'Company name', req: true, max: 200 },
      { key: 'industry', db: 'industry', label: 'Industry', type: 'select', options: INDUSTRIES },
      { key: 'website', db: 'website', label: 'Website' },
      { key: 'city', db: 'city', label: 'City' },
      { key: 'size', db: 'size', label: 'Company size', type: 'select', options: ['1-10', '11-50', '51-200', '201-500', '500+'] },
      { key: 'revenue', db: 'annual_revenue', label: 'Annual revenue (₹)', type: 'number' },
      owner,
    ],
    filters: [{ key: 'industry', label: 'All industries', fromData: true }, { key: 'city', label: 'All areas', fromData: true }],
  },
  deals: {
    name: 'deals', table: 'deals', singular: 'deal', label: 'Deal', plural: 'Deals', sub: 'Your sales pipeline',
    titleKey: 'title', search: ['title'], defaultSort: { key: 'created', dir: -1 },
    fields: [
      { key: 'title', db: 'title', label: 'Deal title', req: true, full: true, max: 200 },
      { key: 'company', db: 'company_id', label: 'Company', type: 'select', lookup: 'companies' },
      { key: 'contact', db: 'contact_id', label: 'Contact', type: 'select', lookup: 'contacts' },
      { key: 'amount', db: 'amount', label: 'Amount (₹)', type: 'number', req: true, notNull: true, def: 0 },
      { key: 'stage', db: 'stage', label: 'Stage', type: 'select', options: STAGES, enum: true, notNull: true, def: 'Prospecting' },
      { key: 'probability', db: 'probability', label: 'Probability %', type: 'number', notNull: true, def: 10 },
      { key: 'closeDate', db: 'close_date', label: 'Expected close', type: 'date' },
      owner,
      { key: 'closedAt', db: 'closed_at', label: 'Closed at', hidden: true, readOnly: true },
    ],
    filters: [{ key: 'stage', label: 'All stages', options: STAGES }],
  },
  tasks: {
    name: 'tasks', table: 'tasks', singular: 'task', label: 'Task', plural: 'Tasks', sub: 'To-dos and follow-ups',
    titleKey: 'title', search: ['title'], defaultSort: { key: 'due', dir: 1 },
    fields: [
      { key: 'title', db: 'title', label: 'Title', req: true, full: true, max: 200 },
      { key: 'type', db: 'type', label: 'Type', type: 'select', options: TASK_TYPES, enum: true, notNull: true, def: 'Follow-up' },
      { key: 'priority', db: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'], enum: true, notNull: true, def: 'Medium' },
      { key: 'due', db: 'due_date', label: 'Due date', type: 'date', req: true, notNull: true },
      { key: 'status', db: 'status', label: 'Status', type: 'select', options: ['Open', 'In Progress', 'Done'], enum: true, notNull: true, def: 'Open' },
      { key: 'assignee', db: 'assignee_id', label: 'Assignee', type: 'select', lookup: 'team' },
      { key: 'notes', db: 'notes', label: 'Notes', type: 'textarea', full: true, max: 5000 },
      { key: 'leadId', db: 'lead_id', label: 'Lead', hidden: true },
      { key: 'dealId', db: 'deal_id', label: 'Deal', hidden: true },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: ['Open', 'In Progress', 'Done'] }, { key: 'priority', label: 'All priorities', options: ['Low', 'Medium', 'High'] }, { key: 'type', label: 'All types', options: TASK_TYPES }],
  },
  team: {
    name: 'team', table: 'profiles', singular: 'member', label: 'Team member', plural: 'Team', sub: 'People in your organisation',
    titleKey: 'name', search: ['name', 'email'], defaultSort: { key: 'name', dir: 1 },
    fields: [
      { key: 'name', db: 'full_name', label: 'Full name', req: true, max: 120 },
      { key: 'email', db: 'email', label: 'Email', type: 'email', req: true, readOnly: true },
      { key: 'phone', db: 'phone', label: 'Phone' },
      { key: 'role', db: 'role', label: 'Role', type: 'select', options: ROLES_UI, enum: true, notNull: true, def: 'Rep' },
      { key: 'status', db: 'status', label: 'Status', type: 'select', options: ['Active', 'Away', 'Inactive'], enum: true, notNull: true, def: 'Active' },
    ],
    filters: [],
  },
}

export const dbCol = (e: EntityName, key: string): string => {
  if (key === 'created') return 'created_at'
  return ENTITIES[e].fields.find(f => f.key === key)?.db ?? key
}

/** UI record -> DB row (only keys present in v) */
export function toRow(e: EntityName, v: Record<string, any>) {
  const out: Record<string, any> = {}
  for (const f of ENTITIES[e].fields) {
    if (!(f.key in v) || f.readOnly) continue
    let x = v[f.key]
    if (x === '' || x === undefined) x = null
    if (x == null && f.notNull) continue
    if (x != null && f.type === 'number') x = Number(x)
    if (x != null && f.enum) x = enumToDb(x)
    out[f.db] = x
  }
  return out
}
/** DB row -> UI record */
export function fromRow(e: EntityName, row: Record<string, any>) {
  const out: Record<string, any> = { id: row.id, created: row.created_at ? String(row.created_at).slice(0, 10) : undefined }
  for (const f of ENTITIES[e].fields) {
    let x = row[f.db]
    if (x != null && f.type === 'number') x = Number(x)
    if (x != null && f.enum) x = enumFromDb(x)
    if (f.type === 'date' && x) x = String(x).slice(0, 10)
    out[f.key] = x ?? (f.type === 'number' ? null : '')
  }
  return out as import('./types').Rec
}

const emailSchema = z.string().trim().email('Enter a valid email address')
/** Client-side validation; the database re-validates with CHECK constraints. */
export function validate(e: EntityName, values: Record<string, any>) {
  const errors: Record<string, string> = {}; const data: Record<string, any> = {}
  for (const f of ENTITIES[e].fields) {
    if (f.hidden && !(f.key in values)) continue
    let v = values[f.key]
    if (typeof v === 'string') v = v.trim()
    if ((v === '' || v == null) && f.req) { errors[f.key] = 'Required'; continue }
    if (v !== '' && v != null) {
      if (f.type === 'email' && !emailSchema.safeParse(v).success) { errors[f.key] = 'Enter a valid email address'; continue }
      if (f.type === 'number') {
        const n = Number(v)
        if (!Number.isFinite(n) || n < 0) { errors[f.key] = 'Enter a number ≥ 0'; continue }
        if (f.key === 'probability' && n > 100) { errors[f.key] = 'Must be 0–100'; continue }
      }
      if (f.max && String(v).length > f.max) { errors[f.key] = `Max ${f.max} characters`; continue }
    }
    data[f.key] = v
  }
  return { data, errors, ok: Object.keys(errors).length === 0 }
}
