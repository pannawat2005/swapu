// ============================================================================
// ไฟล์: swapu-web/src/pages/ProductDetailPage.jsx
// หน้าที่: หน้ารายละเอียดสินค้า 1 ชิ้น
//         - ทุกคน: รูป (กดดูเต็มจอ), ชื่อ, ราคา, มัดจำ, สภาพ, จุดนัดรับ, รายละเอียด, สินค้าที่เกี่ยวข้อง
//         - คนอื่น (ไม่ใช่เจ้าของ): ปุ่มแชทกับผู้ขาย, บันทึก (หัวใจ), ปฏิทินจองเช่า, ข้อมูลผู้ขาย+คะแนน,
//           ช่องทางติดต่อ, รายงานประกาศ
//         - เจ้าของ/แอดมิน: เปลี่ยนสถานะ, ต่ออายุ, แก้ไข, ลบ
//         - หลังขายแล้ว: กล่องให้คะแนนกัน (DealBox)
// URL: /products/:id
// API ที่ใช้: GET /api/products/{id}, GET /api/products/{id}/related, PATCH/DELETE /api/products/{id},
//            POST /api/products/{id}/renew, DELETE /api/admin/products/{id}
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useNavigate, useParams } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า, อ่าน :id
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import Avatar from '../components/Avatar' // รูปโปรไฟล์
import Badge from '../components/Badge' // ป้ายสถานะ
import ImageLightbox from '../components/ImageLightbox' // ดูรูปเต็มจอ
import ProductCard from '../components/ProductCard' // การ์ดสินค้า (สินค้าที่เกี่ยวข้อง)
import RentalBooking from '../components/RentalBooking' // กล่องจองเช่า
import ReportButton from '../components/ReportButton' // ปุ่มรายงาน
import ReviewForm from '../components/ReviewForm' // ฟอร์มรีวิว
import { Stars } from '../components/Stars' // แสดงดาว
import WishlistButton from '../components/WishlistButton' // ปุ่มหัวใจ
import { startChat } from '../chat' // เปิดห้องแชท
import { useConfirm } from '../feedback' // กล่องยืนยัน
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { CONDITION_LABEL, STATUS_LABELS, TYPE_LABEL, baht, dateText, priceText, productStatus } from '../utils' // ตัวช่วยต่างๆ

export default function ProductDetailPage() {
  const { id } = useParams() // รหัสสินค้าจาก URL
  // key ทำให้เปลี่ยนสินค้าแล้วรูปที่เลือกอยู่รีเซ็ตเอง
  return <ProductDetail key={id} id={id} />
}

