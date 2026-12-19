import type { Session } from '../types'

/** 演示模式的后端连接状态：remote = 已连上 FastAPI，demo = 使用本地演示数据 */
export type BackendMode = 'unknown' | 'remote' | 'demo'

const STORAGE_KEY = 'ab_backend_mode'

let mode: BackendMode = 'unknown'
const listeners = new Set<() => void>()

export const connectionStore = {
  get(): BackendMode {
    return mode
  },
  set(next: BackendMode) {
    if (mode === next) return
    mode = next
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
    listeners.forEach((fn) => fn())
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

const SESSION_KEY = 'ab_session'

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}
