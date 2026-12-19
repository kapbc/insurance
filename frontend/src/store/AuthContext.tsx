import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { login as apiLogin, logoutRemote, register as apiRegister } from '../api/auth'
import { loadSession, saveSession } from '../api/connection'
import type { DataSource, Session } from '../types'

interface AuthContextValue {
  session: Session | null
  login: (username: string, password: string) => Promise<{ session: Session; source: DataSource }>
  register: (username: string, email: string, password: string) => Promise<{ session: Session; source: DataSource }>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => loadSession())

  const login = useCallback(async (username: string, password: string) => {
    const result = await apiLogin(username, password)
    setSession(result.session)
    saveSession(result.session)
    return result
  }, [])

  const register = useCallback(async (username: string, email: string, password: string) => {
    const result = await apiRegister(username, email, password)
    setSession(result.session)
    saveSession(result.session)
    return result
  }, [])

  const logout = useCallback(() => {
    logoutRemote(session?.token)
    setSession(null)
    saveSession(null)
  }, [session])

  const value = useMemo(() => ({ session, login, register, logout }), [session, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
