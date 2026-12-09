import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Modal } from './ui'

type ToastKind = '' | 'err'
interface T { id: number; msg: string; kind: ToastKind }
const Ctx = createContext<{ toast: (m: string, k?: ToastKind) => void; confirm: (msg: ReactNode, ok?: string) => Promise<boolean> }>(null!)
export const useFeedback = () => useContext(Ctx)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<T[]>([])
  const [dlg, setDlg] = useState<{ msg: ReactNode; ok: string } | null>(null)
  const resolver = useRef<(v: boolean) => void>(() => {})
  const toast = useCallback((msg: string, kind: ToastKind = '') => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t, { id, msg, kind }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500)
  }, [])
  const confirm = useCallback((msg: ReactNode, ok = 'Delete') => new Promise<boolean>(res => { resolver.current = res; setDlg({ msg, ok }) }), [])
  const close = (v: boolean) => { setDlg(null); resolver.current(v) }
  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div id="toasts" role="status" aria-live="polite">{toasts.map(t => <div key={t.id} className={'toast ' + t.kind}>{t.msg}</div>)}</div>
      {dlg && (
        <Modal title="Are you sure?" onClose={() => close(false)}
          foot={<><button className="btn" onClick={() => close(false)}>Cancel</button><button className="btn danger" onClick={() => close(true)}>{dlg.ok}</button></>}>
          <p>{dlg.msg}</p>
        </Modal>
      )}
    </Ctx.Provider>
  )
}
