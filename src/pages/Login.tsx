import { useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { repo } from '../data'
import { useAuth } from '../auth/AuthProvider'
import { useFeedback } from '../components/feedback'

// Google sign-in failures come back in the URL; read it before the router redirects to /login.
const returned = new URLSearchParams(window.location.hash.slice(1) || window.location.search).get('error_description')

export default function Login() {
  const { me, setMe } = useAuth(), { toast } = useFeedback(), [sp] = useSearchParams()
  const invite = sp.get('invite') ?? ''
  const [mode, setMode] = useState<'login' | 'signup'>(invite ? 'signup' : 'login')
  const [v, setV] = useState({ name: '', org: '', email: sp.get('email') ?? '', password: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false), [info, setInfo] = useState('')
  const denied = returned && (/database error saving new user|not allowed/i.test(returned) ? 'This email is not allowed to access this CRM.' : returned)
  if (me) return <Navigate to="/" replace />
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV(s => ({ ...s, [k]: e.target.value }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (mode === 'signup' && !v.name.trim()) er.name = 'Required'
    if (!/^\S+@\S+\.\S+$/.test(v.email)) er.email = 'Enter a valid email'
    if (v.password.length < 8) er.password = 'At least 8 characters'
    setErrs(er); if (Object.keys(er).length) return
    setBusy(true)
    try {
      if (mode === 'login') setMe(await repo.auth.signIn(v.email.trim(), v.password))
      else {
        const r = await repo.auth.signUp({ email: v.email.trim(), password: v.password, fullName: v.name.trim(), orgName: invite ? undefined : v.org.trim() || undefined, inviteToken: invite || undefined })
        if (r.needsConfirm) setInfo('Check your inbox to confirm your email, then sign in.'); else { setMe(r.me); toast('Welcome aboard!') }
      }
    } catch (x) { toast((x as Error).message, 'err') } finally { setBusy(false) }
  }
  const google = async () => {
    setBusy(true)
    try { const m = await repo.auth.signInWithGoogle(); if (m) setMe(m) }
    catch (x) { toast((x as Error).message, 'err') } finally { setBusy(false) }
  }
  const F = ({ k, label, type = 'text', auto }: { k: keyof typeof v; label: string; type?: string; auto?: string }) => (
    <div><label className="f" htmlFor={k}>{label}</label><input id={k} className="input" type={type} value={v[k]} onChange={set(k)} autoComplete={auto} aria-invalid={!!errs[k]} />{errs[k] && <div className="err-t">{errs[k]}</div>}</div>
  )
  return (
    <div className="auth">
      <div className="auth-l">
        <div className="brand" style={{ color: '#fff' }}><div className="logo" style={{ background: 'rgba(255,255,255,.2)' }}>M</div>MyTechZ CRM</div>
        <div><h2>Close more deals.<br />Keep every customer close.</h2><p style={{ opacity: .85, maxWidth: 420 }}>Capture leads, assign them, follow up, convert to customers and track revenue, in one workspace.</p></div>
        <span style={{ opacity: .7 }} className="small">© MyTechZ</span>
      </div>
      <div className="auth-r">
        <form className="auth-card col" style={{ gap: 14 }} onSubmit={submit} noValidate>
          <div><h1>{mode === 'login' ? 'Sign in' : invite ? 'Join your team' : 'Create your account'}</h1>
            <p className="muted">{mode === 'login' ? 'Welcome back! Enter your details.' : invite ? 'You were invited. Use the invited email address.' : 'Set up your workspace in seconds.'}</p></div>
          {repo.mode === 'demo' && <div className="pill warn" style={{ whiteSpace: 'normal' }}>Demo mode: any email and an 8+ character password work. Data stays in this browser.</div>}
          {denied && <div className="pill warn" style={{ whiteSpace: 'normal' }} role="alert">{denied}</div>}
          {info && <div className="pill ok" style={{ whiteSpace: 'normal' }} role="status">{info}</div>}
          <button type="button" className="btn" style={{ height: 42, justifyContent: 'center', gap: 10 }} disabled={busy} onClick={google}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
            Continue with Google
          </button>
          <div className="small muted" style={{ textAlign: 'center' }}>or</div>
          {mode === 'signup' && F({ k: 'name', label: 'Full name', auto: 'name' })}
          {mode === 'signup' && !invite && F({ k: 'org', label: 'Company / workspace name', auto: 'organization' })}
          {F({ k: 'email', label: 'Email', type: 'email', auto: 'email' })}
          {F({ k: 'password', label: 'Password', type: 'password', auto: mode === 'login' ? 'current-password' : 'new-password' })}
          <button className="btn primary" style={{ height: 42 }} disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <p className="small muted" style={{ textAlign: 'center' }}>{mode === 'login' ? 'New here? ' : 'Have an account? '}<a href="#" onClick={e => { e.preventDefault(); setMode(mode === 'login' ? 'signup' : 'login'); setErrs({}); setInfo('') }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</a></p>
        </form>
      </div>
    </div>
  )
}
