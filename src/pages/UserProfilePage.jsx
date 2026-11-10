import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../api'
import { useAuth } from '../auth/authContext'
import ProductCard from '../components/ProductCard'
import ReportButton from '../components/ReportButton'
import { Stars } from '../components/Stars'
import { useApi } from '../useApi'
import { dateText } from '../utils'

const ROLE_LABEL = { renter: 'ผู้เช่า', owner: 'เจ้าของ', buyer: 'ผู้ซื้อ', seller: 'ผู้ขาย' }

// ตัวอักษรในวงกลมโปรไฟล์: ข้ามสระนำหน้า (เ แ โ ใ ไ) เพราะตัวเดียวอ่านไม่ออก
const initial = (name) => (name.replace(/^[เแโใไ]+/, '').slice(0, 1) || name.slice(0, 1)).toUpperCase()

export default function UserProfilePage() {
  const { id } = useParams()
  return <Profile key={id} id={id} />
}

function Profile({ id }) {
  const { user: me } = useAuth()
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') || 1)
  const profile = useApi(`/users/${id}`)
  const reviews = useApi(`/users/${id}/reviews?page=${page}`)
  const [actionError, setActionError] = useState('')

  if (profile.loading) return <p className="page-sub">กำลังโหลด…</p>
  if (profile.status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบผู้ใช้นี้</p>
        <Link to="/" className="btn btn-primary">กลับไปตลาด</Link>
      </div>
    )
  }
  if (profile.error || !profile.data) return <p className="notice notice-error" role="alert">{profile.error}</p>

  const p = profile.data
  const isMe = me.id === p.id
  const list = reviews.data?.data || []

  async function removeReview(review) {
    if (!window.confirm('ลบรีวิวนี้ใช่ไหม')) return
    setActionError('')
    try {
      await api.delete(`/admin/reviews/${review.id}`)
      reviews.reload()
      profile.reload()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  return (
    <>
      <div className="profile-head">
        <div className="avatar" aria-hidden="true">{initial(p.name)}</div>
        <div className="profile-info">
          <h1 className="page-title">{p.name}</h1>
          <p className="profile-rating">
            <Stars value={p.rating_avg} count={p.rating_count} />
          </p>
          <p className="card-meta">
            สมาชิกตั้งแต่ {dateText(p.member_since)} · ลงประกาศอยู่ {p.products_count} รายการ
            {p.suspended && <span className="badge badge-danger profile-flag">ถูกระงับ</span>}
          </p>
        </div>
        <div className="profile-side">
          {isMe
            ? <Link to="/profile" className="btn btn-outline">แก้โปรไฟล์</Link>
            : <ReportButton targetType="user" targetId={p.id} label="รายงานบัญชีนี้" />}
        </div>
      </div>

      <section className="profile-section">
        <h2 className="stat-title">สินค้าที่ลงอยู่</h2>
        {p.products.length === 0
          ? <p className="page-sub">ตอนนี้ยังไม่มีสินค้าที่ว่าง</p>
          : (
            <div className="shop-grid">
              {p.products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
      </section>

      <section className="profile-section">
        <h2 className="stat-title">รีวิว ({p.rating_count})</h2>
        {(reviews.error || actionError) && <p className="notice notice-error" role="alert">{actionError || reviews.error}</p>}
        {reviews.data && list.length === 0 && <p className="page-sub">ยังไม่มีรีวิว รีวิวจะเกิดหลังการเช่าที่คืนของเรียบร้อยแล้ว</p>}

        <ul className="rows">
          {list.map((review) => (
            <li key={review.id} className="review">
              <div className="review-top">
                <Stars value={review.rating} />
                <span className="card-meta">{dateText(review.created_at)}</span>
              </div>
              {review.comment && <p className="review-comment">{review.comment}</p>}
              <p className="card-meta">
                โดย <Link to={`/users/${review.reviewer.id}`}>{review.reviewer.name}</Link>{' '}
                ({ROLE_LABEL[review.reviewer_role]}) · สินค้า:{' '}
                {review.product.deleted
                  ? `${review.product.title} (ลบแล้ว)`
                  : <Link to={`/products/${review.product.id}`}>{review.product.title}</Link>}
              </p>
              {me.role === 'admin' && (
                <button type="button" className="btn btn-danger review-delete" onClick={() => removeReview(review)}>ลบรีวิว</button>
              )}
            </li>
          ))}
        </ul>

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
