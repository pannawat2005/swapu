import { Link } from 'react-router-dom'
import { TYPE_LABEL, priceText, statusLabel } from '../utils'

export function Thumb({ product, className = 'thumb' }) {
  const image = product.images?.[0]
  return image ? (
    <img className={className} src={image.url} alt={product.title} loading="lazy" />
  ) : (
    <div className={`${className} thumb-empty`}>ไม่มีรูป</div>
  )
}

export default function ProductCard({ product }) {
  return (
    <Link to={`/products/${product.id}`} className="card">
      <Thumb product={product} />
      <div className="card-body">
        <div className="badges">
          <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>
          {product.status !== 'available' && (
            <span className="badge badge-muted">{statusLabel(product)}</span>
          )}
        </div>
        <h3 className="card-title">{product.title}</h3>
        <p className="price">{priceText(product)}</p>
        {product.type === 'rent' && product.deposit > 0 && (
          <p className="card-meta">มัดจำ ฿{product.deposit.toLocaleString('th-TH')}</p>
        )}
        <p className="card-meta">{product.category?.name}</p>
      </div>
    </Link>
  )
}
