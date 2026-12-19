export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException ? err.name === 'AbortError' : (err as Error)?.name === 'AbortError'
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

/**
 * 统一请求封装：自动附加 JSON 头、Bearer Token 与 x-user-id。
 * 后端约定（见《保险业务接口文档》）：
 * - 统一前缀 /api/v1，响应默认 JSON
 * - 需要登录的接口携带 Authorization: Bearer <access_token>
 * - 会话接口同时携带 x-user-id 请求头（当前阶段用它标识用户归属）
 * - 错误响应为 { code, message }
 */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
  session?: { token?: string; userId?: number },
): Promise<T> {
  const { body, headers, ...rest } = options
  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (body !== undefined) finalHeaders.set('Content-Type', 'application/json')
  if (session?.token) finalHeaders.set('Authorization', `Bearer ${session.token}`)
  if (session?.userId !== undefined) finalHeaders.set('x-user-id', String(session.userId))

  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (isAbortError(err)) throw err
    throw new ApiError('无法连接后端服务', 0)
  }

  if (!res.ok) {
    let message = `请求失败（${res.status}）`
    let code: string | undefined
    try {
      const data = await res.json()
      if (typeof data?.message === 'string' && data.message) message = data.message
      if (typeof data?.code === 'string') code = data.code
      if (typeof data?.detail === 'string') message = data.detail
      else if (Array.isArray(data?.detail) && data.detail.length > 0) {
        const first = data.detail[0]
        if (typeof first?.msg === 'string') message = first.msg
      }
    } catch {
      /* 非 JSON 响应（例如代理错误页） */
    }
    throw new ApiError(message, res.status, code)
  }

  if (res.status === 204) return undefined as T
  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new ApiError('后端返回了非 JSON 响应', res.status)
  }
  return (await res.json()) as T
}
