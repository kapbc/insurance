import { uid } from '../lib/id'
import type { ChatMessage, ChatThread } from '../types'

/**
 * 演示模式下的本地“数据库”：会话元数据存 chat_threads 等价结构，
 * 消息按会话 id 归档，二者都按用户维度隔离（localStorage key 带 userId）。
 */

const THREADS_KEY = (userId: number) => `ab_demo_threads_v1_${userId}`
const MESSAGES_KEY = (userId: number) => `ab_demo_messages_v1_${userId}`

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 存储不可用时静默降级为内存态 */
  }
}

const SEED_TIME = '2026-08-09T13:26:00+08:00'

function seedThreads(): ChatThread[] {
  return [
    { id: 'th-claim', title: '理赔咨询', created_at: SEED_TIME, updated_at: '2026-08-09T13:26:00+08:00' },
    { id: 'th-clause', title: '条款问题咨询', created_at: SEED_TIME, updated_at: '2026-08-09T13:25:00+08:00' },
    { id: 'th-family', title: '家人投保咨询', created_at: SEED_TIME, updated_at: '2026-08-09T13:24:00+08:00' },
    { id: 'th-personal', title: '个人投保咨询', created_at: SEED_TIME, updated_at: '2026-08-09T13:23:00+08:00' },
  ]
}

function seedMessages(): Record<string, ChatMessage[]> {
  return {
    'th-claim': [
      {
        id: 'm-claim-1',
        thread_id: 'th-claim',
        role: 'user',
        content: '家人住院了，意外险和医疗险的理赔流程是怎样的？',
        created_at: '2026-08-09T13:26:00+08:00',
      },
      {
        id: 'm-claim-2',
        thread_id: 'th-claim',
        role: 'assistant',
        content: `别着急，理赔可以分四步走：

1. **及时报案**：意外险建议 48 小时内通过保险公司官方渠道报案，医疗险一般要求出院后 10 日内。
2. **准备材料**：病历、诊断证明、费用清单、发票原件、身份证及银行卡；意外事故还需事故证明。
3. **提交审核**：线上上传后保险公司一般 5-30 日内核定，材料齐全会快很多。
4. **赔款到账**：审核通过后直接转入指定账户。

> 提示：医疗险遵循“先社保后商保”的顺序，社保报销凭证要留存好，可以抵扣免赔额。

需要我按具体险种帮你列一份材料清单吗？`,
        created_at: '2026-08-09T13:26:30+08:00',
      },
    ],
    'th-clause': [
      {
        id: 'm-clause-1',
        thread_id: 'th-clause',
        role: 'user',
        content: '重疾险里的等待期是什么意思？',
        created_at: '2026-08-09T13:25:00+08:00',
      },
      {
        id: 'm-clause-2',
        thread_id: 'th-clause',
        role: 'assistant',
        content: `**等待期**是指保单生效后的一段时间内，因非意外原因确诊约定疾病，保险公司不承担赔付责任。

- 重疾险常见等待期为 **90 天或 180 天**，医疗险多为 30-90 天；
- 因**意外伤害**导致的保险事故通常不受等待期限制；
- 等待期内确诊，多数产品会退还已交保费并终止合同，少数会除外该项疾病后继续承保。

所以投保后尽量别在等待期内做非必要的体检；如果只是常规复查，也不影响后续理赔。`,
        created_at: '2026-08-09T13:25:40+08:00',
      },
    ],
    'th-family': [
      {
        id: 'm-family-1',
        thread_id: 'th-family',
        role: 'user',
        content: '想给 60 岁的父母配置保险，预算一年 3000 左右，有什么建议？',
        created_at: '2026-08-09T13:24:00+08:00',
      },
      {
        id: 'm-family-2',
        thread_id: 'th-family',
        role: 'assistant',
        content: `给父母配置保障，重点是把**大额医疗支出**和**意外骨折**风险转移出去：

- **意外险**：年龄放宽、健康告知宽松，优先选意外医疗 0 免赔的产品；
- **百万医疗险**：60 周岁仍在多数产品投保范围内，重点看能否通过健康告知，保证续保期越长越好；
- **防癌医疗险**：若因三高、糖尿病无法通过百万医疗健康告知，可退而选择防癌医疗。

预算 3000 元/年以内，通常可以先给两位老人各配一份意外险 + 百万医疗险。需要我按这个预算拆解一下保费吗？`,
        created_at: '2026-08-09T13:24:40+08:00',
      },
    ],
    'th-personal': [
      {
        id: 'm-personal-1',
        thread_id: 'th-personal',
        role: 'user',
        content: '我 30 岁，年收入 20 万，有房贷，应该先买什么保险？',
        created_at: '2026-08-09T13:23:00+08:00',
      },
      {
        id: 'm-personal-2',
        thread_id: 'th-personal',
        role: 'assistant',
        content: `30 岁、有房贷，正处在家庭责任最重的阶段，建议按下面的顺序配置：

1. **百万医疗险**：先兜住大额住院和特药费用，年缴几百元；
2. **重疾险**：保额建议覆盖 3-5 年收入，确诊后弥补康复期收入损失；
3. **定期寿险**：保额覆盖房贷余额 + 5-10 年家庭支出，给家人留一份确定性；
4. **意外险**：杠杆最高，一年几十到一百元。

整体年缴保费控制在年收入的 8%-10% 比较合适。方便告诉我你的职业类别和现有社保情况吗？我可以再帮你细化保额。`,
        created_at: '2026-08-09T13:23:40+08:00',
      },
    ],
  }
}

