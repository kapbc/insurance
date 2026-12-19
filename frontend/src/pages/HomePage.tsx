import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Headset } from 'lucide-react'
import { SiteHeader } from '../components/SiteHeader'
import { Footer } from '../components/Footer'
import { ProductCard } from '../components/ProductCard'
import { ProductDetailModal } from '../components/ProductDetailModal'
import { LoginModal } from '../components/LoginModal'
import { fetchProducts } from '../api/catalog'
import { CATEGORY_ORDER, PRODUCTS } from '../data/products'
import { useAuth } from '../store/AuthContext'
import type { CategoryFilter, Product, Session } from '../types'

const PAGE_SIZE = 6

export function HomePage() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [products, setProducts] = useState<Product[]>(PRODUCTS)
  const [category, setCategory] = useState<CategoryFilter>('全部')
  const [page, setPage] = useState(1)
  const [loginOpen, setLoginOpen] = useState(false)
  const [pendingAdvisor, setPendingAdvisor] = useState(false)
  const [detailProduct, setDetailProduct] = useState<Product | null>(null)

  useEffect(() => {
    let alive = true
    fetchProducts().then((list) => {
      if (alive && list.length > 0) setProducts(list)
    })
    return () => {
      alive = false
    }
  }, [])

  const counts = useMemo(() => {
    const map: Record<CategoryFilter, number> = { 全部: products.length, 医疗险: 0, 重疾险: 0, 寿险: 0, 意外险: 0 }
    for (const product of products) map[product.category] += 1
    return map
  }, [products])

  const filtered = useMemo(
    () => (category === '全部' ? products : products.filter((p) => p.category === category)),
    [products, category],
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const handleCategory = (next: CategoryFilter) => {
    setCategory(next)
    setPage(1)
  }

  const openAdvisor = (draft?: string) => {
    if (session) {
      navigate('/advisor', draft ? { state: { draft } } : undefined)
      return
    }
    setPendingAdvisor(true)
    setLoginOpen(true)
  }

  const closeLogin = () => {
    setLoginOpen(false)
    setPendingAdvisor(false)
  }

  const handleLoginSuccess = (_session: Session) => {
    if (pendingAdvisor) {
      setPendingAdvisor(false)
      navigate('/advisor')
    }
  }

  const consultProduct = (product: Product) => {
    setDetailProduct(null)
    openAdvisor(`我想了解一下「${product.name}」，请帮我分析它适合什么样的人，投保前有哪些需要特别注意的地方。`)
  }

  return (
    <div className="page-shell">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <SiteHeader onLoginClick={() => setLoginOpen(true)} />

      <main id="main-content">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-decor" aria-hidden="true">
            <svg viewBox="0 0 420 260" fill="none">
              <circle cx="330" cy="120" r="150" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
              <circle cx="330" cy="120" r="112" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
              <circle cx="330" cy="120" r="74" stroke="currentColor" strokeWidth="1.2" opacity="0.8" />
              <path
                d="M330 52 392 76v46c0 40-25 68-62 82-37-14-62-42-62-82V76l62-24Z"
                stroke="currentColor"
                strokeWidth="1.6"
                opacity="0.9"
              />
              <path d="m306 122 17 17 33-37" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="container hero-inner">
            <div className="hero-copy">
              <p className="hero-eyebrow">
                <span className="hero-eyebrow-dot" aria-hidden="true" />
                多家保险公司产品 · 按需清晰比较
              </p>
              <h1 id="hero-title" className="hero-title">
                选对保障，更从容地面对生活
              </h1>
              <p className="hero-subtitle">汇集多家保险公司产品，按需求清晰比较，保费以实际试算结果为准。</p>
            </div>
            <div className="hero-action">
              <button type="button" className="btn btn-primary btn-lg hero-cta" onClick={() => openAdvisor()}>
                <Headset size={19} aria-hidden="true" />
                让顾问帮我选
              </button>
              <span className="hero-action-note">1 对 1 梳理需求 · 不推销不捆绑</span>
            </div>
          </div>
        </section>

        <section className="catalog" aria-labelledby="catalog-title">
          <div className="container">
            <div className="catalog-head">
              <div>
                <h2 id="catalog-title" className="catalog-title">
                  保险产品
                </h2>
                <p className="catalog-subtitle">根据保障需求选择合适的产品类型</p>
              </div>
              <p className="catalog-count" aria-live="polite">
                共 <strong>{filtered.length}</strong> 款产品
              </p>
            </div>

            <div className="catalog-toolbar">
              <div className="filter-tabs" role="tablist" aria-label="产品分类">
                {CATEGORY_ORDER.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={category === item}
                    className={`filter-tab ${category === item ? 'active' : ''}`}
                    onClick={() => handleCategory(item)}
                  >
                    {item}
                    <span className="filter-count">{counts[item]}</span>
                  </button>
                ))}
              </div>

              {totalPages > 1 && (
                <nav className="pagination" aria-label="产品分页">
                  <button
                    type="button"
                    className="page-btn"
                    aria-label="上一页"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={17} aria-hidden="true" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`page-btn ${safePage === num ? 'active' : ''}`}
                      aria-label={`第 ${num} 页`}
                      aria-current={safePage === num ? 'page' : undefined}
                      onClick={() => setPage(num)}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="page-btn"
                    aria-label="下一页"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </nav>
              )}
            </div>

            {visible.length > 0 ? (
              <div className="product-grid">
                {visible.map((product) => (
                  <ProductCard key={product.id} product={product} onOpen={setDetailProduct} />
                ))}
              </div>
            ) : (
              <div className="catalog-empty">
                <p>该分类下暂时没有在售产品，换一个分类看看。</p>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleCategory('全部')}>
                  查看全部产品
                </button>
              </div>
            )}

            <p className="catalog-footnote">
              保费为年缴参考值，实际保费因年龄、性别、保障期间及健康告知结果而异；产品责任以保险公司条款为准。
            </p>
          </div>
        </section>
      </main>

      <Footer />

      <LoginModal
        open={loginOpen}
        onClose={closeLogin}
        onSuccess={handleLoginSuccess}
        reason={pendingAdvisor ? '登录后即可让智能顾问帮你选产品' : undefined}
      />
      <ProductDetailModal
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onConsult={consultProduct}
      />
    </div>
  )
}
