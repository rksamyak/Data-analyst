import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { repo } from '../data'
import { atLeast, type Me, type Role } from '../lib/types'

interface A { me: Me | null; loading: boolean; setMe: (m: Me | null) => void; signOut: () => Promise<void>; can: (min: Role) => boolean }
const Ctx = createContext<A>(null!)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const qc = useQueryClient()
  const refresh = useCallback(() => { repo.auth.getMe().then(setMe).catch(() => setMe(null)).finally(() => setLoading(false)) }, [])
  useEffect(() => { refresh(); return repo.auth.onChange(refresh) }, [refresh])
  const signOut = async () => { await repo.auth.signOut(); qc.clear(); setMe(null) }
  return <Ctx.Provider value={{ me, loading, setMe, signOut, can: min => atLeast(me?.role, min) }}>{children}</Ctx.Provider>
}