function ensureSeeded(userId: number): {
  threads: ChatThread[]
  messages: Record<string, ChatMessage[]>
} {
  let threads = readJson<ChatThread[] | null>(THREADS_KEY(userId), null)
  let messages = readJson<Record<string, ChatMessage[]> | null>(MESSAGES_KEY(userId), null)
  if (!threads) {
    threads = seedThreads()
    writeJson(THREADS_KEY(userId), threads)
  }
  if (!messages) {
    messages = seedMessages()
    writeJson(MESSAGES_KEY(userId), messages)
  }
  return { threads, messages }
}

export const demoStore = {
  listThreads(userId: number): ChatThread[] {
    const { threads } = ensureSeeded(userId)
    return [...threads].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  },

  createThread(userId: number, title = '新咨询'): ChatThread {
    const { threads, messages } = ensureSeeded(userId)
    const now = new Date().toISOString()
    const thread: ChatThread = { id: uid('th'), title, created_at: now, updated_at: now }
    threads.push(thread)
    messages[thread.id] = []
    writeJson(THREADS_KEY(userId), threads)
    writeJson(MESSAGES_KEY(userId), messages)
    return thread
  },

  renameThread(userId: number, threadId: string, title: string): ChatThread | null {
    const { threads } = ensureSeeded(userId)
    const target = threads.find((t) => t.id === threadId)
    if (!target) return null
    target.title = title
    target.updated_at = new Date().toISOString()
    writeJson(THREADS_KEY(userId), threads)
    return target
  },

  deleteThread(userId: number, threadId: string): void {
    const { threads, messages } = ensureSeeded(userId)
    writeJson(
      THREADS_KEY(userId),
      threads.filter((t) => t.id !== threadId),
    )
    delete messages[threadId]
    writeJson(MESSAGES_KEY(userId), messages)
  },

  listMessages(userId: number, threadId: string): ChatMessage[] {
    const { messages } = ensureSeeded(userId)
    return messages[threadId] ?? []
  },

  appendMessage(userId: number, threadId: string, message: ChatMessage): ChatMessage {
    const { threads, messages } = ensureSeeded(userId)
    if (!messages[threadId]) messages[threadId] = []
    messages[threadId].push(message)
    const target = threads.find((t) => t.id === threadId)
    if (target) {
      target.updated_at = message.created_at
      writeJson(THREADS_KEY(userId), threads)
    }
    writeJson(MESSAGES_KEY(userId), messages)
    return message
  },

  updateMessage(userId: number, threadId: string, messageId: string, patch: Partial<ChatMessage>): void {
    const { messages } = ensureSeeded(userId)
    const list = messages[threadId]
    if (!list) return
    const idx = list.findIndex((m) => m.id === messageId)
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...patch }
      writeJson(MESSAGES_KEY(userId), messages)
    }
  },

  deleteMessage(userId: number, threadId: string, messageId: string): void {
    const { messages } = ensureSeeded(userId)
    const list = messages[threadId]
    if (!list) return
    messages[threadId] = list.filter((m) => m.id !== messageId)
    writeJson(MESSAGES_KEY(userId), messages)
  },
}
