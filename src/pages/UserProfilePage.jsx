// ============================================================================
// ไฟล์: swapu-web/src/pages/UserProfilePage.jsx
// หน้าที่: หน้าโปรไฟล์สาธารณะของผู้ใช้ — ชื่อ, คะแนนรีวิว, สินค้าที่ลงอยู่, รายการรีวิว, ปุ่มรายงานบัญชี
//         (แอดมินมีปุ่มลบรีวิวที่ไม่เหมาะสม)
// URL: /users/:id   (เข้าจากชื่อผู้ขายในหน้าสินค้า/แชท)
// API ที่ใช้: GET /api/users/{id}, GET /api/users/{id}/reviews, DELETE /api/admin/reviews/{id}
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useParams, useSearchParams } from 'react-router-dom' // ลิงก์, อ่าน :id, อ่าน ?page=
import api, { errorMessage } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import ProductCard from '../components/ProductCard' // การ์ดสินค้า
import ReportButton from '../components/ReportButton' // ปุ่มรายงาน
import { Stars } from '../components/Stars' // แสดงดาว
import { useConfirm } from '../feedback' // กล่องยืนยัน
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { dateText } from '../utils' // จัดรูปแบบวันที่

const ROLE_LABEL = { renter: 'ผู้เช่า', owner: 'เจ้าของ', buyer: 'ผู้ซื้อ', seller: 'ผู้ขาย' } // บทบาทของผู้รีวิว

// ตัวอักษรในวงกลมโปรไฟล์: ข้ามสระนำหน้า (เ แ โ ใ ไ) เพราะตัวเดียวอ่านไม่ออก
const initial = (name) => (name.replace(/^[เแโใไ]+/, '').slice(0, 1) || name.slice(0, 1)).toUpperCase()

export default function UserProfilePage() {
  const { id } = useParams() // รหัสผู้ใช้จาก URL
  return <Profile key={id} id={id} /> // key={id} = เปลี่ยนผู้ใช้แล้วเริ่มสถานะใหม่หมด
}

