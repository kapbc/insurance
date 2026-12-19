import { CircleCheck, ChevronRight, UserRound } from 'lucide-react'
import { formatPrice } from '../data/products'
import type { Product } from '../types'

interface ProductCardProps {
  product: Product
  onOpen: (product: Product) => void
}

export function ProductCard({ product, onOpen }: ProductCardProps) {
  return (
    <article className="product-card">
      <div className="product-card-top">
        <button
          type="button"
          className="product-cover-btn"
          aria-label={`查看 ${product.name} 详情`}
          onClick={() => onOpen(product)}
        >
          <img className="product-cover" src={product.cover} alt={product.coverAlt} loading="lazy" width={110} height={112} />
          <span className="product-badge">{product.category}</span>
        </button>

        <div className="product-info">
          <h3 className="product-name">
            <button type="button" className="product-name-btn" onClick={() => onOpen(product)}>
              {product.name}
            </button>
          </h3>
          <p className="product-company">{product.company}</p>
          <p className="product-summary">{product.summary}</p>
          <p className="product-audience">
            <UserRound size={14} aria-hidden="true" />
            <span>适合人群：{product.audience}</span>
          </p>
          <ul className="product-features">
            {product.features.map((feature) => (
              <li key={feature}>
                <CircleCheck size={15} aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="product-card-bottom">
        <p className="product-price">
          <span className="price-label">年缴保费参考</span>
          <span className="price-value">
            <span className="price-symbol">¥</span>
            {formatPrice(product.price)}
          </span>
          <span className="price-suffix">起</span>
        </p>
        <button type="button" className="product-more" onClick={() => onOpen(product)}>
          查看详情
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  )
}
