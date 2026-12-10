import { describe, expect, it } from 'vitest'
import { callRows, inTab, toLocalInput } from './calls'
import type { CallLog } from './types'

const log = (o: Partial<CallLog>): CallLog => ({ id: 'x', contactId: 'a', attempt: 1, connected: false, outcome: 'ringing', message: '', followUpAt: '', at: '', ...o })

describe('callRows', () => {
  const now = Date.parse('2026-01-10T00:00Z')
  const rows = callRows([{ id: 'a' }, { id: 'b' }], [
    log({ attempt: 1, followUpAt: '2026-01-01T00:00Z' }),
    log({ attempt: 2, connected: true, outcome: 'interested', followUpAt: '2026-01-20T00:00Z' }),
  ], now)
  it('takes status and follow-up from the latest attempt', () => {
    expect(rows[0].last?.attempt).toBe(2)
    expect(rows[0].due).toBe(false)
    expect(inTab(rows[0], 'interested')).toBe(true)
    expect(inTab(rows[0], 'missed')).toBe(false)
  })
  it('marks contacts with no calls and keeps empty dates empty', () => {
    expect(inTab(rows[1], 'fresh')).toBe(true)
    expect(toLocalInput('')).toBe('')
  })
})