// เนื้อหาโปรไฟล์จริง
function Profile({ id }) {
  const { user: me } = useAuth() // ผู้ใช้ที่ล็อกอิน (ตัวเรา)
  const [params, setParams] = useSearchParams() // query string
  const page = Number(params.get('page') || 1) // หน้าของรีวิว
  const profile = useApi(`/users/${id}`) // ดึงข้อมูลโปรไฟล์
  const reviews = useApi(`/users/${id}/reviews?page=${page}`) // ดึงรีวิว
  const [actionError, setActionError] = useState('') // error ตอนลบรีวิว
  const confirm = useConfirm() // กล่องยืนยัน

  if (profile.loading) return <p className="page-sub">กำลังโหลด…</p> // กำลังโหลด
  // ไม่พบผู้ใช้
  if (profile.status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบผู้ใช้นี้</p>
        <Link to="/" className="btn btn-primary">กลับไปตลาด</Link>
      </div>
    )
  }
  if (profile.error || !profile.data) return <p className="notice notice-error" role="alert">{profile.error}</p> // error อื่น

  const p = profile.data // ข้อมูลโปรไฟล์
  const isMe = me.id === p.id // เป็นโปรไฟล์ของเราเองไหม
  const list = reviews.data?.data || [] // รายการรีวิว

  // แอดมินลบรีวิว
  async function removeReview(review) {
    if (!(await confirm({ title: 'ลบรีวิวนี้?', message: 'คะแนนเฉลี่ยของผู้ใช้จะคำนวณใหม่ทันที', confirmLabel: 'ลบรีวิว', danger: true }))) return // ถามยืนยัน
    setActionError('')
    try {
      await api.delete(`/admin/reviews/${review.id}`) // ลบรีวิว
      reviews.reload() // โหลดรีวิวใหม่
      profile.reload() // โหลดคะแนนเฉลี่ยใหม่
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  return (
    <>
      {/* หัวโปรไฟล์ */}
      <div className="profile-head">
        {/* วงกลมตัวอักษรแรกของชื่อ */}
        <div className="avatar" aria-hidden="true">{initial(p.name)}</div>
        {/* ข้อมูล */}
        <div className="profile-info">
          {/* ชื่อ */}
          <h1 className="page-title">{p.name}</h1>
          {/* คะแนนเฉลี่ย */}
          <p className="profile-rating">
            <Stars value={p.rating_avg} count={p.rating_count} />
          </p>
          {/* วันที่สมัคร + จำนวนประกาศ + ป้ายถูกระงับ */}
          <p className="card-meta">
            สมาชิกตั้งแต่ {dateText(p.member_since)} · ลงประกาศอยู่ {p.products_count} รายการ
            {p.suspended && <span className="badge badge-danger profile-flag">ถูกระงับ</span>}
          </p>
        </div>
        {/* ด้านขวา: ของเรา = ปุ่มแก้โปรไฟล์, คนอื่น = ปุ่มรายงาน */}
        <div className="profile-side">
          {isMe
            ? <Link to="/profile" className="btn btn-outline">แก้โปรไฟล์</Link>
            : <ReportButton targetType="user" targetId={p.id} label="รายงานบัญชีนี้" />}
        </div>
      </div>

      {/* ส่วนสินค้าที่ลงอยู่ */}
      <section className="profile-section">
        <h2 className="stat-title">สินค้าที่ลงอยู่</h2>
        {/* ไม่มีสินค้า / มีสินค้าแสดงเป็นกริด */}
        {p.products.length === 0
          ? <p className="page-sub">ตอนนี้ยังไม่มีสินค้าที่ว่าง</p>
          : (
            <div className="shop-grid">
              {p.products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
      </section>

      {/* ส่วนรีวิว */}
      <section className="profile-section">
        {/* หัวข้อ + จำนวนรีวิว */}
        <h2 className="stat-title">รีวิว ({p.rating_count})</h2>
        {/* error */}
        {(reviews.error || actionError) && <p className="notice notice-error" role="alert">{actionError || reviews.error}</p>}
        {/* ยังไม่มีรีวิว */}
        {reviews.data && list.length === 0 && <p className="page-sub">ยังไม่มีรีวิว รีวิวจะเกิดหลังการเช่าที่คืนของเรียบร้อยแล้ว</p>}

        {/* รายการรีวิว */}
        <ul className="rows">
          {list.map((review) => (
            <li key={review.id} className="review">
              {/* ดาว + วันที่ */}
              <div className="review-top">
                <Stars value={review.rating} />
                <span className="card-meta">{dateText(review.created_at)}</span>
              </div>
              {/* ข้อความรีวิว */}
              {review.comment && <p className="review-comment">{review.comment}</p>}
              {/* ผู้รีวิว + บทบาท + สินค้า */}
              <p className="card-meta">
                โดย <Link to={`/users/${review.reviewer.id}`}>{review.reviewer.name}</Link>{' '}
                ({ROLE_LABEL[review.reviewer_role]}) · สินค้า:{' '}
                {review.product.deleted
                  ? `${review.product.title} (ลบแล้ว)`
                  : <Link to={`/products/${review.product.id}`}>{review.product.title}</Link>}
              </p>
              {/* ปุ่มลบรีวิว (เฉพาะแอดมิน) */}
              {me.role === 'admin' && (
                <button type="button" className="btn btn-danger review-delete" onClick={() => removeReview(review)}>ลบรีวิว</button>
              )}
            </li>
          ))}
        </ul>

        {/* ตัวเปลี่ยนหน้ารีวิว */}
        {reviews.data && reviews.data.last_page > 1 && (
          <nav className="pager" aria-label="เปลี่ยนหน้ารีวิว">
            <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>ก่อนหน้า</button>
            <span>หน้า {reviews.data.current_page} / {reviews.data.last_page}</span>
            <button className="btn btn-outline" type="button" disabled={page >= reviews.data.last_page} onClick={() => setParams({ page: String(page + 1) })}>ถัดไป</button>
          </nav>
        )}
      </section>
    </>
  )
}
