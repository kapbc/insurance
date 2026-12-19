import type { Product, ProductCategory, ServiceItem } from '../types'
import { PRODUCTS } from '../data/products'
import { SERVICES } from '../data/services'
import { request } from './client'
import { connectionStore } from './connection'

/** 后端产品分类枚举 → 前端中文分类 */
const CATEGORY_FROM_API: Record<string, ProductCategory> = {
  medical: '医疗险',
  critical_illness: '重疾险',
  accident: '意外险',
  life: '寿险',
  医疗险: '医疗险',
  重疾险: '重疾险',
  意外险: '意外险',
  寿险: '寿险',
}

const CATEGORY_TO_API: Record<string, string> = {
  医疗险: 'medical',
  重疾险: 'critical_illness',
  意外险: 'accident',
  寿险: 'life',
}

function unwrapItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    for (const key of ['items', 'data', 'results', 'products', 'services']) {
      if (Array.isArray(obj[key])) return obj[key] as unknown[]
    }
  }
  return []
}

interface RemoteProduct {
  id?: number | string
  name?: string
  clause_name?: string
  category?: string
  insurer?: string
  image_url?: string
  description?: string
  min_premium?: string | number | null
  max_premium?: string | number | null
  target_group?: string
  highlights?: string[]
  status?: string
}

/** 后端只返回基础字段，展示所需的扩展字段用本地目录中同名/同分类的产品补全 */
function mapRemoteProduct(raw: RemoteProduct): Product {
  const category = CATEGORY_FROM_API[raw.category ?? ''] ?? '医疗险'
  const template =
    PRODUCTS.find((p) => p.name === raw.name) ??
    PRODUCTS.find((p) => p.category === category) ??
    PRODUCTS[0]
  const price = Number(raw.min_premium)
  const highlights = Array.isArray(raw.highlights) ? raw.highlights.filter(Boolean).map(String) : []
  return {
    ...template,
    id: raw.id !== undefined ? String(raw.id) : template.id,
    name: raw.name?.trim() || template.name,
    company: raw.insurer?.trim() || template.company,
    category,
    summary: raw.description?.trim() || template.summary,
    audience: raw.target_group?.trim() || template.audience,
    features: highlights.length > 0 ? highlights.slice(0, 3) : template.features,
    price: Number.isFinite(price) && price > 0 ? price : template.price,
  }
}

/**
 * 拉取产品目录：GET /api/v1/products（分类参数为 medical / critical_illness / accident / life）。
 * 后端不可用时使用内置演示目录。
 */
export async function fetchProducts(category?: string): Promise<Product[]> {
  const local = category && category !== '全部' ? PRODUCTS.filter((p) => p.category === category) : PRODUCTS
  if (connectionStore.get() === 'demo') return local
  try {
    const query = category && category !== '全部' ? `?category=${encodeURIComponent(CATEGORY_TO_API[category] ?? category)}` : ''
    const payload = await request<unknown>(`/api/v1/products${query}`)
    const items = unwrapItems(payload) as RemoteProduct[]
    if (items.length === 0) return []
    return items.filter((item) => item.status !== 'inactive').map(mapRemoteProduct)
  } catch {
    connectionStore.set('demo')
    return local
  }
}

/** 拉取服务保障内容：GET /api/v1/services；后端未提供该接口时使用内置演示数据 */
export async function fetchServices(): Promise<ServiceItem[]> {
  if (connectionStore.get() === 'demo') return SERVICES
  try {
    const payload = await request<unknown>('/api/v1/services')
    const items = unwrapItems(payload) as ServiceItem[]
    return items.length > 0 ? items : SERVICES
  } catch {
    return SERVICES
  }
}
