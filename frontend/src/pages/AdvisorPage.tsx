import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowUp,
  CircleAlert,
  Headset,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { SiteHeader } from '../components/SiteHeader'
import { MarkdownLite } from '../components/MarkdownLite'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  createThread,
  deleteThread,
  demoPersistence,
  listMessages,
  listThreads,
  renameThread,
  sendMessageStream,
  type ChatAuth,
} from '../api/chat'
import { connectionStore, type BackendMode } from '../api/connection'
import { isAbortError } from '../api/client'
import { SUGGESTION_PROMPTS, deriveThreadTitle } from '../data/advisorEngine'
import { formatClockTime, formatShortTime } from '../lib/format'
import { uid } from '../lib/id'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import type { ChatMessage, ChatThread, Session } from '../types'

const MAX_TEXTAREA_HEIGHT = 168

export function AdvisorPage() {
  const { session } = useAuth()
  if (!session) return <Navigate to="/" replace />
  return <AdvisorWorkspace key={session.user.id} session={session} />
}

function AdvisorWorkspace({ session }: { session: Session }) {
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const auth = useMemo<ChatAuth>(() => ({ userId: session.user.id, token: session.token }), [session])
  const mode = useSyncExternalStore<BackendMode>(
    connectionStore.subscribe,
    connectionStore.get,
    () => 'unknown',
  )

  const [threads, setThreads] = useState<ChatThread[]>([])
  const [threadsLoading, setThreadsLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [input, setInput] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ChatThread | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const loadSeqRef = useRef(0)
  const messagesRef = useRef<HTMLDivElement>(null)
  const nearBottomRef = useRef(true)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const cancelRenameRef = useRef(false)
  const discardThreadRef = useRef<string | null>(null)
  const initialDraftRef = useRef((location.state as { draft?: string } | null)?.draft ?? '')

  const openThread = useCallback(
    async (threadId: string) => {
      abortRef.current?.abort()
      const seq = ++loadSeqRef.current
      setActiveId(threadId)
      setMessages([])
      setMessagesLoading(true)
      setRenamingId(null)
      setSidebarOpen(false)
      nearBottomRef.current = true
      const list = await listMessages(auth, threadId)
      if (seq !== loadSeqRef.current) return
      setMessages(list)
      setMessagesLoading(false)
      requestAnimationFrame(() => {
        const el = messagesRef.current
        if (el) el.scrollTop = el.scrollHeight
      })
    },
    [auth],
  )

  // 初始化：加载会话列表；若有产品详情带来的咨询草稿则打开空白会话并预填
  useEffect(() => {
    let alive = true
    setThreadsLoading(true)
    listThreads(auth)
      .then((list) => {
        if (!alive) return
        setThreads(list)
        setThreadsLoading(false)
        if (initialDraftRef.current) {
          const draft = initialDraftRef.current
          initialDraftRef.current = ''
          setInput(draft)
          navigate(location.pathname, { replace: true, state: null })
          requestAnimationFrame(() => {
            const el = textareaRef.current
            if (el) {
              el.focus()
              el.style.height = 'auto'
              el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`
            }
          })
          return
        }
        if (list.length > 0) void openThread(list[0].id)
      })
      .catch(() => {
        if (alive) setThreadsLoading(false)
      })
    return () => {
      alive = false
      abortRef.current?.abort()
    }
    // location.pathname 稳定；仅在用户切换时重新初始化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, openThread])

  // 新消息 / 流式增量时保持贴底滚动
  useEffect(() => {
    if (!nearBottomRef.current) return
    const el = messagesRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  const handleScroll = () => {
    const el = messagesRef.current
    if (!el) return
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140
  }

  const stopStreaming = () => abortRef.current?.abort()

  const runAssistant = useCallback(
    async (threadId: string, content: string, history: ChatMessage[], userMsg?: ChatMessage) => {
      const now = new Date().toISOString()
      const assistantMsg: ChatMessage = {
        id: uid('m'),
        thread_id: threadId,
        role: 'assistant',
        content: '',
        created_at: now,
        streaming: true,
      }
      setMessages((prev) => [...prev, assistantMsg])
      nearBottomRef.current = true

      // 本地消息缓存：无论真假后端都写入一份，后端未提供消息接口时也能恢复历史
      if (userMsg) demoPersistence.append(auth.userId, threadId, userMsg)

      const controller = new AbortController()
      abortRef.current = controller
      setStreaming(true)
      let acc = ''

      try {
        const res = await sendMessageStream({
          auth,
          threadId,
          content,
          history,
          signal: controller.signal,
          onDelta: (delta) => {
            acc += delta
            setMessages((prev) => prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: acc } : m)))
          },
        })
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: res.content, streaming: false } : m)),
        )
        demoPersistence.append(auth.userId, threadId, { ...assistantMsg, content: res.content })
      } catch (err) {
        if (isAbortError(err)) {
          const partial = acc ? `${acc}\n\n（已停止生成）` : '已停止生成。'
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: partial, streaming: false } : m)),
          )
          if (discardThreadRef.current !== threadId) {
            demoPersistence.append(auth.userId, threadId, { ...assistantMsg, content: partial })
          }
        } else {
          const reason = err instanceof Error ? err.message : '回复生成失败，请稍后重试'
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsg.id ? { ...m, streaming: false, error: reason } : m)),
          )
          if (acc) demoPersistence.append(auth.userId, threadId, { ...assistantMsg, content: acc })
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          setStreaming(false)
        }
      }
    },
    [auth],
  )

  const sendMessage = async (raw?: string) => {
    const content = (raw ?? input).trim()
    if (!content || streaming) return
    setInput('')
    const textarea = textareaRef.current
    if (textarea) textarea.style.height = 'auto'
    nearBottomRef.current = true

    let threadId = activeId
    if (!threadId) {
      try {
        const thread = await createThread(auth, deriveThreadTitle(content))
        loadSeqRef.current += 1
        setThreads((prev) => [thread, ...prev])
        setActiveId(thread.id)
        threadId = thread.id
      } catch {
        setInput(content)
        toast('创建会话失败，请稍后重试', 'error')
        return
      }
    }

    const now = new Date().toISOString()
    const userMsg: ChatMessage = {
      id: uid('m'),
      thread_id: threadId,
      role: 'user',
      content,
      created_at: now,
    }
    const history = [...messages, userMsg]
    setMessages((prev) => [...prev, userMsg])
    setThreads((prev) =>
      prev
        .map((t) => (t.id === threadId ? { ...t, updated_at: now } : t))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    )
    await runAssistant(threadId, content, history, userMsg)
  }

  const retryLast = async () => {
    if (streaming) return
    const failedIndex = messages.findIndex((m) => m.error)
    if (failedIndex < 0) return
    const before = messages.slice(0, failedIndex)
    const lastUser = [...before].reverse().find((m) => m.role === 'user')
    if (!lastUser) return
    setMessages(before)
    const history = before.slice(0, before.findIndex((m) => m.id === lastUser.id) + 1)
    // 用户消息此前已写入本地缓存，这里只重新生成回复，避免重复写入
    await runAssistant(lastUser.thread_id, lastUser.content, history)
  }

  const startNewThread = () => {
    abortRef.current?.abort()
    loadSeqRef.current += 1
    setActiveId(null)
    setMessages([])
    setMessagesLoading(false)
    setInput('')
    setRenamingId(null)
    setSidebarOpen(false)
    nearBottomRef.current = true
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const beginRename = (thread: ChatThread) => {
    cancelRenameRef.current = false
    setRenamingId(thread.id)
    setRenameValue(thread.title)
  }

  const commitRename = async (thread: ChatThread) => {
    if (cancelRenameRef.current) {
      cancelRenameRef.current = false
      setRenamingId(null)
      return
    }
    const title = renameValue.trim()
    setRenamingId(null)
    if (!title || title === thread.title) return
    try {
      const updated = await renameThread(auth, thread.id, title)
      setThreads((prev) =>
        prev.map((t) =>
          t.id === thread.id ? { ...t, title: updated?.title ?? title, updated_at: updated?.updated_at ?? t.updated_at } : t,
        ),
      )
      toast('会话已重命名', 'success')
    } catch {
      toast('重命名失败，请稍后重试', 'error')
    }
  }

  const handleRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      cancelRenameRef.current = true
      event.currentTarget.blur()
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      event.currentTarget.blur()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeleteTarget(null)
    discardThreadRef.current = target.id
    if (activeId === target.id) {
      abortRef.current?.abort()
      loadSeqRef.current += 1
      setActiveId(null)
      setMessages([])
      setMessagesLoading(false)
    }
    try {
      await deleteThread(auth, target.id)
      setThreads((prev) => prev.filter((t) => t.id !== target.id))
      toast('会话已删除', 'success')
    } catch {
      toast('删除失败，请稍后重试', 'error')
    }
  }

  const handleInputChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value)
    const el = event.currentTarget
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`
  }

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.repeat) return
    void sendMessage()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void sendMessage()
  }

  const activeThread = threads.find((t) => t.id === activeId) ?? null
  const showChat = messagesLoading || messages.length > 0

  const modeLabel =
    mode === 'remote' ? '已连接后端服务' : mode === 'demo' ? '演示模式 · 本地数据' : '正在检测后端服务…'

  return (
    <div className="advisor-page">
      <SiteHeader
        variant="advisor"
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        sidebarOpen={sidebarOpen}
      />

      <div className="advisor-body">
        {sidebarOpen && <div className="sidebar-backdrop" aria-hidden="true" onClick={() => setSidebarOpen(false)} />}

        <aside className={`advisor-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="会话管理">
          <button type="button" className="btn btn-primary btn-block new-chat-btn" onClick={startNewThread}>
            <Plus size={18} aria-hidden="true" />
            新建咨询
          </button>

          <div className="thread-list-head">
            <span>会话列表</span>
            <span className="thread-count">{threads.length}</span>
          </div>

          {threadsLoading ? (
            <ul className="thread-skeleton" aria-label="正在加载会话列表">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="skeleton-row">
                  <span className="skeleton skeleton-icon" />
                  <span className="skeleton-lines">
                    <span className="skeleton skeleton-line w-60" />
                    <span className="skeleton skeleton-line w-40" />
                  </span>
                </li>
              ))}
            </ul>
          ) : threads.length === 0 ? (
            <div className="thread-empty">
              <MessageCircle size={22} aria-hidden="true" />
              <p>还没有咨询记录</p>
              <span>在右侧输入你的保障需求，开始第一次咨询。</span>
            </div>
          ) : (
            <ul className="thread-list">
              {threads.map((thread) => {
                const isActive = activeId === thread.id
                return (
                  <li key={thread.id} className={`thread-item ${isActive ? 'active' : ''}`}>
                    {renamingId === thread.id ? (
                      <form
                        className="thread-rename-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          const active = document.activeElement as HTMLElement | null
                          active?.blur()
                        }}
                      >
                        <input
                          className="thread-rename-input"
                          value={renameValue}
                          maxLength={30}
                          aria-label="重命名会话"
                          autoFocus
                          onFocus={(event) => event.currentTarget.select()}
                          onChange={(event) => setRenameValue(event.target.value)}
                          onKeyDown={handleRenameKeyDown}
                          onBlur={() => void commitRename(thread)}
                        />
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="thread-main"
                          onClick={() => void openThread(thread.id)}
                          aria-current={isActive ? 'true' : undefined}
                        >
                          <MessageCircle size={17} className="thread-icon" aria-hidden="true" />
                          <span className="thread-text">
                            <span className="thread-title">{thread.title}</span>
                            <span className="thread-time">{formatShortTime(thread.updated_at)}</span>
                          </span>
                        </button>
                        <div className="thread-actions">
                          <button
                            type="button"
                            className="thread-action"
                            aria-label={`重命名会话：${thread.title}`}
                            title="重命名"
                            onClick={() => beginRename(thread)}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="thread-action danger"
                            aria-label={`删除会话：${thread.title}`}
                            title="删除"
                            onClick={() => setDeleteTarget(thread)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          <div className={`sidebar-foot ${mode}`}>
            {mode === 'remote' ? <Wifi size={13} aria-hidden="true" /> : <WifiOff size={13} aria-hidden="true" />}
            <span className="conn-dot" aria-hidden="true" />
            <span>{modeLabel}</span>
          </div>
        </aside>

        <section className="advisor-main" aria-label="智能顾问对话">
          {!showChat ? (
            <div className="chat-empty">
              <div className="chat-empty-inner">
                <span className="chat-empty-icon" aria-hidden="true">
                  <Headset size={34} />
                </span>
                <h1 className="chat-empty-title">你好，我是安心保智能顾问</h1>
                <p className="chat-empty-desc">
                  告诉我你的年龄、职业、预算和关注的保障类型，我会协助你梳理保险方案。
                </p>

                <div className="chat-suggestions">
                  <p className="chat-suggestions-title">
                    <Sparkles size={15} aria-hidden="true" />
                    试试这样问
                  </p>
                  <div className="chat-suggestion-grid">
                    {SUGGESTION_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="suggestion-chip"
                        onClick={() => void sendMessage(prompt)}
                      >
                        <span>{prompt}</span>
                        <ArrowUp size={15} className="suggestion-arrow" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
                <p className="chat-empty-note">回答基于产品库与通用投保常识生成，仅供参考；投保前请仔细阅读条款与健康告知。</p>
              </div>
            </div>
          ) : (
            <>
              <div className="chat-topbar">
                <div className="chat-topbar-title">
                  <span className="chat-topbar-name">{activeThread?.title ?? '新咨询'}</span>
                  <span className="chat-topbar-tag">AI 生成内容仅供参考</span>
                </div>
                <button type="button" className="btn btn-outline btn-sm chat-topbar-new" onClick={startNewThread}>
                  <Plus size={15} aria-hidden="true" />
                  新咨询
                </button>
              </div>

              <div className="chat-scroll" ref={messagesRef} onScroll={handleScroll} role="log" aria-label="对话消息" aria-live="polite">
                <div className="chat-thread">
                  {messagesLoading ? (
                    <div className="chat-loading" role="status">
                      <span className="spinner" aria-hidden="true" />
                      正在加载会话…
                    </div>
                  ) : (
                    messages.map((message) => {
                      if (message.role === 'user') {
                        return (
                          <div key={message.id} className="msg-row user">
                            <div className="msg-content">
                              <div className="msg-bubble user">
                                <p className="msg-user-text">{message.content}</p>
                              </div>
                              <p className="msg-meta">我 · {formatClockTime(message.created_at)}</p>
                            </div>
                          </div>
                        )
                      }
                      return (
                        <div key={message.id} className="msg-row assistant">
                          <span className="msg-avatar" aria-hidden="true">
                            <Headset size={18} />
                          </span>
                          <div className="msg-content">
                            {message.error ? (
                              <div className="msg-bubble error" role="alert">
                                <div className="msg-error-row">
                                  <CircleAlert size={17} aria-hidden="true" />
                                  <div>
                                    <p className="msg-error-title">回复生成中断</p>
                                    <p className="msg-error-desc">{message.error}</p>
                                  </div>
                                </div>
                                <button type="button" className="btn btn-outline btn-sm msg-retry" onClick={() => void retryLast()}>
                                  <RotateCcw size={14} aria-hidden="true" />
                                  重新生成
                                </button>
                              </div>
                            ) : message.streaming && !message.content ? (
                              <div className="msg-bubble assistant">
                                <div className="typing" role="status">
                                  <span className="typing-dots" aria-hidden="true">
                                    <i />
                                    <i />
                                    <i />
                                  </span>
                                  <span>正在梳理保障方案…</span>
                                </div>
                              </div>
                            ) : (
                              <div className="msg-bubble assistant">
                                <MarkdownLite content={message.content} />
                                {message.streaming && <span className="stream-caret" aria-hidden="true" />}
                              </div>
                            )}
                            <p className="msg-meta">
                              {message.streaming ? '安心保顾问 · 正在输入…' : `安心保顾问 · ${formatClockTime(message.created_at)}`}
                            </p>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </>
          )}

          <div className="composer-wrap">
            <form className="composer" onSubmit={handleSubmit}>
              <label htmlFor="chat-input" className="sr-only">
                输入你的保障需求
              </label>
              <textarea
                id="chat-input"
                ref={textareaRef}
                className="composer-input"
                rows={1}
                placeholder="说说你的年龄、预算和想保的风险…"
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleComposerKeyDown}
                disabled={messagesLoading}
              />
              {streaming ? (
                <button type="button" className="composer-send stop" aria-label="停止生成" title="停止生成" onClick={stopStreaming}>
                  <Square size={15} fill="currentColor" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  className="composer-send"
                  aria-label="发送消息"
                  title="发送"
                  disabled={!input.trim() || messagesLoading}
                >
                  <ArrowUp size={20} aria-hidden="true" />
                </button>
              )}
            </form>
            <p className="composer-hint">Enter 发送 · Shift + Enter 换行 · 内容由 AI 生成，投保前请以保险条款为准</p>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除这条会话？"
        description={
          deleteTarget
            ? `「${deleteTarget.title}」中的全部聊天记录将被删除，且无法恢复。`
            : '会话中的全部聊天记录将被删除，且无法恢复。'
        }
        confirmLabel="删除会话"
        cancelLabel="取消"
        danger
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
