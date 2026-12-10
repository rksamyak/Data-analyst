import { describe, expect, it } from 'vitest'
import { parseCSV, planImport, type Lookups } from './csv'

const none: Lookups = { team: [], companies: [], contacts: [] }

describe('parseCSV', () => {
  it('handles quotes, commas, newlines, CRLF and BOM', () => {
    expect(parseCSV('﻿a,b\r\n"x, y","say ""hi""\nbye"\r\n\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"\nbye']])
  })
})

describe('planImport', () => {
  it('matches headers, fixes case and fills defaults', () => {
    const p = planImport('leads', 'Full name,Email,source,Est. value (₹),Extra\nAsha,asha@x.com,website,"1,50,000",z', none)
    expect(p.errors).toEqual([])
    expect(p.ignored).toEqual(['Extra'])
    expect(p.valid[0]).toMatchObject({ name: 'Asha', source: 'Website', status: 'New', value: '150000' })
  })
  it('reports bad rows by line number and keeps good ones', () => {
    const p = planImport('leads', 'name,email,status\nA,not-an-email,\n,b@x.com,\nC,c@x.com,Maybe\nD,,', none)
    expect(p.valid).toHaveLength(1)
    expect(p.errors.map(e => e.split(':')[0])).toEqual(['Row 2', 'Row 3', 'Row 4'])
  })
  it('resolves names to ids and rejects impossible dates', () => {
    const l: Lookups = { ...none, companies: [{ id: 'c1', label: 'Acme' }] }
    expect(planImport('contacts', 'name,company\nA,acme', l).valid[0].company).toBe('c1')
    expect(planImport('tasks', 'title,due date\nT,2026-02-31', none).errors).toHaveLength(1)
  })
  it('rejects files with no recognised columns', () => {
    expect(() => planImport('leads', 'foo\nbar', none)).toThrow(/No column names match/)
  })
})
