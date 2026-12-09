import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { repo } from '../data'
import { ENTITIES, type LookupName } from './entities'

export function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v)
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [v, ms])
  return d
}

/** id -> label maps used to render owner / company names without joins. */
export function useLookup(name: LookupName) {
  const q = useQuery({
    queryKey: ['lookup', name],
    queryFn: async () => (await repo.all(name)).map(r => ({ id: r.id, label: String(r[ENTITIES[name].titleKey] ?? '—') })),
    staleTime: 60_000,
  })
  const map = new Map((q.data ?? []).map(x => [x.id, x.label]))
  return { options: q.data ?? [], label: (id?: string | null) => (id ? map.get(id) ?? '—' : '—'), loading: q.isLoading }
}

export function useTheme() {
  const [t, setT] = useState<'light' | 'dark'>(() => (localStorage.mtz_theme as 'light' | 'dark') || 'light')
  useEffect(() => { document.documentElement.dataset.theme = t; localStorage.mtz_theme = t }, [t])
  return [t, setT] as const
}
