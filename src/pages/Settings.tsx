import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { demoControls, resetDemo } from '../data/mockRepo'
import { useAuth } from '../auth/AuthProvider'
import { useTheme } from '../lib/hooks'
import { Avatar, Icon, PageHeader } from '../components/ui'
import { useFeedback } from '../components/feedback'

const Switch = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <label className="switch"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} aria-label={label} /><span /></label>
)

export default function Settings() {
  const { me, setMe, can } = useAuth(), { toast, confirm } = useFeedback(), qc = useQueryClient(), [theme, setTheme] = useTheme()
  const [tab, setTab] = useState(sessionStorage.mtz_st || 'profile')
  const go = (t: string) => { setTab(t); sessionStorage.mtz_st = t }
  const [f, setF] = useState({ name: me?.name ?? '', phone: me?.phone ?? '', bio: me?.bio ?? '' })
  const [org, setOrg] = useState(me?.orgName ?? '')
  const [busy, setBusy] = useState(false), [avatar, setAvatar] = useState<string | null>(null), file = useRef<HTMLInputElement>(null)
  useEffect(() => { let on = true; if (me?.avatarPath) void repo.profile.avatarUrl(me.avatarPath).then(u => { if (on) setAvatar(u) }); return () => { on = false } }, [me?.avatarPath])
  if (!me) return null
  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return toast('Name is required', 'err')
    setBusy(true)
    try { setMe(await repo.profile.update(f)); void qc.invalidateQueries({ queryKey: ['lookup'] }); toast('Profile saved') } catch (x) { toast((x as Error).message, 'err') } finally { setBusy(false) }
  }
  const pref = async (k: 'email' | 'push' | 'digest', v: boolean) => {
    try { setMe(await repo.profile.update({ prefs: { ...me.prefs, [k]: v } })); toast('Preference saved') } catch (x) { toast((x as Error).message, 'err') }
  }
  const upload = async (file: File) => { try { setMe(await repo.profile.uploadAvatar(file)); toast('Photo updated') } catch (x) { toast((x as Error).message, 'err') } }
  const tabs = ['profile', 'notifications', 'appearance', ...(can('admin') ? ['organization'] : []), ...(repo.mode === 'demo' ? ['developer'] : [])]
  return (
    <>
      <PageHeader title="Profile & settings" sub="Manage your account and preferences" />
      <div className="tabs">{tabs.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => go(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
      <div className="card card-b" style={{ maxWidth: 720 }}>
        {tab === 'profile' && <>
          <div className="row" style={{ marginBottom: 18 }}><Avatar name={me.name} lg src={avatar} /><div className="grow"><h2>{me.name}</h2><div className="muted">{me.email} · {me.role}</div></div>
            <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e => { const x = e.target.files?.[0]; if (x) void upload(x); e.target.value = '' }} />
            <button className="btn" onClick={() => file.current?.click()}><Icon n="plus" /> Change photo</button></div>
          <form className="form-grid" onSubmit={e => void saveProfile(e)} noValidate>
            <div><label className="f">Full name *</label><input className="input" value={f.name} maxLength={120} onChange={e => setF({ ...f, name: e.target.value })} /></div>
            <div><label className="f">Email</label><input className="input" value={me.email} disabled /></div>
            <div><label className="f">Phone</label><input className="input" value={f.phone} maxLength={30} onChange={e => setF({ ...f, phone: e.target.value })} /></div>
            <div><label className="f">Role</label><input className="input" value={me.role} disabled /></div>
            <div className="full"><label className="f">Bio</label><textarea className="input" value={f.bio} maxLength={1000} onChange={e => setF({ ...f, bio: e.target.value })} /></div>
            <div className="full row" style={{ justifyContent: 'flex-end' }}><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
          </form></>}
        {tab === 'notifications' && ([['email', 'Email notifications', 'Get deal and task updates by email'], ['push', 'Push notifications', 'Browser alerts'], ['digest', 'Weekly digest', 'Summary every Monday']] as const).map(([k, t, d]) =>
          <div className="list-i" key={k}><div className="grow"><b>{t}</b><div className="muted small">{d}</div></div><Switch label={t} checked={me.prefs[k]} onChange={v => void pref(k, v)} /></div>)}
        {tab === 'appearance' && <div className="list-i"><div className="grow"><b>Dark mode</b><div className="muted small">Switch between light and dark theme</div></div><Switch label="Dark mode" checked={theme === 'dark'} onChange={v => setTheme(v ? 'dark' : 'light')} /></div>}
        {tab === 'organization' && <><label className="f">Organization name</label><div className="row"><input className="input" value={org} maxLength={120} onChange={e => setOrg(e.target.value)} />
          <button className="btn primary" disabled={!org.trim() || org === me.orgName} onClick={() => { void repo.org.rename(org).then(async () => { setMe(await repo.auth.getMe()); toast('Organization renamed') }).catch((x: Error) => toast(x.message, 'err')) }}>Save</button></div></>}
        {tab === 'developer' && <>
          <p className="muted" style={{ marginBottom: 12 }}>Demo-mode tools for testing UI states. Add Supabase keys in <code>.env</code> to use the real backend.</p>
          <div className="list-i"><div className="grow"><b>Simulate network errors</b><div className="muted small">Every request fails so you can see error states</div></div><Switch label="Simulate errors" checked={demoControls.fail} onChange={v => { demoControls.fail = v; toast(v ? 'Errors ON' : 'Errors OFF'); go('developer') }} /></div>
          <div className="list-i"><div className="grow"><b>Latency</b><div className="muted small">Shows loading skeletons</div></div><select className="input" style={{ width: 'auto' }} defaultValue={demoControls.latency} onChange={e => { demoControls.latency = +e.target.value }}>{[0, 150, 1200, 3000].map(x => <option key={x} value={x}>{x} ms</option>)}</select></div>
          <div className="list-i"><div className="grow"><b>Reset demo data</b></div><button className="btn danger" onClick={() => { void confirm('Reset all demo data?', 'Reset').then(ok => { if (ok) { resetDemo(); qc.clear(); void repo.auth.getMe().then(setMe); toast('Demo data reset') } }) }}>Reset</button></div></>}
      </div>
    </>
  )
}
