import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useAuth } from '../auth/authContext'
import Avatar from '../components/Avatar'
import ImageLightbox from '../components/ImageLightbox'
import ProductCard from '../components/ProductCard'
import RentalBooking from '../components/RentalBooking'
import ReportButton from '../components/ReportButton'
import ReviewForm from '../components/ReviewForm'
import { Stars } from '../components/Stars'
import WishlistButton from '../components/WishlistButton'
import { startChat } from '../chat'
import { useApi } from '../useApi'
import { CONDITION_LABEL, TYPE_LABEL, baht, dateText, priceText, statusLabel } from '../utils'

export default function ProductDetailPage() {
  const { id } = useParams()
  // key ทำให้เปลี่ยนสินค้าแล้วรูปที่เลือกอยู่รีเซ็ตเอง
  return <ProductDetail key={id} id={id} />
}

function ProductDetail({ id }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, error, status, loading, reload } = useApi(`/products/${id}`)
  const [selected, setSelected] = useState(0)
  const [zoom, setZoom] = useState(false)
  const related = useApi(`/products/${id}/related`)
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) {
    return (
      <div className="pd" aria-busy="true" aria-label="กำลังโหลดสินค้า">
        <div className="pd-main"><div className="shop-skel pd-skel-img" /></div>
        <div className="pd-skel-side">
          <div className="shop-skel pd-skel-head" />
          <div className="shop-skel pd-skel-card" />
        </div>
      </div>
    )
  }
  if (status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบสินค้านี้</p>
        <p>ประกาศอาจถูกลบไปแล้ว</p>
        <Link to="/" className="btn btn-primary">กลับไปตลาด</Link>
      </div>
    )
  }
  if (error || !data) return <p className="notice notice-error" role="alert">{error}</p>

  const product = data.data
  const images = product.images || []
  const canManage = user.id === product.owner.id || user.role === 'admin'
  const isRent = product.type === 'rent'

  async function changeStatus(next) {
    setBusy(true)
    setActionError('')
    try {
      await api.patch(`/products/${id}`, { status: next })
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function renew() {
    const cost = product.renew_cost ? `${product.renew_cost} เครดิต` : 'ฟรี'
    if (!window.confirm(`ต่ออายุประกาศนี้อีก 30 วัน ใช้ ${cost} ใช่ไหม`)) return
    setBusy(true)
    setActionError('')
    try {
      await api.post(`/products/${id}/renew`)
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm('ต้องการลบประกาศนี้ใช่ไหม')) return
    setBusy(true)
    setActionError('')
    try {
      await api.delete(`/products/${id}`)
      navigate('/my-products', { replace: true })
    } catch (err) {
      setActionError(errorMessage(err))
      setBusy(false)
    }
  }

  const open = product.status !== 'closed' && !product.expired
  const hasFacts = product.condition || product.pickup_point

  return (
    <>
      <Link to="/" className="crumb">← กลับไปตลาด</Link>

      <div className={`pd${!canManage && open ? ' pd-has-bar' : ''}`}>
        <div className="pd-main">
          <section className="gallery" aria-label="รูปสินค้า">
            {images.length > 0 ? (
              <>
                <button type="button" className="gallery-zoom" aria-label="ดูรูปเต็มจอ" onClick={() => setZoom(true)}>
                  <img className="gallery-main" src={images[selected]?.url} alt={product.title} />
                  <span className="gallery-hint" aria-hidden="true">ดูรูปใหญ่</span>
                </button>
                {images.length > 1 && (
                  <div className="gallery-thumbs">
                    {images.map((image, i) => (
                      <button
                        key={image.id}
                        type="button"
                        className={i === selected ? 'is-active' : ''}
                        aria-label={`ดูรูปที่ ${i + 1}`}
                        aria-pressed={i === selected}
                        onClick={() => setSelected(i)}
                      >
                        <img src={image.url} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="gallery-main thumb-empty">ไม่มีรูป</div>
            )}
          </section>

          <section className="pd-section" aria-labelledby="pd-desc">
            <h2 id="pd-desc" className="section-title">รายละเอียดสินค้า</h2>
            {product.description ? (
              <p className="desc">{product.description}</p>
            ) : (
              <p className="card-meta">ผู้ลงประกาศยังไม่ได้ระบุรายละเอียดเพิ่มเติม</p>
            )}
          </section>
        </div>

        <aside className="pd-side" aria-label="ข้อมูลการซื้อ">
          <div className="pd-head">
          <div className="badges">
            <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>
            <span className={`badge ${product.status === 'available' ? 'badge-ok' : 'badge-muted'}`}>
              {product.status === 'available' ? (isRent ? 'พร้อมให้เช่า' : 'พร้อมขาย') : statusLabel(product)}
            </span>
            <span className="badge badge-line">{product.category?.name}</span>
          </div>

          <h1 className="pd-title">{product.title}</h1>
          <p className="price price-lg pd-price">{priceText(product)}</p>
          {isRent && <p className="deposit">เงินมัดจำ {baht(product.deposit)} (ผู้ให้เช่ากำหนด)</p>}
          {hasFacts && (
            <ul className="pd-chips" aria-label="ข้อมูลย่อ">
              {product.condition && <li>{CONDITION_LABEL[product.condition] || product.condition}</li>}
              {product.pickup_point && <li>นัดรับ: {product.pickup_point}</li>}
            </ul>
          )}
          </div>

          {product.expired && (
            <p className="notice notice-error" role="status">
              ประกาศนี้หมดอายุแล้ว
              {canManage ? ' (ไม่แสดงในตลาดจนกว่าจะต่ออายุ)' : ' ติดต่อ/จองไม่ได้'}
            </p>
          )}
          {product.deal && <DealBox product={product} deal={product.deal} onDone={reload} />}

          {user.id === product.owner.id && (
            <p className="pd-mine" role="note">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></svg>
              <span><strong>นี่คือประกาศของคุณ</strong> คนอื่นจะเห็นปุ่มแชท{isRent ? 'และปฏิทินจองเช่า' : ''}แทนส่วนจัดการนี้</span>
            </p>
          )}
          {canManage ? (
            <div className="manage">
              <p className="manage-title">จัดการประกาศ</p>
              <label className="field-label" htmlFor="status">สถานะสินค้า</label>
              <select
                id="status"
                className="field"
                value={product.status}
                disabled={busy}
                onChange={(e) => changeStatus(e.target.value)}
              >
                <option value="available">ว่าง</option>
                <option value="pending">กำลังทำรายการ</option>
                <option value="closed">{isRent ? 'ปล่อยเช่าแล้ว' : 'ขายแล้ว'}</option>
              </select>
              {actionError && <p className="msg error" role="alert">{actionError}</p>}
              <div className="manage-actions">
                {product.status !== 'closed' && (
                  <button type="button" className={`btn ${product.expired ? 'btn-primary' : 'btn-outline'}`} disabled={busy} onClick={renew}>
                    ต่ออายุ ({product.renew_cost ? `${product.renew_cost} เครดิต` : 'ฟรี'})
                  </button>
                )}
                <Link to={`/products/${id}/edit`} className="btn btn-outline">แก้ไข</Link>
                <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
                  ลบประกาศ
                </button>
              </div>
            </div>
          ) : (
            <>
              {isRent && open && <RentalBooking product={product} />}

              <div className="pd-card">
                <div className="seller">
                  <Avatar name={product.owner.name} />
                  <div className="seller-info">
                    <Link to={`/users/${product.owner.id}`} className="seller-name">{product.owner.name}</Link>
                    <Stars value={product.owner.rating_avg} count={product.owner.rating_count} />
                    <span className="card-meta">ลงประกาศเมื่อ {dateText(product.created_at)}</span>
                  </div>
                </div>

                <div className="pd-actions">
                  {open && <StartChat productId={product.id} isRent={isRent} />}
                  <WishlistButton className="pd-save" productId={product.id} initial={product.wishlisted} withLabel />
                </div>

                <ContactNote owner={product.owner} />
              </div>

              <aside className="safety" aria-label="ข้อแนะนำความปลอดภัย">
                <p className="safety-title">ข้อแนะนำความปลอดภัย</p>
                <ul>
                  <li>นัดรับสินค้าในมหาวิทยาลัย ในที่ที่มีผู้คน</li>
                  <li>ตรวจสินค้าให้เรียบร้อยก่อนโอนเงิน</li>
                </ul>
              </aside>

              <div className="report-quiet">
                <ReportButton targetType="product" targetId={product.id} label="รายงานประกาศนี้" />
              </div>
            </>
          )}
        </aside>
      </div>

      <RelatedRow title="สินค้าอื่นจากผู้ขายคนนี้" products={related.data?.seller} />
      <RelatedRow title="สินค้าที่คล้ายกัน" products={related.data?.similar} />

      {zoom && images.length > 0 && (
        <ImageLightbox images={images} index={selected} title={product.title} onClose={() => setZoom(false)} onChange={setSelected} />
      )}
    </>
  )
}

function RelatedRow({ title, products }) {
  const list = products?.data || []
  if (list.length === 0) return null
  return (
    <section className="related" aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <div className="shop-grid">
        {list.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  )
}

// ปุ่มเริ่มแชท: ห้องผูกกับสินค้าชิ้นนี้ (มีห้องอยู่แล้วก็เปิดห้องเดิม)
function StartChat({ productId, isRent }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function go() {
    setBusy(true)
    setError('')
    try {
      navigate(`/chats/${await startChat(productId)}`)
    } catch (err) {
      setError(fieldErrors(err).product || errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary pd-chat" disabled={busy} onClick={go}>
        {busy ? 'กำลังเปิดห้องแชท…' : isRent ? 'แชทกับผู้ให้เช่า' : 'แชทกับผู้ขาย'}
      </button>
      {error && <p className="msg error pd-actions-error" role="alert">{error}</p>}
    </>
  )
}

// การซื้อขายที่ผู้ขายกด "ขายให้คนนี้" แล้ว: ผู้ซื้อและผู้ขายให้คะแนนกัน
function DealBox({ product, deal, onDone }) {
  return (
    <div className="manage">
      <p className="manage-title">การซื้อขายนี้</p>
      <p className="card-meta">
        {deal.my_role === 'seller' ? 'ขายให้' : 'ซื้อจาก'}{' '}
        <Link to={`/users/${deal.counterpart.id}`}>{deal.counterpart.name}</Link>
      </p>
      {deal.my_review ? (
        <p className="card-meta my-review">
          คุณให้ <Stars value={deal.my_review.rating} />
          {deal.my_review.comment ? ` “${deal.my_review.comment}”` : ''}
        </p>
      ) : (
        <ReviewForm
          endpoint={`/products/${product.id}/review`}
          formId={`sale-${product.id}`}
          name={deal.counterpart.name}
          onDone={onDone}
        />
      )}
    </div>
  )
}

// ช่องทางติดต่ออื่นนอกแชท (ถ้าเจ้าของระบุไว้และมีสิทธิ์เห็น) หรือบอกเหตุผลที่ยังไม่เห็น
function ContactNote({ owner }) {
  if (owner.contact) {
    return (
      <p className="contact-note">
        ติดต่อช่องทางอื่น: <strong className="contact-value">{owner.contact}</strong>
      </p>
    )
  }
  if (owner.contact_locked) {
    return <p className="contact-note card-meta">ช่องทางติดต่อของเจ้าของจะแสดงเมื่อเจ้าของรับคำขอเช่าของคุณ</p>
  }
  return null
}
