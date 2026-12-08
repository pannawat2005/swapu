// ============================================================================
// ไฟล์: swapu-web/src/components/RentalBooking.jsx
// หน้าที่: กล่อง "จองคิวเช่า" — เลือกวันจากปฏิทิน -> ระบบคำนวณค่าเช่า+มัดจำ -> กดส่งคำขอเช่า
// ใช้ที่หน้า: /products/:id ของสินค้าให้เช่า (เฉพาะคนที่ไม่ใช่เจ้าของ)
// API ที่ใช้: GET /api/products/{id}/availability, POST /api/products/{id}/rentals/quote, POST /api/products/{id}/rentals
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React
import { Link, useNavigate } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { baht, thaiDate } from '../utils' // จัดรูปแบบเงินและวันที่
import RangeCalendar from './RangeCalendar' // ปฏิทินเลือกช่วงวัน

const EMPTY = { start: null, end: null } // ช่วงวันว่าง (ยังไม่เลือก)

// กล่องจองคิวเช่า: เลือกวันจากปฏิทิน -> เซิร์ฟเวอร์เช็กคิวและคำนวณยอด -> ส่งคำขอ
export default function RentalBooking({ product }) {
  const navigate = useNavigate() // เปลี่ยนหน้า (ส่งคำขอแล้วพาเข้าแชท)
  const availability = useApi(`/products/${product.id}/availability`) // ดึงวันนี้ + วันที่ถูกจอง + จำนวนวันสูงสุด
  const [range, setRange] = useState(EMPTY) // ช่วงวันที่เลือก
  const [quote, setQuote] = useState(null) // ผลคำนวณยอดจากเซิร์ฟเวอร์
  const [quoting, setQuoting] = useState(false) // กำลังคำนวณ
  const [message, setMessage] = useState('') // ข้อความ error
  const [sending, setSending] = useState(false) // กำลังส่งคำขอ
  const [sent, setSent] = useState(false) // ส่งคำขอสำเร็จแล้ว
  const latest = useRef(0) // ทิ้งผลคำนวณของการเลือกเก่าที่ตอบกลับมาช้ากว่า
  const doneRef = useRef(null) // อ้างอิงกล่อง "ส่งคำขอแล้ว"

  // ส่งคำขอสำเร็จ: กล่องยืนยันมาแทนปฏิทินที่สูงกว่า หน้าจึงหด เลื่อนไปให้เห็นแล้วโฟกัส (โปรแกรมอ่านจอจะอ่านให้)
  useEffect(() => {
    if (!sent || !doneRef.current) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches // ผู้ใช้ตั้งลดภาพเคลื่อนไหวไหม
    doneRef.current.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }) // เลื่อนไปกล่อง
    doneRef.current.focus({ preventScroll: true }) // โฟกัสกล่อง
  }, [sent])

  // เลือกช่วงวันใหม่บนปฏิทิน
  async function onRange(next) {
    setRange(next) // เก็บช่วงใหม่
    setQuote(null) // ล้างยอดเก่า
    setMessage('')
    const ticket = ++latest.current // เลขคิวของคำขอนี้
    // ยังเลือกไม่ครบ 2 วัน: ไม่ต้องคำนวณ
    if (!next.start || !next.end) {
      setQuoting(false)
      return
    }
    setQuoting(true)
    try {
      // ให้เซิร์ฟเวอร์เช็กคิวและคำนวณยอด
      const { data } = await api.post(`/products/${product.id}/rentals/quote`, {
        start_date: next.start, // วันรับ
        end_date: next.end, // วันคืน
      })
      if (ticket === latest.current) setQuote(data) // เก็บผลเฉพาะคำขอล่าสุด
    } catch (err) {
      if (ticket === latest.current) setMessage(errorMessage(err))
    } finally {
      if (ticket === latest.current) setQuoting(false)
    }
  }

  // กดส่งคำขอเช่า
  async function submit() {
    setSending(true)
    setMessage('')
    try {
      const { data } = await api.post(`/products/${product.id}/rentals`, { start_date: range.start, end_date: range.end }) // สร้างคำขอเช่า
      // มีห้องแชท: พาเข้าแชทกับเจ้าของทันที (การ์ดรายการเช่าอยู่บนสุดของห้อง)
      if (data.data.conversation_id) {
        navigate(`/chats/${data.data.conversation_id}`)
        return
      }
      setSent(true) // ไม่มีห้องแชท (เช่น บล็อกกันอยู่): แสดงกล่องสำเร็จแบบเดิม
    } catch (err) {
      const fields = fieldErrors(err)
      setMessage(fields.start_date || fields.end_date || errorMessage(err)) // แสดง error
      availability.reload() // วันอาจถูกจองไปตอนที่เรากำลังเลือก
      setQuote(null)
    } finally {
      setSending(false)
    }
  }

  // บอกว่าทำไมปุ่มส่งยังกดไม่ได้ (เลือกวันไม่ครบ) กรณีอื่นมีข้อความแจ้งอยู่แล้ว
  const hint = !range.start
    ? 'เลือกวันรับของบนปฏิทินก่อน'
    : !range.end
      ? 'เลือกวันคืนของบนปฏิทิน'
      : ''

  // ส่งคำขอสำเร็จ: แสดงกล่องยืนยันแทนปฏิทิน
  if (sent) {
    return (
      <div className="manage booking-done" ref={doneRef} tabIndex={-1} role="status">
        {/* หัวข้อ */}
        <p className="manage-title">ส่งคำขอเช่าแล้ว</p>
        {/* ช่วงวัน + คำอธิบายขั้นต่อไป */}
        <p className="card-meta">
          {thaiDate(range.start)} – {thaiDate(range.end)} เจ้าของประกาศจะตอบรับหรือปฏิเสธ
          ระบบจะกันวันให้เมื่อเจ้าของรับคำขอ
        </p>
        {/* ปุ่ม */}
        <div className="manage-actions">
          {/* ไปหน้าการเช่าของฉัน */}
          <Link to="/rentals" className="btn btn-primary">ดูสถานะการเช่า</Link>
          {/* จองช่วงอื่นต่อ */}
          <button type="button" className="btn btn-outline" onClick={() => { setSent(false); onRange(EMPTY) }}>
            จองช่วงอื่น
          </button>
        </div>
      </div>
    )
  }

  return (
    // กล่องจอง
    <div className="manage booking">
      {/* หัวข้อ */}
      <p className="manage-title">จองคิวเช่า</p>

      {/* กำลังโหลดปฏิทิน */}
      {availability.loading && <p className="card-meta">กำลังโหลดปฏิทิน…</p>}
      {/* error ของปฏิทิน */}
      {availability.error && <p className="msg error" role="alert">{availability.error}</p>}

      {/* ปฏิทิน */}
      {availability.data && (
        <RangeCalendar
          today={availability.data.today} // วันนี้ (เวลาไทย)
          booked={availability.data.booked} // ช่วงที่ถูกจองแล้ว
          maxDays={availability.data.max_days} // เช่าได้สูงสุดกี่วัน
          value={range} // ช่วงที่เลือก
          onChange={onRange} // เลือกแล้วเรียก onRange
        />
      )}

      {/* เลือกวันเริ่มแล้ว ยังไม่เลือกวันคืน */}
      {range.start && !range.end && (
        <p className="card-meta">เริ่ม {thaiDate(range.start)}</p>
      )}
      {/* กำลังคำนวณ */}
      {quoting && <p className="card-meta">กำลังเช็กคิวและคำนวณยอด…</p>}

      {/* สรุปยอด */}
      {quote && (
        <dl className="quote" aria-live="polite">
          <div><dt>ช่วงที่เช่า</dt><dd>{thaiDate(quote.start_date)} – {thaiDate(quote.end_date)} ({quote.days} วัน)</dd></div>
          <div><dt>ค่าเช่า</dt><dd>{baht(quote.price_per_day)} × {quote.days} วัน = {baht(quote.rent_total)}</dd></div>
          <div><dt>เงินมัดจำ</dt><dd>{baht(quote.deposit)}</dd></div>
          <div className="quote-total"><dt>ยอดรวม</dt><dd>{baht(quote.total_amount)}</dd></div>
        </dl>
      )}

      {/* error */}
      {message && <p className="msg error" role="alert">{message}</p>}
      {/* ช่วงไม่ว่างแล้ว */}
      {quote && !quote.available && <p className="msg error" role="alert">ช่วงนี้ไม่ว่างแล้ว กรุณาเลือกวันอื่น</p>}

      {/* ปุ่มส่งคำขอ (กดได้เมื่อคำนวณแล้วและว่าง) */}
      <button
        type="button" // ไม่ใช่ submit
        className="btn btn-primary btn-block" // class CSS
        disabled={!quote || !quote.available || sending} // เงื่อนไขกดไม่ได้
        aria-describedby={hint ? 'booking-hint' : undefined} // ผูกกับคำแนะนำ
        onClick={submit} // กดแล้วส่ง
      >
        {sending ? 'กำลังส่งคำขอ…' : 'ขอเช่า แล้วคุยกับเจ้าของ'}
      </button>
      {/* คำแนะนำใต้ปุ่ม */}
      {hint && <p id="booking-hint" className="btn-hint">{hint}</p>}
      {/* หมายเหตุ */}
      <p className="card-meta">กดแล้วจะเข้าห้องแชทกับเจ้าของทันที เจ้าของกดรับคำขอในแชท แล้วนัดรับของกันได้เลย</p>
    </div>
  )
}
