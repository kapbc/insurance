import { CircleCheck, Headset, Info, ShieldCheck, Star } from 'lucide-react'
import { Modal } from './Modal'
import { formatPrice } from '../data/products'
import type { Product } from '../types'

interface ProductDetailModalProps {
  product: Product | null
  onClose: () => void
  onConsult: (product: Product) => void
}

export function ProductDetailModal({ product, onClose, onConsult }: ProductDetailModalProps) {
  return (
    <Modal open={Boolean(product)} onClose={onClose} labelledBy="product-detail-title" size="lg" className="product-modal">
      {product && (
        <>
          <div className="product-modal-scroll">
            <div className="product-modal-hero">
              <div className="product-modal-cover-wrap">
                <img className="product-modal-cover" src={product.cover} alt={product.coverAlt} width={168} height={168} />
                <span className="product-badge product-badge-lg">{product.category}</span>
              </div>
              <div className="product-modal-head">
                <h2 id="product-detail-title" className="product-modal-title">
                  {product.name}
                </h2>
                <p className="product-modal-company">
                  <ShieldCheck size={15} aria-hidden="true" />
                  {product.company}
                </p>
                <p className="product-modal-tagline">{product.tagline}</p>
                <div className="product-modal-rating" aria-label={`综合评分 ${product.rating} 分，${product.reviews} 条评价`}>
                  <span className="stars" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={14} fill={i < Math.round(product.rating) ? 'currentColor' : 'none'} />
                    ))}
                  </span>
                  <span className="rating-score">{product.rating.toFixed(1)}</span>
                  <span className="rating-count">{product.reviews.toLocaleString('zh-CN')} 人关注</span>
                </div>
                <div className="product-modal-price-box">
                  <div>
                    <span className="price-label">年缴保费参考</span>
                    <div className="product-modal-price">
                      <span className="price-symbol">¥</span>
                      {formatPrice(product.price)}
                      <span className="price-suffix">起</span>
                    </div>
                  </div>
                  <div className="product-modal-audience">
                    <span className="meta-label">适合人群</span>
                    <span className="meta-value">{product.audience}</span>
                  </div>
                </div>
              </div>
            </div>

            <section className="product-modal-section" aria-labelledby="detail-responsibilities">
              <h3 id="detail-responsibilities" className="detail-section-title">
                核心保障责任
              </h3>
              <ul className="responsibility-list">
                {product.responsibilities.map((item) => (
                  <li key={item.name} className="responsibility-item">
                    <div className="responsibility-head">
                      <span className="responsibility-name">{item.name}</span>
                      <span className="responsibility-amount">{item.amount}</span>
                    </div>
                    <p className="responsibility-note">{item.note}</p>
                  </li>
                ))}
              </ul>
            </section>

            <div className="product-modal-cols">
              <section className="product-modal-section" aria-labelledby="detail-highlights">
                <h3 id="detail-highlights" className="detail-section-title">
                  产品亮点
                </h3>
                <ul className="detail-check-list">
                  {product.highlights.map((item) => (
                    <li key={item}>
                      <CircleCheck size={16} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="product-modal-section" aria-labelledby="detail-notices">
                <h3 id="detail-notices" className="detail-section-title">
                  投保须知
                </h3>
                <ul className="detail-notice-list">
                  {product.notices.map((item) => (
                    <li key={item}>
                      <Info size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          <div className="product-modal-footer">
            <p className="product-modal-disclaimer">保障责任与费率以保险公司条款及核保结论为准</p>
            <div className="product-modal-actions">
              <button type="button" className="btn btn-outline" onClick={onClose}>
                关闭
              </button>
              <button type="button" className="btn btn-primary" onClick={() => onConsult(product)}>
                <Headset size={17} aria-hidden="true" />
                咨询智能顾问
              </button>
            </div>
          </div>
        </>
      )}
    </Modal>
  )
}