// เนื้อหาหน้าสินค้า
function ProductDetail({ id }) {
  const { user } = useAuth() // ผู้ใช้ปัจจุบัน
  const navigate = useNavigate() // เปลี่ยนหน้า
  const { data, error, status, loading, reload } = useApi(`/products/${id}`) // ดึงข้อมูลสินค้า
  const [selected, setSelected] = useState(0) // รูปที่เลือกอยู่
  const [zoom, setZoom] = useState(false) // เปิดดูรูปเต็มจออยู่
  const related = useApi(`/products/${id}/related`) // สินค้าที่เกี่ยวข้อง
  const [actionError, setActionError] = useState('') // error ตอนจัดการ
  const [busy, setBusy] = useState(false) // กำลังทำรายการ
  const confirm = useConfirm() // กล่องยืนยัน

  // กำลังโหลด: แสดงกล่องเทาแทน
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
  // ไม่พบสินค้า
  if (status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบสินค้านี้</p>
        <p>ประกาศอาจถูกลบไปแล้ว</p>
        <Link to="/" className="btn btn-primary">กลับไปตลาด</Link>
      </div>
    )
  }
  if (error || !data) return <p className="notice notice-error" role="alert">{error}</p> // error อื่น

  const product = data.data // ข้อมูลสินค้า
  const images = product.images || [] // รูปทั้งหมด
  const canManage = user.id === product.owner.id || user.role === 'admin' // จัดการได้ไหม (เจ้าของ/แอดมิน)
  const isRent = product.type === 'rent' // เป็นของให้เช่าไหม
  const st = productStatus(product) // สถานะที่แสดง

  // เปลี่ยนสถานะประกาศ
  async function changeStatus(next) {
    setBusy(true)
    setActionError('')
    try {
      await api.patch(`/products/${id}`, { status: next }) // ส่งสถานะใหม่
      reload() // โหลดใหม่
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ต่ออายุประกาศ
  async function renew() {
    const cost = product.renew_cost ? `${product.renew_cost} เครดิต` : 'ฟรี' // ค่าต่ออายุ
    if (!(await confirm({ title: 'ต่ออายุประกาศนี้?', message: `ต่ออายุอีก 30 วัน ใช้ ${cost}`, confirmLabel: 'ต่ออายุ' }))) return // ถามยืนยัน
    setBusy(true)
    setActionError('')
    try {
      await api.post(`/products/${id}/renew`) // ต่ออายุ
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ลบประกาศ
  async function remove() {
    // แอดมินลบประกาศของคนอื่น: ต้องมีเหตุผล (ใช้ endpoint แอดมินที่แจ้งเตือนเจ้าของ)
    const byAdmin = user.role === 'admin' && user.id !== product.owner.id
    const res = await confirm({
      title: 'ลบประกาศนี้?', // หัวข้อ
      message: byAdmin ? `"${product.title}" ของ ${product.owner.name}\nเจ้าของจะได้รับแจ้งเตือนพร้อมเหตุผล` : `"${product.title}" จะหายจากตลาดและจากหน้าประกาศของฉัน`, // คำอธิบาย
      confirmLabel: 'ลบประกาศ', // ปุ่ม
      danger: true, // สีแดง
      ...(byAdmin ? { reason: { label: 'เหตุผลที่ลบ', hint: 'เจ้าของประกาศจะเห็นข้อความนี้' } } : {}), // แอดมินต้องกรอกเหตุผล
    })
    if (!res) return
    setBusy(true)
    setActionError('')
    try {
      if (byAdmin) await api.delete(`/admin/products/${id}`, { data: { reason: res.reason } }) // แอดมินลบ
      else await api.delete(`/products/${id}`) // เจ้าของลบ
      navigate('/my-products', { replace: true }) // ไปหน้าประกาศของฉัน
    } catch (err) {
      setActionError(errorMessage(err))
      setBusy(false)
    }
  }

  const open = product.status !== 'closed' && !product.expired // ยังเปิดอยู่ (ติดต่อ/จองได้)
  const hasFacts = product.condition || product.pickup_point // มีข้อมูลสภาพ/จุดนัดรับไหม

  return (
    <>
      {/* ลิงก์กลับ */}
      <Link to="/" className="crumb">← กลับไปตลาด</Link>

      {/* โครงหน้า 2 คอลัมน์ (pd-has-bar = มีแถบปุ่มติดล่างบนมือถือ) */}
      <div className={`pd${!canManage && open ? ' pd-has-bar' : ''}`}>
        {/* คอลัมน์ซ้าย: รูป + รายละเอียด */}
        <div className="pd-main">
          {/* แกลเลอรีรูป */}
          <section className="gallery" aria-label="รูปสินค้า">
            {images.length > 0 ? (
              <>
                {/* รูปใหญ่ (กดดูเต็มจอ) */}
                <button type="button" className="gallery-zoom" aria-label="ดูรูปเต็มจอ" onClick={() => setZoom(true)}>
                  <img className="gallery-main" src={images[selected]?.url} alt={product.title} />
                  <span className="gallery-hint" aria-hidden="true">ดูรูปใหญ่</span>
                </button>
                {/* รูปย่อด้านล่าง (มีหลายรูป) */}
                {images.length > 1 && (
                  <div className="gallery-thumbs">
                    {images.map((image, i) => (
                      <button
                        key={image.id} // key
                        type="button" // ไม่ใช่ submit
                        className={i === selected ? 'is-active' : ''} // ไฮไลต์รูปที่เลือก
                        aria-label={`ดูรูปที่ ${i + 1}`} // คำอธิบาย
                        aria-pressed={i === selected} // เลือกอยู่ไหม
                        onClick={() => setSelected(i)} // เลือกรูป
                      >
                        <img src={image.url} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              // ไม่มีรูป
              <div className="gallery-main thumb-empty">ไม่มีรูป</div>
            )}
          </section>

        </div>

        {/* คอลัมน์ขวา: ข้อมูลการซื้อ */}
        <aside className="pd-side" aria-label="ข้อมูลการซื้อ">
          <div className="pd-head">
          {/* ป้าย: ประเภท, สถานะ, หมวดหมู่ */}
          <div className="badges">
            <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>
            {/* สถานะจาก productStatus (STATUS_LABELS กลาง): หมดอายุ = แดง ก่อนสถานะในฐานข้อมูล */}
            <Badge tone={st.tone}>{st.key === 'available' ? (isRent ? 'พร้อมให้เช่า' : 'พร้อมขาย') : st.label}</Badge>
            <span className="badge badge-line">{product.category?.name}</span>
          </div>

          {/* ชื่อสินค้า */}
          <h1 className="pd-title">{product.title}</h1>
          {/* ราคา */}
          <p className="price price-lg pd-price">{priceText(product)}</p>
          {/* มัดจำ (ของเช่า) */}
          {isRent && <p className="deposit">เงินมัดจำ {baht(product.deposit)}{product.item_value ? ` · มูลค่าสินค้า ${baht(product.item_value)}` : ' (ผู้ให้เช่ากำหนด)'}</p>}
          {/* สภาพ + จุดนัดรับ */}
          {hasFacts && (
            <ul className="pd-chips" aria-label="ข้อมูลย่อ">
              {product.condition && <li>{CONDITION_LABEL[product.condition] || product.condition}</li>}
              {product.pickup_point && <li>นัดรับ: {product.pickup_point}</li>}
            </ul>
          )}
          </div>

          {/* รายละเอียดสินค้า: อยู่ใต้ชื่อกับราคา ให้เห็นทันทีโดยไม่ต้องเลื่อน (ยาวเกินพับไว้ กดอ่านต่อได้) */}
          <Description text={product.description} />

          {/* แจ้งว่าหมดอายุ */}
          {product.expired && (
            <p className="notice notice-error" role="status">
              ประกาศนี้หมดอายุแล้ว
              {canManage ? ' (ไม่แสดงในตลาดจนกว่าจะต่ออายุ)' : ' ติดต่อ/จองไม่ได้'}
            </p>
          )}
          {/* กล่องการซื้อขาย (หลังขายแล้ว ให้คะแนนกัน) */}
          {product.deal && <DealBox product={product} deal={product.deal} onDone={reload} />}

          {/* แจ้งว่าเป็นประกาศของเรา */}
          {user.id === product.owner.id && (
            <p className="pd-mine" role="note">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></svg>
              <span><strong>นี่คือประกาศของคุณ</strong> คนอื่นจะเห็นปุ่มแชท{isRent ? 'และปฏิทินจองเช่า' : ''}แทนส่วนจัดการนี้</span>
            </p>
          )}
          {canManage ? (
            // เจ้าของ/แอดมิน: ส่วนจัดการประกาศ
            <div className="manage">
              <p className="manage-title">จัดการประกาศ</p>
              {/* เปลี่ยนสถานะ */}
              <label className="field-label" htmlFor="status">สถานะสินค้า</label>
              <select
                id="status" // id
                className="field" // class
                value={product.status} // สถานะปัจจุบัน
                disabled={busy} // กำลังทำรายการ
                onChange={(e) => changeStatus(e.target.value)} // เลือกแล้วบันทึกทันที
              >
                <option value="available">{STATUS_LABELS.available.label}</option>
                <option value="pending">{STATUS_LABELS.pending.label}</option>
                <option value="closed">{isRent ? STATUS_LABELS.closed.rent : STATUS_LABELS.closed.sale}</option>
              </select>
              {/* error */}
              {actionError && <p className="msg error" role="alert">{actionError}</p>}
              {/* ปุ่ม: ต่ออายุ, แก้ไข, ลบ */}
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
            // คนอื่น: ส่วนซื้อ/เช่า
            <>
              {/* ปฏิทินจองเช่า (ของเช่าที่ยังเปิด) */}
              {isRent && open && <RentalBooking product={product} />}

              {/* การ์ดผู้ขาย */}
              <div className="pd-card">
                <div className="seller">
                  {/* รูปผู้ขาย */}
                  <Avatar name={product.owner.name} />
                  <div className="seller-info">
                    {/* ชื่อผู้ขาย (ลิงก์ไปโปรไฟล์) */}
                    <Link to={`/users/${product.owner.id}`} className="seller-name">{product.owner.name}</Link>
                    {/* คะแนนผู้ขาย */}
                    <Stars value={product.owner.rating_avg} count={product.owner.rating_count} />
                    {/* วันที่ลงประกาศ */}
                    <span className="card-meta">ลงประกาศเมื่อ {dateText(product.created_at)}</span>
                  </div>
                </div>

                {/* ปุ่มแชท + บันทึก */}
                <div className="pd-actions">
                  {/* ของขาย: ปุ่มหลัก "ขอซื้อ" (เข้าแชทพร้อมคำขอ) + ปุ่มรอง "แชทกับผู้ขาย" / ของเช่า: ปุ่มแชท */}
                  {open && !isRent && <BuyButton productId={product.id} />}
                  {open && <StartChat productId={product.id} isRent={isRent} primary={isRent} />}
                  <WishlistButton className="pd-save" productId={product.id} initial={product.wishlisted} withLabel />
                </div>

                {/* ช่องทางติดต่ออื่น */}
                <ContactNote owner={product.owner} />
              </div>

              {/* ข้อแนะนำความปลอดภัย */}
              <aside className="safety" aria-label="ข้อแนะนำความปลอดภัย">
                <p className="safety-title">ข้อแนะนำความปลอดภัย</p>
                <ul>
                  <li>นัดรับสินค้าในมหาวิทยาลัย ในที่ที่มีผู้คน</li>
                  <li>ตรวจสินค้าให้เรียบร้อยก่อนโอนเงิน</li>
                </ul>
              </aside>

              {/* ปุ่มรายงานประกาศ */}
              <div className="report-quiet">
                <ReportButton targetType="product" targetId={product.id} label="รายงานประกาศนี้" />
              </div>
            </>
          )}
        </aside>
      </div>

      {/* สินค้าอื่นของผู้ขาย */}
      <RelatedRow title="สินค้าอื่นจากผู้ขายคนนี้" products={related.data?.seller} />
      {/* สินค้าคล้ายกัน (หมวดเดียวกัน) */}
      <RelatedRow title="สินค้าที่คล้ายกัน" products={related.data?.similar} />

      {/* ดูรูปเต็มจอ */}
      {zoom && images.length > 0 && (
        <ImageLightbox images={images} index={selected} title={product.title} onClose={() => setZoom(false)} onChange={setSelected} />
      )}
    </>
  )
}

// รายละเอียดสินค้า: ยาวเกิน 6 บรรทัด (หรือ 280 ตัวอักษร) พับไว้ มีปุ่ม "อ่านต่อ"
function Description({ text }) {
  const [open, setOpen] = useState(false) // กางอ่านทั้งหมดอยู่ไหม
  const long = Boolean(text) && (text.length > 280 || text.split('\n').length > 6) // ยาวไหม

  return (
    <section className="pd-desc-box" aria-labelledby="pd-desc">
      <h2 id="pd-desc" className="pd-desc-title">รายละเอียดสินค้า</h2>
      {text ? (
        <p className={`desc pd-desc${long && !open ? ' is-clamped' : ''}`}>{text}</p>
      ) : (
        <p className="card-meta">ผู้ลงประกาศยังไม่ได้ระบุรายละเอียดเพิ่มเติม</p>
      )}
      {long && (
        <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'ย่อ' : 'อ่านต่อ'}
        </button>
      )}
    </section>
  )
}

// แถวสินค้าที่เกี่ยวข้อง (ไม่มีสินค้าไม่แสดง)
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
function StartChat({ productId, isRent, primary = true }) {
  const navigate = useNavigate() // เปลี่ยนหน้า
  const [busy, setBusy] = useState(false) // กำลังเปิดห้อง
  const [error, setError] = useState('') // error

  // กดปุ่มแชท
  async function go() {
    setBusy(true)
    setError('')
    try {
      navigate(`/chats/${await startChat(productId)}`) // เปิดห้องแล้วไปหน้าแชท
    } catch (err) {
      setError(fieldErrors(err).product || errorMessage(err)) // เช่น ผู้ขายบล็อกเรา
      setBusy(false)
    }
  }

  return (
    <>
      {/* ปุ่มแชท */}
      <button type="button" className={`btn ${primary ? 'btn-primary' : 'btn-outline'} pd-chat`} disabled={busy} onClick={go}>
        {busy ? 'กำลังเปิดห้องแชท…' : isRent ? 'แชทกับผู้ให้เช่า' : 'แชทกับผู้ขาย'}
      </button>
      {/* error */}
      {error && <p className="msg error pd-actions-error" role="alert">{error}</p>}
    </>
  )
}

// ปุ่ม "ขอซื้อ": เปิดห้องแชทกับผู้ขาย (หรือห้องเดิม) พร้อมส่งคำขอซื้อ แล้วพาเข้าแชททันที
function BuyButton({ productId }) {
  const navigate = useNavigate() // เปลี่ยนหน้า
  const [busy, setBusy] = useState(false) // กำลังส่ง
  const [error, setError] = useState('') // error

  async function go() {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/products/${productId}/purchase-request`) // ส่งคำขอซื้อ
      navigate(`/chats/${data.data.id}`) // เข้าแชท
    } catch (err) {
      setError(fieldErrors(err).product || errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary pd-chat" disabled={busy} onClick={go}>
        {busy ? 'กำลังส่งคำขอ…' : 'ขอซื้อ แล้วคุยกับผู้ขาย'}
      </button>
      {error && <p className="msg error pd-actions-error" role="alert">{error}</p>}
    </>
  )
}

// การซื้อขายที่ผู้ขายกด "ขายให้คนนี้" แล้ว: ผู้ซื้อและผู้ขายให้คะแนนกัน
function DealBox({ product, deal, onDone }) {
  return (
    <div className="manage">
      {/* หัวข้อ */}
      <p className="manage-title">การซื้อขายนี้</p>
      {/* ขายให้ / ซื้อจาก ใคร */}
      <p className="card-meta">
        {deal.my_role === 'seller' ? 'ขายให้' : 'ซื้อจาก'}{' '}
        <Link to={`/users/${deal.counterpart.id}`}>{deal.counterpart.name}</Link>
      </p>
      {deal.my_review ? (
        // รีวิวแล้ว: แสดงรีวิวที่ให้ไป
        <p className="card-meta my-review">
          คุณให้ <Stars value={deal.my_review.rating} />
          {deal.my_review.comment ? ` “${deal.my_review.comment}”` : ''}
        </p>
      ) : (
        // ยังไม่รีวิว: ฟอร์มรีวิว
        <ReviewForm
          endpoint={`/products/${product.id}/review`} // API รีวิวการขาย
          formId={`sale-${product.id}`} // id ฟอร์ม
          name={deal.counterpart.name} // ชื่ออีกฝ่าย
          onDone={onDone} // รีวิวแล้วโหลดใหม่
        />
      )}
    </div>
  )
}

// ช่องทางติดต่ออื่นนอกแชท (ถ้าเจ้าของระบุไว้และมีสิทธิ์เห็น) หรือบอกเหตุผลที่ยังไม่เห็น
function ContactNote({ owner }) {
  // มีสิทธิ์เห็น: แสดงช่องทางติดต่อ
  if (owner.contact) {
    return (
      <p className="contact-note">
        ติดต่อช่องทางอื่น: <strong className="contact-value">{owner.contact}</strong>
      </p>
    )
  }
  // ของเช่าที่ยังไม่ถูกรับคำขอ: บอกว่าจะเห็นเมื่อไร
  if (owner.contact_locked) {
    return <p className="contact-note card-meta">ช่องทางติดต่อของเจ้าของจะแสดงเมื่อเจ้าของรับคำขอเช่าของคุณ</p>
  }
  return null // ไม่มีช่องทางติดต่อ
}
