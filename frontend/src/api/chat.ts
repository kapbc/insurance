import { deriveThreadTitle, generateAdvisorReply } from '../data/advisorEngine'
import { demoStore } from '../data/mockDb'
import { uid } from '../lib/id'
import type { ChatMessage, ChatThread, DataSource } from '../types'
import { ApiError, API_BASE, isAbortError, request } from './client'
import { connectionStore } from './connection'

export interface ChatAuth {
  userId: number
  token?: string
}

/** 会话管理接口前缀（依据《Day04.会话管理》：/api/v1/chat-threads） */
const THREADS_PATH = '/api/v1/chat-threads'

function unwrapItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    for (const key of ['items', 'data', 'threads', 'messages', 'results']) {
      if (Array.isArray(obj[key])) return obj[key] as unknown[]
    }
  }
  return []
}

function unwrapEntity(payload: unknown): Record<string, unknown> {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    for (const key of ['data', 'thread', 'message']) {
      const nested = obj[key]
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        return nested as Record<string, unknown>
      }
    }
    return obj
  }
  return {}
}

function normalizeThread(raw: unknown): ChatThread {
  const r = raw as Record<string, unknown>
  const now = new Date().toISOString()
  return {
    id: String(r.id ?? r.thread_id ?? uid('th')),
    title: String(r.title ?? '新会话'),
    created_at: String(r.created_at ?? now),
    updated_at: String(r.updated_at ?? r.created_at ?? now),
  }
}

function normalizeMessage(raw: unknown, threadId: string): ChatMessage {
  const r = raw as Record<string, unknown>
  const role = r.role === 'user' ? 'user' : 'assistant'
  return {
    id: String(r.id ?? uid('m')),
    thread_id: String(r.thread_id ?? threadId),
    role,
    content: String(r.content ?? ''),
    created_at: String(r.created_at ?? new Date().toISOString()),
  }
}

function shouldTryRemote(): boolean {
  return connectionStore.get() !== 'demo'
}

/* ------------------------------- 会话管理 ------------------------------- */

/** GET /api/v1/chat-threads：查询当前用户的会话列表（按更新时间倒序） */
export async function listThreads(auth: ChatAuth): Promise<ChatThread[]> {
  if (shouldTryRemote()) {
    try {
      const payload = await request<unknown>(THREADS_PATH, {}, auth)
      connectionStore.set('remote')
      return unwrapItems(payload)
        .map(normalizeThread)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    } catch {
      connectionStore.set('demo')
    }
  }
  return demoStore.listThreads(auth.userId)
}

/** POST /api/v1/chat-threads：创建会话（title 默认「新会话」，1-200 字） */
export async function createThread(auth: ChatAuth, title = '新会话'): Promise<ChatThread> {
  if (shouldTryRemote()) {
    try {
      const payload = await request<unknown>(THREADS_PATH, { method: 'POST', body: { title } }, auth)
      connectionStore.set('remote')
      return normalizeThread(unwrapEntity(payload))
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) connectionStore.set('demo')
    }
  }
  return demoStore.createThread(auth.userId, title)
}

/** PATCH /api/v1/chat-threads/{thread_id}：重命名会话 */
export async function renameThread(auth: ChatAuth, threadId: string, title: string): Promise<ChatThread | null> {
  if (shouldTryRemote()) {
    try {
      const payload = await request<unknown>(
        `${THREADS_PATH}/${encodeURIComponent(threadId)}`,
        { method: 'PATCH', body: { title } },
        auth,
      )
      return normalizeThread(unwrapEntity(payload))
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) connectionStore.set('demo')
    }
  }
  return demoStore.renameThread(auth.userId, threadId, title)
}

/** DELETE /api/v1/chat-threads/{thread_id}：删除会话（204 No Content） */
export async function deleteThread(auth: ChatAuth, threadId: string): Promise<void> {
  if (shouldTryRemote()) {
    try {
      await request<unknown>(`${THREADS_PATH}/${encodeURIComponent(threadId)}`, { method: 'DELETE' }, auth)
      return
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) connectionStore.set('demo')
    }
  }
  demoStore.deleteThread(auth.userId, threadId)
}

/**
 * 查询会话历史消息：优先走约定接口 GET /api/v1/chat-threads/{thread_id}/messages；
 * 后端尚未提供该接口时回退到本地消息缓存，保证历史记录不丢失。
 */
export async function listMessages(auth: ChatAuth, threadId: string): Promise<ChatMessage[]> {
  if (connectionStore.get() === 'remote') {
    try {
      const payload = await request<unknown>(`${THREADS_PATH}/${encodeURIComponent(threadId)}/messages`, {}, auth)
      const remote = unwrapItems(payload).map((item) => normalizeMessage(item, threadId))
      if (remote.length > 0) return remote
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) connectionStore.set('demo')
    }
  }
  return demoStore.listMessages(auth.userId, threadId)
}

/* ------------------------------- 对话流 ------------------------------- */

