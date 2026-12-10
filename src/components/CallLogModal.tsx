import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { outcomesFor, toLocalInput } from '../lib/calls'
import type { CallLog, Rec } from '../lib/types'
import { Modal } from './ui'
import { useFeedback } from './feedback'

const Choice = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) =>
  <button type="button" className={'btn' + (on ? ' primary' : '')} aria-pressed={on} onClick={onClick}>{children}</button>

export function CallLogModal({ contact, attempt, log, onClose }: { contact: Rec; attempt: number; log?: CallLog; onClose: () => void }) {
  const { toast, confirm } = useFeedback(), qc = useQueryClient()
  const [connected, setConnected] = useState<boolean | null>(log?.connected ?? null)
  const [outcome, setOutcome] = useState(log?.outcome ?? '')
  const [message, setMessage] = useState(log?.message ?? '')
  const [when, setWhen] = useState(toLocalInput(log?.followUpAt ?? ''))
  const done = (text: string) => { toast(text); void qc.invalidateQueries({ queryKey: ['calls'] }); onClose() }
  const save = useMutation({
    mutationFn: () => repo.calls.save({ contactId: contact.id, attempt, connected: connected!, outcome, message: message.trim(), followUpAt: when ? new Date(when).toISOString() : '' }),
    onSuccess: () => done(`Call ${attempt} saved`), onError: (e: Error) => toast(e.message, 'err'),
  })
  const remove = async () => {
    if (!(await confirm(<>Delete <b>call {attempt}</b> for {contact.name}?</>))) return
    try { await repo.calls.remove(log!.id); done('Call deleted') } catch (e) { toast((e as Error).message, 'err') }
  }
  const needsText = outcome === 'other' && !message.trim()
  return (
    <Modal title={`Call ${attempt}: ${contact.name}`} onClose={onClose}
      foot={<>{log && <button className="btn danger" onClick={() => void remove()}>Delete</button>}<button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={connected === null || !outcome || needsText || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save call'}</button></>}>
      <div className="col" style={{ gap: 14 }}>
        {contact.phone && <a className="btn" href={`tel:${String(contact.phone).replace(/[^\d+]/g, '')}`}>Call {contact.phone}</a>}
        <div><label className="f">Did the call connect?</label><div className="row wrap">
          <Choice on={connected === true} onClick={() => { setConnected(true); setOutcome('') }}>Connected</Choice>
          <Choice on={connected === false} onClick={() => { setConnected(false); setOutcome('') }}>Not connected</Choice></div></div>
        {connected !== null && <div><label className="f">{connected ? 'What was the answer?' : 'What happened?'}</label>
          <div className="row wrap">{Object.entries(outcomesFor(connected)).map(([k, l]) => <Choice key={k} on={outcome === k} onClick={() => setOutcome(k)}>{l}</Choice>)}</div></div>}
        <div><label className="f" htmlFor="call-msg">Message: what they said{outcome === 'other' ? ' (required)' : ''}</label>
          <textarea id="call-msg" className="input" maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} /></div>
        <div><label className="f" htmlFor="call-when">Next follow-up (date and time)</label>
          <input id="call-when" type="datetime-local" className="input" value={when} onChange={e => setWhen(e.target.value)} /></div>
      </div>
    </Modal>
  )
}
