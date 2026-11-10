import { Link } from 'react-router-dom'
import { TYPE_LABEL, baht, statusLabel } from '../utils'
import { useAuth } from '../auth/authContext'
import WishlistButton from './WishlistButton'

export function Thumb({ product, className = 'thumb' }) {
  const image = product.images?.[0]
  return image ? (
    <img className={className} src={image.url} alt={product.title} loading="lazy" />
  ) : (
    <div className={`${className} thumb-empty`}>ไม่มีรูป</div>
  )
}

// ชื่อสภาพแบบสั้นสำหรับการ์ด (ชื่อเต็มอยู่ใน CONDITIONS ของ utils)
const CONDITION_SHORT = { new: 'ของใหม่', like_new: 'เหมือนใหม่', good: 'สภาพดี', fair: 'พอใช้', worn: 'มีร่องรอย' }

// "เมื่อสักครู่" / "3 ชม.ที่แล้ว" / "2 วันที่แล้ว" / วันที่
function timeAgo(iso) {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 60) return mins < 2 ? 'เมื่อสักครู่' : `${mins} นาทีที่แล้ว`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} ชม.ที่แล้ว`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} วันที่แล้ว`
  return new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
}

export default function ProductCard({ product, onWishlistChange, preview = false }) {
  const rent = product.type === 'rent'
  const closed = product.expired || product.status !== 'available'
  // preview = ตัวอย่างในหน้าลงขาย: ไม่ใช่ลิงก์และไม่มีปุ่มหัวใจ
  const Wrap = preview ? 'div' : Link
  // ประกาศของผู้ใช้เอง: ติดป้ายบอกชัดๆ และไม่ต้องมีปุ่มหัวใจ (ยกเว้นเคยบันทึกไว้ จะได้เอาออกได้)
  const { user } = useAuth()
  const mine = !preview && Boolean(user) && product.owner?.id === user.id
  const showHeart = !preview && (!mine || product.wishlisted)
  const meta = [CONDITION_SHORT[product.condition], timeAgo(product.created_at)].filter(Boolean).join(' · ')

  return (
    <article className={`pcard${mine ? ' pcard-mine' : ''}`}>
      <Wrap
        {...(preview ? {} : { to: `/products/${product.id}` })}
        className="pcard-link"
        {...(mine ? { 'aria-label': `${product.title} (ประกาศของคุณ)` } : {})}
      >
        <div className="pcard-media">
          <Thumb product={product} className="pcard-img" />
          <span className={`pcard-type pcard-type-${product.type}`}>{TYPE_LABEL[product.type]}</span>
          {mine && <span className="pcard-mine-tag">ประกาศของคุณ</span>}
          {closed && (
            <span className="pcard-veil">{product.expired ? 'หมดอายุ' : statusLabel(product)}</span>
          )}
        </div>
        <div className="pcard-body">
          <h3 className="pcard-title">{product.title}</h3>
          <p className="pcard-price">
            {baht(rent ? product.rent_price_per_day : product.price)}
            {rent && <small> / วัน</small>}
          </p>
          {rent && product.deposit > 0 && (
            <p className="pcard-meta">มัดจำ {baht(product.deposit)}</p>
          )}
          {meta && <p className="pcard-meta">{meta}</p>}
          {product.pickup_point && (
            <p className="pcard-place">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" /><circle cx="12" cy="10" r="2.3" /></svg>
              <span>{product.pickup_point}</span>
            </p>
          )}
        </div>
      </Wrap>
      {showHeart && <WishlistButton
        className="pcard-heart"
        productId={product.id}
        initial={product.wishlisted}
        onChange={onWishlistChange}
      />}
    </article>
  )
}
