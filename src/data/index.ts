import { hasSupabase } from './supabaseClient'
import { supabaseRepo } from './supabaseRepo'
import { mockRepo } from './mockRepo'
import type { Repo } from '../lib/types'

/** The single seam between UI and backend. Everything in the UI imports `repo` from here. */
export const repo: Repo = hasSupabase ? supabaseRepo : mockRepo
