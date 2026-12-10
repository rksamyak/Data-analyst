import type { CallLog, Rec } from './types'

export const ATTEMPTS = [1, 2, 3] as const
export const OUTCOMES = {
  connected: { interested: 'Interested', not_interested: 'Not interested', follow_up: 'Follow-up', other: 'Other' },
  missed: { not_reachable: 'Not reachable', switched_off: 'Switched off', ringing: 'Ringing', disconnected: 'Disconnected', other: 'Other' },
} as const
export const outcomesFor = (connected: boolean): Record<string, string> => (connected ? OUTCOMES.connected : OUTCOMES.missed)
export const outcomeLabel = (c: Pick<CallLog, 'connected' | 'outcome'>) => outcomesFor(c.connected)[c.outcome] ?? c.outcome
export const outcomeTone = (c: Pick<CallLog, 'connected' | 'outcome'>) =>
  c.outcome === 'interested' ? 'ok' : c.outcome === 'not_interested' ? 'err' : c.connected ? 'info' : 'warn'

export interface CallRow { contact: Rec; calls: (CallLog | undefined)[]; last?: CallLog; due: boolean }
export const CALL_TABS = { all: 'All', due: 'Follow-up due', fresh: 'Not called', interested: 'Interested', not_interested: 'Not interested', follow_up: 'Follow-up', missed: 'Not connected' }
export type CallTab = keyof typeof CALL_TABS

/** One row per contact. The highest attempt decides the current status and the next follow-up. */
export function callRows(contacts: Rec[], logs: CallLog[], now = Date.now()): CallRow[] {
  return contacts.map(contact => {
    const calls = ATTEMPTS.map(n => logs.find(l => l.contactId === contact.id && l.attempt === n))
    const last = [...calls].reverse().find(Boolean)
    return { contact, calls, last, due: !!last?.followUpAt && new Date(last.followUpAt).getTime() <= now }
  })
}
export const inTab = (r: CallRow, tab: CallTab) =>
  tab === 'all' ? true : tab === 'due' ? r.due : tab === 'fresh' ? !r.last
    : tab === 'missed' ? r.last?.connected === false : r.last?.outcome === tab

export const fmtDT = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
/** ISO timestamp <-> value of <input type="datetime-local"> (local time). */
export const toLocalInput = (iso: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
