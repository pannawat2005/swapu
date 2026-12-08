// ============================================================================
// ไฟล์: swapu-web/src/components/ProductCard.jsx
// หน้าที่: การ์ดสินค้า 1 ใบ (รูป, ป้ายขาย/เช่า, ชื่อ, ราคา, สภาพ, จุดนัดรับ, ปุ่มหัวใจ)
//         และ Thumb = รูปย่อสินค้า (ไม่มีรูปแสดงคำว่า "ไม่มีรูป")
// ใช้ที่หน้า: หน้าแรก /, /wishlist, /users/:id, สินค้าที่เกี่ยวข้องใน /products/:id, ตัวอย่างใน /products/new
// ============================================================================
import { Link } from 'react-router-dom' // ลิงก์เปลี่ยนหน้า
import { TYPE_LABEL, baht, statusLabel } from '../utils' // ป้ายขาย/เช่า, จัดรูปแบบเงินบาท, ชื่อสถานะ
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import WishlistButton from './WishlistButton' // ปุ่มหัวใจ

// รูปย่อของสินค้า (ใช้รูปแรก)
export function Thumb({ product, className = 'thumb' }) {
  const image = product.images?.[0] // รูปแรกของสินค้า (ถ้ามี)
  return image ? (
    // มีรูป: แสดงรูป (loading="lazy" = โหลดเมื่อเลื่อนมาถึง)
    <img className={className} src={image.url} alt={product.title} loading="lazy" />
  ) : (
    // ไม่มีรูป: กล่องข้อความแทน
    <div className={`${className} thumb-empty`}>ไม่มีรูป</div>
  )
}

// ชื่อสภาพแบบสั้นสำหรับการ์ด (ชื่อเต็มอยู่ใน CONDITIONS ของ utils)
const CONDITION_SHORT = { new: 'มือ 1', like_new: 'มือ 2 เหมือนใหม่', good: 'มือ 2 สภาพดี', fair: 'มือ 2 พอใช้', worn: 'มือ 2 มีร่องรอย' }

// "เมื่อสักครู่" / "3 ชม.ที่แล้ว" / "2 วันที่แล้ว" / วันที่
function timeAgo(iso) {
  if (!iso) return '' // ไม่มีเวลา
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) // ผ่านมากี่นาที
  if (mins < 60) return mins < 2 ? 'เมื่อสักครู่' : `${mins} นาทีที่แล้ว` // ไม่ถึงชั่วโมง
  const hours = Math.round(mins / 60) // แปลงเป็นชั่วโมง
  if (hours < 24) return `${hours} ชม.ที่แล้ว` // ไม่ถึงวัน
  const days = Math.round(hours / 24) // แปลงเป็นวัน
  if (days < 30) return `${days} วันที่แล้ว` // ไม่ถึงเดือน
  return new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) // นานกว่านั้นแสดงวันที่
}

export default function ProductCard({ product, onWishlistChange, preview = false }) {
  const rent = product.type === 'rent' // เป็นสินค้าให้เช่าหรือไม่
  const closed = product.expired || product.status !== 'available' // หมดอายุ หรือไม่พร้อมขาย/เช่า
  // preview = ตัวอย่างในหน้าลงขาย: ไม่ใช่ลิงก์และไม่มีปุ่มหัวใจ
  const Wrap = preview ? 'div' : Link // ตัวครอบการ์ด: div (ตัวอย่าง) หรือ Link (กดได้)
  // ประกาศของผู้ใช้เอง: ติดป้ายบอกชัดๆ และไม่ต้องมีปุ่มหัวใจ (ยกเว้นเคยบันทึกไว้ จะได้เอาออกได้)
  const { user } = useAuth() // ผู้ใช้ปัจจุบัน
  const mine = !preview && Boolean(user) && product.owner?.id === user.id // เป็นประกาศของเราเองหรือไม่
  const showHeart = !preview && (!mine || product.wishlisted) // แสดงปุ่มหัวใจหรือไม่
  const meta = [CONDITION_SHORT[product.condition], timeAgo(product.created_at)].filter(Boolean).join(' · ') // บรรทัดเล็ก: สภาพ · เวลาที่ลง

  return (
    // ตัวการ์ด (pcard-mine = ประกาศของเรา มีสไตล์ต่าง)
    <article className={`pcard${mine ? ' pcard-mine' : ''}`}>
      {/* ส่วนที่กดได้ทั้งการ์ด */}
      <Wrap
        {...(preview ? {} : { to: `/products/${product.id}` })} // ถ้าไม่ใช่ตัวอย่าง ให้ลิงก์ไป /products/{id}
        className="pcard-link" // class CSS
        {...(mine ? { 'aria-label': `${product.title} (ประกาศของคุณ)` } : {})} // คำอธิบายสำหรับโปรแกรมอ่านจอ
      >
        {/* ส่วนรูป */}
        <div className="pcard-media">
          {/* รูปสินค้า */}
          <Thumb product={product} className="pcard-img" />
          {/* ป้าย ขาย / ให้เช่า */}
          <span className={`pcard-type pcard-type-${product.type}`}>{TYPE_LABEL[product.type]}</span>
          {/* ป้าย "ประกาศของคุณ" */}
          {mine && <span className="pcard-mine-tag">ประกาศของคุณ</span>}
          {/* ม่านทับรูป เมื่อหมดอายุหรือขายแล้ว */}
          {closed && (
            <span className="pcard-veil">{product.expired ? 'หมดอายุ' : statusLabel(product)}</span>
          )}
        </div>
        {/* ส่วนข้อความ */}
        <div className="pcard-body">
          {/* ชื่อสินค้า */}
          <h3 className="pcard-title">{product.title}</h3>
          {/* ราคา (เช่า = ราคาต่อวัน) */}
          <p className="pcard-price">
            {baht(rent ? product.rent_price_per_day : product.price)}
            {rent && <small> / วัน</small>}
          </p>
          {/* ค่ามัดจำ (เฉพาะของเช่าที่มีมัดจำ) */}
          {rent && product.deposit > 0 && (
            <p className="pcard-meta">มัดจำ {baht(product.deposit)}</p>
          )}
          {/* สภาพ · เวลาที่ลง */}
          {meta && <p className="pcard-meta">{meta}</p>}
          {/* จุดนัดรับ (ถ้ามี) */}
          {product.pickup_point && (
            <p className="pcard-place">
              {/* ไอคอนหมุดแผนที่ */}
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" /><circle cx="12" cy="10" r="2.3" /></svg>
              {/* ชื่อจุดนัดรับ */}
              <span>{product.pickup_point}</span>
            </p>
          )}
        </div>
      </Wrap>
      {/* ปุ่มหัวใจ (อยู่นอกลิงก์ เพื่อไม่ให้กดแล้วเปิดหน้าสินค้า) */}
      {showHeart && <WishlistButton
        className="pcard-heart" // ตำแหน่งมุมการ์ด
        productId={product.id} // รหัสสินค้า
        initial={product.wishlisted} // บันทึกไว้แล้วหรือยัง
        onChange={onWishlistChange} // แจ้งหน้าที่เรียกเมื่อเปลี่ยน
      />}
    </article>
  )
}
