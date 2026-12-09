import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { repo } from '../data'
import { ago } from '../lib/format'
import { EmptyState, ErrorState, Icon, PageHeader, SkelRows } from '../components/ui'
import { useNotifs } from '../components/Layout'
import { useFeedback } from '../components/feedback'

export default function Notifications() {
  const q = useNotifs(), qc = useQueryClient(), nav = useNavigate(), { toast } = useFeedback()
  const act = useMutation({
    mutationFn: (f: () => Promise<void>) => f(), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }), onError: (e: Error) => toast(e.message, 'err'),
  })
  const list = q.data ?? []
  return (
    <>
      <PageHeader title="Notifications" sub={`${list.filter(n => !n.read).length} unread`}>
        <button className="btn" disabled={!list.length} onClick={() => act.mutate(() => repo.notifications.markRead('all'))}>Mark all read</button>
        <button className="btn" disabled={!list.length} onClick={() => act.mutate(() => repo.notifications.remove('all'))}>Clear all</button>
      </PageHeader>
      <div className="card card-b" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {q.isLoading ? <SkelRows n={4} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
          : !list.length ? <EmptyState icon="bell" title="You’re all caught up" msg="New notifications will show up here." />
          : list.map(n => (
            <div className="list-i" key={n.id} style={{ cursor: 'pointer' }} onClick={() => { act.mutate(() => repo.notifications.markRead(n.id)); const to = n.link?.replace(/^#/, ''); if (to) nav(to) }}>
              <span className={'pill ' + n.kind} style={{ padding: 8 }}><Icon n={n.kind === 'err' ? 'alert' : n.kind === 'ok' ? 'check' : 'bell'} /></span>
              <div className="grow"><b>{n.title}</b>{!n.read && <> <span className="badge" style={{ padding: '0 5px' }}>new</span></>}<div className="muted">{n.body}</div></div>
              <span className="muted small">{ago(n.at)} ago</span>
              <button className="btn sm ghost" aria-label="Dismiss" onClick={e => { e.stopPropagation(); act.mutate(() => repo.notifications.remove(n.id)) }}><Icon n="x" /></button>
            </div>))}
      </div>
    </>
  )
}
