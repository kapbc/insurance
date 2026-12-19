import type { DataSource, Session, User } from '../types'
import { ApiError, request } from './client'
import { connectionStore } from './connection'

const DEMO_NICKNAMES: Record<string, string> = {
  admin: '黑马-虎哥',
  heima: '黑马-虎哥',
  huge: 'huge',
}

function demoUserId(username: string): number {
  // 文档约定：会话与用户绑定，x-user-id 标识当前登录用户
  if (['admin', 'heima', 'huge'].includes(username)) return 1
  let hash = 0
  for (const ch of username) hash = (hash * 31 + ch.charCodeAt(0)) % 1000
  return hash + 2
}

function buildDemoSession(username: string): Session {
  const user: User = {
    id: demoUserId(username),
    username,
    nickname: DEMO_NICKNAMES[username] ?? username,
  }
  return { token: `demo-token-${btoa(unescape(encodeURIComponent(username))).slice(0, 16)}`, user }
}

/** 后端登录 / 注册响应：{ access_token, token_type, user: { id, username, email, display_name } } */
interface RemoteAuthPayload {
  access_token?: string
  token?: string
  token_type?: string
  user?: {
    id?: number | string
    username?: string
    email?: string
    display_name?: string
    displayName?: string
    nickname?: string
    name?: string
  }
  data?: RemoteAuthPayload
}

function normalizeRemoteSession(payload: RemoteAuthPayload, fallbackUsername: string): Session | null {
  const root = payload.data ?? payload
  const token = root.access_token ?? root.token ?? payload.access_token ?? payload.token
  if (!token) return null
  const rawUser = root.user ?? payload.user ?? {}
  const id = Number(rawUser.id ?? 1)
  const username = rawUser.username ?? fallbackUsername
  return {
    token,
    user: {
      id: Number.isFinite(id) && id > 0 ? id : 1,
      username,
      nickname: rawUser.display_name ?? rawUser.displayName ?? rawUser.nickname ?? rawUser.name ?? DEMO_NICKNAMES[username] ?? username,
    },
  }
}

export interface AuthResult {
  session: Session
  source: DataSource
}

function assertCredentials(username: string, password: string) {
  const name = username.trim()
  if (!name) throw new Error('请输入用户名')
  if (!password) throw new Error('请输入密码')
  if (password.length < 6) throw new Error('密码至少 6 位，请检查后重试')
}

/** 登录：POST /api/v1/auth/login；后端不可用时降级为演示登录 */
export async function login(username: string, password: string): Promise<AuthResult> {
  const name = username.trim()
  assertCredentials(name, password)

  if (connectionStore.get() !== 'demo') {
    try {
      const payload = await request<RemoteAuthPayload>('/api/v1/auth/login', {
        method: 'POST',
        body: { username: name, password },
      })
      const session = normalizeRemoteSession(payload ?? {}, name)
      if (session) {
        connectionStore.set('remote')
        return { session, source: 'remote' }
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 401 || err.status === 409)) {
        // 凭证错误直接反馈给用户；只有接口不存在或服务不可达时才降级
        throw new Error('用户名/邮箱或密码错误，请重新输入')
      }
    }
  }

  connectionStore.set('demo')
  return { session: buildDemoSession(name), source: 'demo' }
}

/** 注册：POST /api/v1/auth/register，成功后直接返回登录态 */
export async function register(username: string, email: string, password: string): Promise<AuthResult> {
  const name = username.trim()
  const mail = email.trim()
  if (!name) throw new Error('请输入用户名')
  if (!mail || !mail.includes('@')) throw new Error('请输入正确的邮箱地址')
  assertCredentials(name, password)

  if (connectionStore.get() !== 'demo') {
    try {
      const payload = await request<RemoteAuthPayload>('/api/v1/auth/register', {
        method: 'POST',
        body: { username: name, email: mail, password },
      })
      const session = normalizeRemoteSession(payload ?? {}, name)
      if (session) {
        connectionStore.set('remote')
        return { session, source: 'remote' }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        throw new Error('用户名或邮箱已被注册，请更换后重试')
      }
      if (err instanceof ApiError && err.status === 400) {
        throw new Error('注册信息不符合要求：用户名不能为空、邮箱需包含 @、密码至少 6 位')
      }
    }
  }

  connectionStore.set('demo')
  return { session: buildDemoSession(name), source: 'demo' }
}

/** 退出登录（选做接口）：POST /api/v1/auth/logout，失败不影响本地退出 */
export function logoutRemote(token?: string): void {
  if (!token || connectionStore.get() !== 'remote') return
  void request('/api/v1/auth/logout', { method: 'POST' }, { token }).catch(() => undefined)
}