export interface SendMessageParams {
  auth: ChatAuth
  threadId: string
  content: string
  history: ChatMessage[]
  signal?: AbortSignal
  onDelta: (delta: string) => void
}

export interface SendMessageResult {
  source: DataSource
  content: string
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function mockStream(params: SendMessageParams, reply: string): Promise<SendMessageResult> {
  const { signal, onDelta } = params
  // 模拟“思考”停顿，避免瞬间返回
  await sleep(420, signal)
  const chars = Array.from(reply)
  let index = 0
  while (index < chars.length) {
    const size = 2 + Math.floor(Math.random() * 3)
    const chunk = chars.slice(index, index + size).join('')
    index += size
    onDelta(chunk)
    await sleep(18 + Math.random() * 14, signal)
  }
  return { source: 'demo', content: reply }
}

function extractDelta(payload: unknown): string {
  if (typeof payload === 'string') return payload
  if (!payload || typeof payload !== 'object') return ''
  const obj = payload as Record<string, unknown>
  const candidate =
    obj.delta ??
    obj.content ??
    obj.reply ??
    obj.text ??
    (obj.data as Record<string, unknown> | undefined)?.content ??
    (obj.data as Record<string, unknown> | undefined)?.delta
  if (typeof candidate === 'string') return candidate
  const choices = obj.choices as Array<{ delta?: { content?: string }; message?: { content?: string } }> | undefined
  if (Array.isArray(choices) && choices.length > 0) {
    return choices[0].delta?.content ?? choices[0].message?.content ?? ''
  }
  return ''
}

/**
 * 流式发送消息（约定接口）：POST /api/v1/chat-threads/{thread_id}/messages
 * 请求体 { content }，响应支持 text/event-stream（data: {"delta":"..."} / [DONE]）或 JSON { content }。
 */
async function remoteStream(params: SendMessageParams): Promise<SendMessageResult> {
  const { auth, threadId, content, signal, onDelta } = params
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream, application/json',
    'x-user-id': String(auth.userId),
  }
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`

  let res: Response
  try {
    res = await fetch(`${API_BASE}${THREADS_PATH}/${encodeURIComponent(threadId)}/messages`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content }),
      signal,
    })
  } catch (err) {
    if (isAbortError(err)) throw new DOMException('Aborted', 'AbortError')
    throw new ApiError('无法连接后端服务', 0)
  }
  if (!res.ok) throw new ApiError(`请求失败（${res.status}）`, res.status)

  const contentType = res.headers.get('content-type') ?? ''
  let full = ''

  // 1) SSE 流式响应
  if (contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let done = false
    try {
      while (!done) {
        const { value, done: readerDone } = await reader.read()
        done = readerDone
        if (value) buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split(/\r?\n/)
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (!data || data === '[DONE]') {
            if (data === '[DONE]') done = true
            continue
          }
          let delta = data
          try {
            delta = extractDelta(JSON.parse(data))
          } catch {
            /* 非 JSON 的纯文本 data 段 */
          }
          if (delta) {
            full += delta
            onDelta(delta)
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
    if (!full) throw new ApiError('后端返回了空的流式响应', 502)
    return { source: 'remote', content: full }
  }

  // 2) 普通 JSON / 文本响应
  if (contentType.includes('application/json')) {
    const payload = await res.json()
    const msg = normalizeMessage(unwrapEntity(payload), threadId).content || extractDelta(payload)
    if (!msg) throw new ApiError('后端返回了空的响应内容', 502)
    onDelta(msg)
    return { source: 'remote', content: msg }
  }

  const text = (await res.text()).trim()
  if (!text) throw new ApiError('后端返回了空的响应内容', 502)
  onDelta(text)
  return { source: 'remote', content: text }
}

/**
 * 发送消息并流式接收回复：
 * 优先调用后端流式接口；后端未实现或暂不可用时自动降级为本地演示回复，保证对话不中断。
 */
export async function sendMessageStream(params: SendMessageParams): Promise<SendMessageResult> {
  if (connectionStore.get() === 'remote') {
    try {
      return await remoteStream(params)
    } catch (err) {
      if (isAbortError(err)) throw err
      if (err instanceof ApiError && err.status === 0) connectionStore.set('demo')
      // 其余错误（如 404 未实现）仅本次降级为演示回复，不影响会话管理走真实后端
    }
  }
  const reply = generateAdvisorReply(params.content, params.history)
  return mockStream(params, reply)
}

/** 本地消息缓存：无论真实后端还是演示模式都会写入，保证刷新后历史记录可恢复 */
export const demoPersistence = {
  append(userId: number, threadId: string, message: ChatMessage) {
    demoStore.appendMessage(userId, threadId, message)
  },
  update(userId: number, threadId: string, messageId: string, patch: Partial<ChatMessage>) {
    demoStore.updateMessage(userId, threadId, messageId, patch)
  },
  remove(userId: number, threadId: string, messageId: string) {
    demoStore.deleteMessage(userId, threadId, messageId)
  },
  suggestTitle: deriveThreadTitle,
}
