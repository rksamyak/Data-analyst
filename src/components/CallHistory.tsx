import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { ATTEMPTS, fmtDT, outcomeLabel, outcomeTone } from '../lib/calls'
import type { Rec } from '../lib/types'
import { CallLogModal } from './CallLogModal'
import { ErrorState, Pill, SkelRows } from './ui'

/** The three attempts for one contact, shown under the contact's details. */
export function CallHistory({ contact }: { contact: Rec }) {
  const { can } = useAuth(), [edit, setEdit] = useState<number | null>(null)
  const q = useQuery({ queryKey: ['calls'], queryFn: () => repo.calls.list() })
  const mine = (q.data ?? []).filter(c => c.contactId === contact.id)
  return (
    <>
      <h3 style={{ margin: '18px 0 8px' }}>Calls</h3>
      {q.isLoading ? <SkelRows n={2} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : ATTEMPTS.map(n => {
        const c = mine.find(x => x.attempt === n)
        return (
          <div className="list-i" key={n}><b>Call {n}</b>
            <div className="grow">{c ? <><Pill v={outcomeLabel(c)} tone={outcomeTone(c)} /> {c.message}{c.followUpAt && <div className="muted small">Follow up {fmtDT(c.followUpAt)}</div>}</> : <span className="muted small">Not made yet</span>}</div>
            {can('rep') && (c || n === 1 || mine.some(x => x.attempt === n - 1)) && <button className="btn sm" onClick={() => setEdit(n)}>{c ? 'Edit' : 'Log call'}</button>}
          </div>)
      })}
      {edit && <CallLogModal contact={contact} attempt={edit} log={mine.find(x => x.attempt === edit)} onClose={() => setEdit(null)} />}
    </>
  )
}
