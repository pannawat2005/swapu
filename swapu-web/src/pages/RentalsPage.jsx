// ============================================================================
// ไฟล์: swapu-web/src/pages/RentalsPage.jsx
// หน้าที่: หน้า "การเช่า" มี 2 แท็บ
//         - ที่ฉันเช่า: รายการที่เราขอเช่าของคนอื่น (สถานะ, ช่วงวัน, ยอดเงิน, แชทกับเจ้าของ, ยกเลิก, รีวิว)
//         - คำขอเช่าสินค้าของฉัน: คำขอจากคนอื่น (รับ/ปฏิเสธ, ส่งมอบของแล้ว, รับของคืนแล้ว, รีวิว)
// URL: /rentals  และ  /rentals?tab=requests
// API ที่ใช้: GET /api/my/rentals, GET /api/my/rental-requests, POST /api/rentals/{id}/{approve|reject|cancel|pickup|return}
//         (ทำรายการเดียวกันนี้ได้ในห้องแชทด้วย ปุ่ม "ไปที่แชท")
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useNavigate, useSearchParams } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า, อ่าน ?tab=
import { startChat } from '../chat' // เปิดห้องแชท
import api, { errorMessage } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import ReviewForm from '../components/ReviewForm' // ฟอร์มรีวิว
import { Stars } from '../components/Stars' // แสดงดาว
import { useConfirm } from '../feedback' // กล่องยืนยัน
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { bangkokToday, baht, thaiDate } from '../utils' // วันนี้เวลาไทย, จัดรูปแบบเงิน/วันที่
import { RENTAL_ACTIONS, RENTAL_STATUS, actionClass } from '../rental' // ชื่อสถานะ/ปุ่มของการเช่า (ใช้ร่วมกับการ์ดในแชท)

const STATUS = RENTAL_STATUS // ชื่อและสีของสถานะการเช่า (กำหนดไว้ที่ src/rental.js)
const ACTIONS = RENTAL_ACTIONS // ปุ่มคำสั่งของการเช่า (กำหนดไว้ที่ src/rental.js)

