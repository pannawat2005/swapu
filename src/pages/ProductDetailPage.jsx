import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useAuth } from '../auth/authContext'
import RentalBooking from '../components/RentalBooking'
import ReportButton from '../components/ReportButton'
import ReviewForm from '../components/ReviewForm'
import { Stars } from '../components/Stars'
import WishlistButton from '../components/WishlistButton'
import { startChat } from '../chat'
import { useApi } from '../useApi'
import { TYPE_LABEL, baht, dateText, priceText, statusLabel } from '../utils'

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
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <p className="page-sub">กำลังโหลด…</p>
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

  return (
    <>
      <Link to="/" className="crumb">← กลับไปตลาด</Link>

      <div className="detail">
        <section className="gallery" aria-label="รูปสินค้า">
          {images.length > 0 ? (
            <>
              <img className="gallery-main" src={images[selected]?.url} alt={product.title} />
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

        <section className="info">
          <div className="badges">
            <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>
            <span className={`badge ${product.status === 'available' ? 'badge-ok' : 'badge-muted'}`}>
              {statusLabel(product)}
            </span>
            <span className="badge badge-line">{product.category?.name}</span>
          </div>

          <div className="title-row">
            <h1 className="page-title">{product.title}</h1>
            {user.id !== product.owner.id && (
              <WishlistButton productId={product.id} initial={product.wishlisted} withLabel />
            )}
          </div>
          <p className="price price-lg">{priceText(product)}</p>
          {isRent && (
            <p className="deposit">เงินมัดจำ {baht(product.deposit)} (ผู้ให้เช่ากำหนด)</p>
          )}

          {product.description && <p className="desc">{product.description}</p>}

          <dl className="facts">
            <div>
              <dt>ผู้ลงประกาศ</dt>
              <dd>
                <Link to={`/users/${product.owner.id}`}>{product.owner.name}</Link>
                <span className="owner-rating"><Stars value={product.owner.rating_avg} count={product.owner.rating_count} /></span>
              </dd>
            </div>
            <div>
              <dt>ลงเมื่อ</dt>
              <dd>{dateText(product.created_at)}</dd>
            </div>
          </dl>

          {product.expired && (
            <p className="notice notice-error" role="status">
              ประกาศนี้หมดอายุแล้ว
              {canManage ? ' (ไม่แสดงในตลาดจนกว่าจะต่ออายุ)' : ' ติดต่อ/จองไม่ได้'}
            </p>
          )}
          {product.deal && <DealBox product={product} deal={product.deal} onDone={reload} />}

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
              {isRent && product.status !== 'closed' && !product.expired && <RentalBooking product={product} />}
              {product.status !== 'closed' && !product.expired && <StartChat productId={product.id} />}
              <ContactBox owner={product.owner} />
              <ReportButton targetType="product" targetId={product.id} label="รายงานประกาศนี้" />
            </>
          )}
        </section>
      </div>
    </>
  )
}

// ปุ่มเริ่มแชท: ห้องผูกกับสินค้าชิ้นนี้ (มีห้องอยู่แล้วก็เปิดห้องเดิม)
function StartChat({ productId }) {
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
    <div className="manage">
      <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={go}>
        {busy ? 'กำลังเปิดห้องแชท…' : 'แชทกับผู้ขาย'}
      </button>
      <p className="card-meta">คุยตกลงราคา สภาพสินค้า นัดรับของในมหาวิทยาลัย และแนบสลิปโอนเงินในห้องแชท</p>
      {error && <p className="msg error" role="alert">{error}</p>}
    </div>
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

function ContactBox({ owner }) {
  return (
    <div className="manage contact-box">
      <p className="manage-title">ช่องทางติดต่อ</p>
      {owner.contact ? (
        <>
          <p className="contact-value">{owner.contact}</p>
          <p className="card-meta">ติดต่อ {owner.name} เพื่อนัดรับของและตกลงรายละเอียด</p>
        </>
      ) : owner.contact_locked ? (
        <p className="card-meta">
          ช่องทางติดต่อของเจ้าของจะแสดงเมื่อเจ้าของรับคำขอเช่าของคุณ
        </p>
      ) : (
        <p className="card-meta">
          {owner.name} ยังไม่ได้ระบุช่องทางติดต่อ (ระบบแชทกำลังพัฒนา)
        </p>
      )}
    </div>
  )
}
