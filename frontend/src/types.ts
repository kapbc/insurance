export type ProductCategory = '医疗险' | '重疾险' | '寿险' | '意外险'

export type CategoryFilter = '全部' | ProductCategory

export interface ProductResponsibility {
  name: string
  amount: string
  note: string
}

export interface Product {
  id: string
  name: string
  company: string
  category: ProductCategory
  /** 一句话卖点（列表与详情顶部展示） */
  tagline: string
  summary: string
  audience: string
  features: string[]
  /** 年缴保费参考，单位：元 */
  price: number
  cover: string
  coverAlt: string
  rating: number
  reviews: number
  responsibilities: ProductResponsibility[]
  highlights: string[]
  notices: string[]
}

export interface ServiceItem {
  id: string
  title: string
  description: string
  points: string[]
  icon: 'advisor' | 'claim' | 'policy' | 'clause' | 'health' | 'compare'
  accent: string
}

export interface User {
  id: number
  username: string
  nickname: string
}

export interface Session {
  token: string
  user: User
}

export interface ChatThread {
  id: string
  title: string
  created_at: string
  updated_at: string
}

export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  thread_id: string
  role: ChatRole
  content: string
  created_at: string
  /** 仅前端使用：正在流式生成 */
  streaming?: boolean
  /** 仅前端使用：生成失败后的错误提示 */
  error?: string
}

export type DataSource = 'remote' | 'demo'