export default function RentalsPage() {
  const navigate = useNavigate() // เปลี่ยนหน้า
  const [params, setParams] = useSearchParams() // query string
  const tab = params.get('tab') === 'requests' ? 'requests' : 'mine' // แท็บที่เลือก
  const { data, error, loading, reload } = useApi(tab === 'requests' ? '/my/rental-requests' : '/my/rentals') // ดึงข้อมูลตามแท็บ
  const [busyId, setBusyId] = useState(null) // id รายการที่กำลังทำ
  const [actionError, setActionError] = useState('') // error
  const today = bangkokToday() // วันนี้ (เวลาไทย)
  const confirm = useConfirm() // กล่องยืนยัน

  // กดปุ่มคำสั่งของรายการเช่า
  async function act(rental, action) {
    const meta = ACTIONS[action] // ข้อมูลปุ่ม
    if (meta.confirm && !(await confirm({ danger: meta.danger, ...meta.confirm }))) return // คำสั่งอันตราย: ถามก่อน
    setBusyId(rental.id)
    setActionError('')
    try {
      await api.post(`/rentals/${rental.id}/${action}`) // ส่งคำสั่ง
      reload() // โหลดใหม่
    } catch (err) {
      setActionError(errorMessage(err))
      reload() // สถานะอาจเปลี่ยนไปแล้ว โหลดใหม่
    } finally {
      setBusyId(null)
    }
  }

  // เปิดแชทกับเจ้าของสินค้า
  async function openChat(productId) {
    setActionError('')
    try {
      navigate(`/chats/${await startChat(productId)}`) // เปิด/สร้างห้องแล้วไปหน้าแชท
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  const rentals = data?.data || [] // รายการเช่า

  return (
    <>
      {/* หัวหน้า */}
      <div className="page-head">
        <h1 className="page-title">การเช่า</h1>
        <p className="page-sub">ติดตามสถานะและวันคืนของ หรือตอบรับคำขอเช่าสินค้าของคุณ</p>
      </div>

      {/* แท็บ */}
      <div className="tabs" role="tablist">
        {/* แท็บที่ฉันเช่า */}
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'is-active' : ''} onClick={() => setParams({})}>
          ที่ฉันเช่า
        </button>
        {/* แท็บคำขอเช่าสินค้าของฉัน */}
        <button type="button" role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'is-active' : ''} onClick={() => setParams({ tab: 'requests' })}>
          คำขอเช่าสินค้าของฉัน
        </button>
      </div>

      {/* error */}
      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* ไม่มีรายการ */}
      {data && rentals.length === 0 && (
        <div className="empty empty-rentals">
          <p className="empty-title">{tab === 'mine' ? 'คุณยังไม่ได้เช่าอะไร' : 'ยังไม่มีคำขอเช่าสินค้าของคุณ'}</p>
          {tab === 'mine' && <Link to="/?type=rent" className="btn btn-primary">ดูสินค้าให้เช่า</Link>}
        </div>
      )}

      {/* รายการเช่า */}
      <ul className="rows">
        {rentals.map((rental) => {
          // เลยกำหนดคืน: ยังไม่บันทึกว่าคืน แต่วันคืนผ่านไปแล้ว (เวลาไทย) — แสดงอย่างเดียว ไม่เปลี่ยนสถานะในระบบ
          const overdue = rental.status === 'picked_up' && rental.end_date < today
          const status = overdue ? { label: 'เลยกำหนดคืน', badge: 'badge-danger' } : STATUS[rental.status] // สถานะที่แสดง
          const party = tab === 'mine' ? rental.owner : rental.renter // อีกฝ่าย
          const role = tab === 'mine' ? 'เจ้าของ' : 'ผู้เช่า' // บทบาทของอีกฝ่าย
          return (
            <li key={rental.id} className="rental">
              {/* แถวบน: รูป + ชื่อสินค้า + อีกฝ่าย + สถานะ */}
              <div className="rental-top">
                {/* รูปสินค้า */}
                {rental.product.image ? (
                  <img className="thumb thumb-sm" src={rental.product.image} alt="" />
                ) : (
                  <div className="thumb thumb-sm thumb-empty">ไม่มีรูป</div>
                )}
                <div className="row-main">
                  {/* ชื่อสินค้า (ถูกลบแล้วไม่เป็นลิงก์) */}
                  {rental.product.deleted ? (
                    <span className="row-title">{rental.product.title} (ประกาศถูกลบแล้ว)</span>
                  ) : (
                    <Link to={`/products/${rental.product.id}`} className="row-title">{rental.product.title}</Link>
                  )}
                  {/* ชื่ออีกฝ่าย */}
                  <p className="card-meta">{role}: <Link to={`/users/${party.id}`}>{party.name}</Link></p>
                  {/* ช่องทางติดต่อ (เซิร์ฟเวอร์ส่งมาเฉพาะเมื่อรับคำขอแล้ว) */}
                  {party.contact && <p className="contact-line">ติดต่อ: {party.contact}</p>}
                </div>
                {/* ป้ายสถานะ */}
                <span className={`badge ${status.badge}`}>{status.label}</span>
              </div>

              {/* รายละเอียดเงินและวัน */}
              <dl className="rental-facts">
                <div><dt>ช่วงเช่า</dt><dd>{thaiDate(rental.start_date)} – {thaiDate(rental.end_date)} ({rental.days} วัน)</dd></div>
                <div><dt>ค่าเช่า</dt><dd>{baht(rental.price_per_day)} × {rental.days} = {baht(rental.rent_total)}</dd></div>
                <div><dt>มัดจำ</dt><dd>{baht(rental.deposit)}</dd></div>
                <div><dt>ยอดรวม</dt><dd><strong>{baht(rental.total_amount)}</strong></dd></div>
              </dl>

              {/* ข้อความแนะนำตามสถานะ */}
              {tab === 'mine' && rental.status === 'approved' && (
                <p className="card-meta">เจ้าของรับแล้ว นัดรับของกับเจ้าของก่อนถึงวันที่ {thaiDate(rental.start_date)}</p>
              )}
              {rental.status === 'picked_up' && !overdue && tab === 'mine' && (
                <p className="card-meta">อย่าลืมคืนของภายในวันที่ {thaiDate(rental.end_date)}</p>
              )}
              {/* เลยกำหนดคืน */}
              {overdue && (
                <p className="notice notice-error rental-overdue" role="status">
                  {tab === 'mine'
                    ? `เลยกำหนดคืนตั้งแต่ ${thaiDate(rental.end_date)} กรุณาติดต่อเจ้าของเพื่อคืนของ`
                    : `ผู้เช่าเลยกำหนดคืนตั้งแต่ ${thaiDate(rental.end_date)} เมื่อได้ของคืนให้กด "ได้ของคืนแล้ว"`}
                </p>
              )}

              {/* รีวิวที่เราให้ไปแล้ว */}
              {rental.my_review && (
                <p className="card-meta my-review">
                  คุณให้ <Stars value={rental.my_review.rating} />
                  {rental.my_review.comment ? ` “${rental.my_review.comment}”` : ''}
                </p>
              )}
              {/* ฟอร์มรีวิว (เซิร์ฟเวอร์บอกว่ารีวิวได้ใน can_review) */}
              {rental.can_review && (
                <ReviewForm endpoint={`/rentals/${rental.id}/review`} formId={`rental-${rental.id}`} name={party.name} onDone={reload} />
              )}

              {/* ไปที่ห้องแชทของรายการนี้ (ทำรายการเช่าในแชทได้) — ยังไม่มีห้อง: ผู้เช่าเปิดห้องใหม่ได้ */}
              {rental.conversation_id ? (
                <div className="rental-actions">
                  <Link to={`/chats/${rental.conversation_id}`} className="btn btn-outline">ไปที่แชทกับ{role}</Link>
                </div>
              ) : tab === 'mine' && !rental.product.deleted && ['pending', 'approved', 'picked_up'].includes(rental.status) && (
                <div className="rental-actions">
                  <button type="button" className="btn btn-outline" onClick={() => openChat(rental.product.id)}>แชทกับเจ้าของ</button>
                </div>
              )}

              {/* ปุ่มคำสั่งที่ทำได้ */}
              {rental.actions.length > 0 && (
                <div className="rental-actions">
                  {rental.actions.map((action) => {
                    const meta = ACTIONS[action] // ข้อมูลปุ่ม
                    return (
                      <button
                        key={action} // key
                        type="button" // ไม่ใช่ submit
                        className={actionClass(meta)} // สีปุ่ม
                        disabled={busyId === rental.id} // กำลังทำ
                        onClick={() => act(rental, action)} // กดแล้วส่งคำสั่ง
                      >
                        {meta.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
