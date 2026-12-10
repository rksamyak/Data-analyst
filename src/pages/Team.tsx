import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { ROLES_UI } from '../lib/entities'
import { moneyS } from '../lib/format'
import type { Role } from '../lib/types'
import { Avatar, EmptyState, ErrorState, Icon, Modal, PageHeader, Pill, SkelCards } from '../components/ui'
import { useFeedback } from '../components/feedback'
import { EntityForm } from '../components/EntityForm'
import type { Rec } from '../lib/types'
import { inviteLink, inviteMessage, mailtoLink } from '../lib/invite'

export function InviteModal({ onClose }: { onClose: () => void }) {
  const { toast } = useFeedback(), qc = useQueryClient(), { can, me } = useAuth()
  const org = me?.orgName || 'MyTechZ'
  const [email, setEmail] = useState(''), [role, setRole] = useState('Rep'), [link, setLink] = useState('')
  const m = useMutation({
    mutationFn: () => repo.invitations.create(email, role.toLowerCase() as Role),
    onSuccess: inv => { setLink(inviteLink(inv.token, inv.email)); void qc.invalidateQueries({ queryKey: ['invites'] }) },
    onError: (e: Error) => toast(e.message, 'err'),
  })
  const ok = /^\S+@\S+\.\S+$/.test(email)
  return (
    <Modal title="Invite a teammate" onClose={onClose} foot={link ? <button className="btn primary" onClick={onClose}>Done</button> : <><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok || m.isPending} onClick={() => m.mutate()}>{m.isPending ? 'Creating…' : 'Create invite'}</button></>}>
      {link ? <><p className="muted" style={{ marginBottom: 10 }}>Send this message to <b>{email}</b>. The link works once and expires in 7 days.</p>
        <textarea className="input" readOnly rows={9} style={{ height: 'auto' }} value={inviteMessage(org, email, link)} onFocus={e => e.target.select()} aria-label="Invite message" />
        <div className="row" style={{ marginTop: 10 }}><a className="btn primary" href={mailtoLink(org, email, link)}>Open in email app</a>
          <button className="btn" onClick={() => { void navigator.clipboard.writeText(inviteMessage(org, email, link)); toast('Message copied') }}>Copy message</button></div></>
        : <div className="form-grid"><div className="full"><label className="f">Email</label><input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
          <div className="full"><label className="f">Role</label><select className="input" value={role} onChange={e => setRole(e.target.value)}>{ROLES_UI.filter(r => r !== 'Owner' || can('owner')).map(r => <option key={r}>{r}</option>)}</select></div></div>}
    </Modal>
  )
}

export default function Team() {
  const { can, me } = useAuth(), { toast } = useFeedback()
  const [invite, setInvite] = useState(false), [edit, setEdit] = useState<Rec | null>(null)
  const team = useQuery({ queryKey: ['all', 'team'], queryFn: () => repo.all('team') })
  const leads = useQuery({ queryKey: ['all', 'leads'], queryFn: () => repo.all('leads') })
  const deals = useQuery({ queryKey: ['all', 'deals'], queryFn: () => repo.all('deals') })
  const invites = useQuery({ queryKey: ['invites'], queryFn: () => repo.invitations.list(), enabled: can('admin') })
  const qc = useQueryClient()
  if (team.isLoading) return <SkelCards />
  if (team.error) return <ErrorState error={team.error} onRetry={() => team.refetch()} />
  return (
    <>
      <PageHeader title="Team" sub={`${team.data!.length} members`}>{can('admin') && <button className="btn primary" onClick={() => setInvite(true)}><Icon n="plus" /> Invite member</button>}</PageHeader>
      {!team.data!.length ? <EmptyState icon="team" title="No members" msg="Invite your first teammate." /> : (
        <div className="grid g3">{team.data!.map(m => {
          const l = (leads.data ?? []).filter(x => x.owner === m.id), w = (deals.data ?? []).filter(d => d.owner === m.id && d.stage === 'Won')
          return (
            <div className="card card-b" key={m.id}>
              <div className="row"><Avatar name={m.name} lg /><div className="grow"><h2>{m.name}</h2><div className="muted small">{m.email}</div><div style={{ marginTop: 6 }}><Pill v={m.role} /> <Pill v={m.status} /></div></div></div>
              <div className="grid g3" style={{ gap: 8, margin: '16px 0 12px', textAlign: 'center' }}><div><b className="mono">{l.length}</b><div className="muted small">Leads</div></div><div><b className="mono">{w.length}</b><div className="muted small">Won</div></div><div><b className="mono">{moneyS(w.reduce((a, d) => a + Number(d.amount), 0))}</b><div className="muted small">Revenue</div></div></div>
              {(can('admin') || m.id === me?.id) && <button className="btn sm" style={{ width: '100%' }} onClick={() => setEdit(m)}><Icon n="edit" /> Edit</button>}
            </div>)
        })}</div>)}
      {can('admin') && !!invites.data?.length && (
        <div className="card" style={{ marginTop: 16 }}><div className="card-h"><h2>Pending invitations</h2></div><div className="card-b">
          {invites.data.map(i => <div className="list-i" key={i.id}><div className="grow"><b>{i.email}</b><div className="muted small">{i.role} · expires {new Date(i.expiresAt).toLocaleDateString()}</div></div>
            <button className="btn sm" onClick={() => { void navigator.clipboard.writeText(inviteMessage(me?.orgName || 'MyTechZ', i.email, inviteLink(i.token, i.email))); toast('Message copied') }}>Copy message</button>
            <button className="btn sm ghost" aria-label="Revoke" onClick={() => { void repo.invitations.revoke(i.id).then(() => qc.invalidateQueries({ queryKey: ['invites'] })).catch((e: Error) => toast(e.message, 'err')) }}><Icon n="trash" /></button></div>)}</div></div>)}
      {invite && <InviteModal onClose={() => setInvite(false)} />}
      {edit && <EntityForm entity="team" initial={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
