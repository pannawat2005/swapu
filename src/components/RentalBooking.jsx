import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useApi } from '../useApi'
import { baht, thaiDate } from '../utils'
import RangeCalendar from './RangeCalendar'

const EMPTY = { start: null, end: null }

// กล่องจองคิวเช่า: เลือกวันจากปฏิทิน -> เซิร์ฟเวอร์เช็กคิวและคำนวณยอด -> ส่งคำขอ
export default function RentalBooking({ product }) {
  const availability = useApi(`/products/${product.id}/availability`)
  const [range, setRange] = useState(EMPTY)
  const [quote, setQuote] = useState(null)
  const [quoting, setQuoting] = useState(false)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const latest = useRef(0) // ทิ้งผลคำนวณของการเลือกเก่าที่ตอบกลับมาช้ากว่า
  const doneRef = useRef(null)

  // ส่งคำขอสำเร็จ: กล่องยืนยันมาแทนปฏิทินที่สูงกว่า หน้าจึงหด เลื่อนไปให้เห็นแล้วโฟกัส (โปรแกรมอ่านจอจะอ่านให้)
  useEffect(() => {
    if (!sent || !doneRef.current) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    doneRef.current.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    doneRef.current.focus({ preventScroll: true })
  }, [sent])

  async function onRange(next) {
    setRange(next)
    setQuote(null)
    setMessage('')
    const ticket = ++latest.current
    if (!next.start || !next.end) {
      setQuoting(false)
      return
    }
    setQuoting(true)
    try {
      const { data } = await api.post(`/products/${product.id}/rentals/quote`, {
        start_date: next.start,
        end_date: next.end,
      })
      if (ticket === latest.current) setQuote(data)
    } catch (err) {
      if (ticket === latest.current) setMessage(errorMessage(err))
    } finally {
      if (ticket === latest.current) setQuoting(false)
    }
  }

  async function submit() {
    setSending(true)
    setMessage('')
    try {
      await api.post(`/products/${product.id}/rentals`, { start_date: range.start, end_date: range.end })
      setSent(true)
    } catch (err) {
      const fields = fieldErrors(err)
      setMessage(fields.start_date || fields.end_date || errorMessage(err))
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

  if (sent) {
    return (
      <div className="manage booking-done" ref={doneRef} tabIndex={-1} role="status">
        <p className="manage-title">ส่งคำขอเช่าแล้ว</p>
        <p className="card-meta">
          {thaiDate(range.start)} – {thaiDate(range.end)} เจ้าของประกาศจะตอบรับหรือปฏิเสธ
          ระบบจะกันวันให้เมื่อเจ้าของรับคำขอ
        </p>
        <div className="manage-actions">
          <Link to="/rentals" className="btn btn-primary">ดูสถานะการเช่า</Link>
          <button type="button" className="btn btn-outline" onClick={() => { setSent(false); onRange(EMPTY) }}>
            จองช่วงอื่น
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="manage booking">
      <p className="manage-title">จองคิวเช่า</p>

      {availability.loading && <p className="card-meta">กำลังโหลดปฏิทิน…</p>}
      {availability.error && <p className="msg error" role="alert">{availability.error}</p>}

      {availability.data && (
        <RangeCalendar
          today={availability.data.today}
          booked={availability.data.booked}
          maxDays={availability.data.max_days}
          value={range}
          onChange={onRange}
        />
      )}

      {range.start && !range.end && (
        <p className="card-meta">เริ่ม {thaiDate(range.start)}</p>
      )}
      {quoting && <p className="card-meta">กำลังเช็กคิวและคำนวณยอด…</p>}

      {quote && (
        <dl className="quote" aria-live="polite">
          <div><dt>ช่วงที่เช่า</dt><dd>{thaiDate(quote.start_date)} – {thaiDate(quote.end_date)} ({quote.days} วัน)</dd></div>
          <div><dt>ค่าเช่า</dt><dd>{baht(quote.price_per_day)} × {quote.days} วัน = {baht(quote.rent_total)}</dd></div>
          <div><dt>เงินมัดจำ</dt><dd>{baht(quote.deposit)}</dd></div>
          <div className="quote-total"><dt>ยอดรวม</dt><dd>{baht(quote.total_amount)}</dd></div>
        </dl>
      )}

      {message && <p className="msg error" role="alert">{message}</p>}
      {quote && !quote.available && <p className="msg error" role="alert">ช่วงนี้ไม่ว่างแล้ว กรุณาเลือกวันอื่น</p>}

      <button
        type="button"
        className="btn btn-primary btn-block"
        disabled={!quote || !quote.available || sending}
        aria-describedby={hint ? 'booking-hint' : undefined}
        onClick={submit}
      >
        {sending ? 'กำลังส่งคำขอ…' : 'ส่งคำขอเช่า'}
      </button>
      {hint && <p id="booking-hint" className="btn-hint">{hint}</p>}
      <p className="card-meta">เจ้าของต้องตอบรับก่อน การชำระเงินและนัดรับของ คุยกับเจ้าของผ่านแชทได้เลย</p>
    </div>
  )
}
