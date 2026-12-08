// ============================================================================
// ไฟล์: swapu-web/src/components/RentalChatCard.jsx
// หน้าที่: การ์ด "รายการเช่า" ที่ปักไว้บนห้องแชท — ช่วงวัน, ยอดเงิน, สถานะ (กำลังทำรายการ ฯลฯ)
//         และปุ่มทำรายการในแชทเลย: รับ/ปฏิเสธ, ส่งมอบของแล้ว, ได้ของคืนแล้ว, ยกเลิก, ให้คะแนน
// ใช้ที่หน้า: /chats/:id (ChatRoomPage.jsx) ของสินค้าให้เช่า
// API ที่ใช้: POST /api/rentals/{id}/{approve|reject|cancel|pickup|return}, POST /api/rentals/{id}/review
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import api, { errorMessage } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useConfirm } from '../feedback' // กล่องยืนยัน
import { RENTAL_ACTIONS, RENTAL_STATUS, actionClass } from '../rental' // ชื่อสถานะ/ปุ่มของการเช่า
import { bangkokToday, baht, thaiDate } from '../utils' // วันนี้เวลาไทย, จัดรูปแบบเงิน/วันที่
import ReviewForm from './ReviewForm' // ฟอร์มให้คะแนน

// onChanged: เรียกหลังทำรายการสำเร็จ (ห้องแชทจะโหลดการ์ดและข้อความใหม่)
// otherName: ชื่ออีกฝ่าย (ใช้ในฟอร์มให้คะแนน)
export default function RentalChatCard({ rental, otherName, onChanged }) {
  const [busy, setBusy] = useState(false) // กำลังส่งคำสั่ง
  const [error, setError] = useState('') // error
  const confirm = useConfirm() // กล่องยืนยัน

  // เลยกำหนดคืน: ยังไม่บันทึกว่าคืน แต่วันคืนผ่านไปแล้ว (แสดงอย่างเดียว)
  const overdue = rental.status === 'picked_up' && rental.end_date < bangkokToday()
  const status = overdue ? { badge: 'badge-danger', chat: 'เลยกำหนดคืนแล้ว' } : RENTAL_STATUS[rental.status] // สถานะที่แสดง
  const range = rental.start_date === rental.end_date ? thaiDate(rental.start_date) : `${thaiDate(rental.start_date)} – ${thaiDate(rental.end_date)}` // ช่วงวัน

  // กดปุ่มคำสั่ง
  async function act(action) {
    const meta = RENTAL_ACTIONS[action] // ข้อมูลปุ่ม
    if (meta.confirm && !(await confirm({ danger: meta.danger, ...meta.confirm }))) return // คำสั่งอันตราย: ถามก่อน
    setBusy(true)
    setError('')
    try {
      await api.post(`/rentals/${rental.id}/${action}`) // ส่งคำสั่ง (เซิร์ฟเวอร์โพสต์ข้อความระบบลงแชทให้)
      onChanged() // โหลดการ์ดและข้อความใหม่
    } catch (err) {
      setError(errorMessage(err))
      onChanged() // สถานะอาจเปลี่ยนไปแล้ว โหลดใหม่
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cs-rental" aria-label={`รายการเช่า ${range}`}>
      {/* แถวบน: ช่วงวัน + ยอดรวม + สถานะ */}
      <div className="cs-rental-top">
        <strong>เช่า {range} ({rental.days} วัน)</strong>
        <span className="cs-rental-total">{baht(rental.total_amount)}</span>
        <span className={`badge ${status.badge}`}>{status.chat}</span>
      </div>
      {/* รายละเอียดเงิน */}
      <p className="card-meta">
        ค่าเช่า {baht(rental.price_per_day)} × {rental.days} วัน = {baht(rental.rent_total)}
        {rental.deposit > 0 ? ` · มัดจำ ${baht(rental.deposit)}` : ''}
      </p>
      {/* error */}
      {error && <p className="msg error" role="alert">{error}</p>}
      {/* ปุ่มที่กดได้ตอนนี้ (เซิร์ฟเวอร์เป็นคนบอก) */}
      {rental.actions.length > 0 && (
        <div className="rental-actions">
          {rental.actions.map((action) => (
            <button key={action} type="button" className={actionClass(RENTAL_ACTIONS[action])} disabled={busy} onClick={() => act(action)}>
              {RENTAL_ACTIONS[action].label}
            </button>
          ))}
        </div>
      )}
      {/* คืนของแล้ว: ให้คะแนนอีกฝ่าย */}
      {rental.can_review && (
        <ReviewForm endpoint={`/rentals/${rental.id}/review`} formId={`chat-rental-${rental.id}`} name={otherName} onDone={onChanged} />
      )}
    </section>
  )
}
