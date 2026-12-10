import { ENTITIES, validate, type LookupName } from './entities'
import type { EntityName } from './types'

/** Quoted fields, doubled quotes, commas and newlines inside quotes, CRLF and a leading BOM. */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false
  const s = text.replace(/^﻿/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (s[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()))
}

export type Lookups = Record<LookupName, { id: string; label: string }[]>
export interface ImportPlan { valid: Record<string, any>[]; errors: string[]; ignored: string[] }
export const MAX_IMPORT = 500

export const importFields = (e: EntityName) => ENTITIES[e].fields.filter(f => !f.hidden && !f.readOnly)

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '')

/** Turns CSV text into records ready for repo.create, with one message per rejected row. */
export function planImport(e: EntityName, text: string, lookups: Lookups): ImportPlan {
  const [head, ...body] = parseCSV(text)
  if (!head || !body.length) throw new Error('The file needs a header row and at least one data row.')
  if (body.length > MAX_IMPORT) throw new Error(`Import at most ${MAX_IMPORT} rows at a time.`)
  const fields = importFields(e)
  const cols = head.map(h => fields.find(f => norm(f.key) === norm(h) || norm(f.label) === norm(h)))
  if (!cols.some(Boolean)) throw new Error('No column names match. Download the template to see the expected headers.')
  const plan: ImportPlan = { valid: [], errors: [], ignored: head.filter((_, i) => !cols[i]) }

  body.forEach((cells, n) => {
    const raw: Record<string, string> = {}; const bad: string[] = []
    cols.forEach((f, i) => {
      let v = (cells[i] ?? '').trim()
      if (!f || !v) return
      if (f.options) {
        const hit = f.options.find(o => o.toLowerCase() === v.toLowerCase())
        if (!hit) { bad.push(`${f.label}: "${v}" is not one of ${f.options.join(', ')}`); return }
        v = hit
      }
      if (f.lookup) {
        const hit = lookups[f.lookup].find(o => o.id === v || o.label.toLowerCase() === v.toLowerCase())
        if (!hit) { bad.push(`${f.label}: no match for "${v}"`); return }
        v = hit.id
      }
      if (f.type === 'number') v = v.replace(/[₹,\s]/g, '')
      if (f.type === 'date' && !(/^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T00:00Z').toJSON()?.startsWith(v))) {
        bad.push(`${f.label}: use YYYY-MM-DD`); return
      }
      raw[f.key] = v
    })
    const values: Record<string, any> = {}
    for (const f of fields) values[f.key] = raw[f.key] ?? f.def ?? ''
    const r = validate(e, values)
    if (!bad.length) for (const [k, m] of Object.entries(r.errors)) bad.push(`${fields.find(f => f.key === k)?.label ?? k}: ${m}`)
    if (bad.length) plan.errors.push(`Row ${n + 2}: ${bad.join('; ')}`)
    else plan.valid.push(r.data)
  })
  return plan
}
