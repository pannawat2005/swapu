// ============================================================================
// ไฟล์: swapu-web/src/components/ReviewForm.jsx
// หน้าที่: ฟอร์มให้คะแนน (ดาว 1-5 + ข้อความ) อีกฝ่ายหลังเช่า/ซื้อขายเสร็จ
// ใช้ที่หน้า: /rentals (RentalsPage.jsx) และ /products/:id (ProductDetailPage.jsx กรณีขายแล้ว)
// API ที่ใช้: POST /api/rentals/{id}/review หรือ POST /api/products/{id}/review
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { StarInput } from './Stars' // ช่องเลือกดาว

// ให้คะแนนอีกฝ่ายหลังคืนของแล้ว (ส่งแล้วแก้ไม่ได้ จึงมีข้อความเตือนก่อนส่ง)
// endpoint: เช่น /rentals/5/review หรือ /products/7/review (รีวิวการขาย) / formId ใช้ผูก label กับช่องข้อความ
export default function ReviewForm({ endpoint, formId, name, onDone }) {
  const [open, setOpen] = useState(false) // ฟอร์มเปิดอยู่หรือยัง (เริ่มเป็นแค่ปุ่ม)
  const [rating, setRating] = useState(0) // คะแนนที่เลือก (0 = ยังไม่เลือก)
  const [comment, setComment] = useState('') // ข้อความรีวิว
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState('') // error ทั่วไป
  const [busy, setBusy] = useState(false) // กำลังส่ง

  // กดส่งรีวิว
  async function submit(e) {
    e.preventDefault() // ไม่ให้ฟอร์มโหลดหน้าใหม่
    if (busy) return // กำลังส่งอยู่
    // ยังไม่เลือกดาว
    if (!rating) {
      setErrors({ rating: 'กรุณาเลือกคะแนน' })
      return
    }
    setBusy(true) // เริ่มส่ง
    setErrors({}) // ล้าง error เก่า
    setMessage('')
    try {
      await api.post(endpoint, { rating, comment }) // ส่งคะแนน + ข้อความไปหลังบ้าน
      onDone() // สำเร็จ: แจ้งหน้าที่เรียกให้โหลดข้อมูลใหม่
    } catch (err) {
      const fields = fieldErrors(err) // error รายช่อง (422)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err)) // ไม่ใช่ error รายช่อง แสดงเป็นข้อความรวม
      setBusy(false) // ให้กดใหม่ได้
    }
  }

  // ฟอร์มยังปิด: แสดงแค่ปุ่ม "ให้คะแนน ..."
  if (!open) {
    return (
      <div className="rental-actions">
        {/* กดแล้วเปิดฟอร์ม */}
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>ให้คะแนน {name}</button>
      </div>
    )
  }

  return (
    // ตัวฟอร์ม (noValidate = ไม่ใช้ตัวตรวจของเบราว์เซอร์)
    <form className="review-form" onSubmit={submit} noValidate>
      {/* หัวข้อ */}
      <p className="manage-title">ให้คะแนน {name}</p>
      {/* ช่องเลือกดาว (เลือกแล้วล้าง error) */}
      <StarInput value={rating} onChange={(n) => { setRating(n); setErrors({}) }} label={`คะแนนของ ${name}`} />
      {/* error ของคะแนน */}
      {errors.rating && <p className="msg error" role="alert">{errors.rating}</p>}

      {/* ป้ายช่องข้อความ */}
      <label className="field-label" htmlFor={`comment-${formId}`}>ข้อความ (ไม่บังคับ)</label>
      {/* ช่องพิมพ์ข้อความรีวิว */}
      <textarea
        id={`comment-${formId}`} // id ผูกกับ label
        className="field" // class CSS
        rows={3} // สูง 3 บรรทัด
        maxLength={500} // ยาวไม่เกิน 500 ตัวอักษร
        value={comment} // ค่าปัจจุบัน
        onChange={(e) => { setComment(e.target.value); setErrors((c) => ({ ...c, comment: '' })) }} // พิมพ์แล้วเก็บค่า + ล้าง error
        placeholder="เล่าประสบการณ์สั้นๆ เช่น ตรงเวลา ของสภาพดี" // ข้อความตัวอย่าง
      />
      {/* error ของข้อความ */}
      {errors.comment && <p className="msg error" role="alert">{errors.comment}</p>}
      {/* error ทั่วไป */}
      {message && <p className="msg error" role="alert">{message}</p>}

      {/* กลุ่มปุ่ม */}
      <div className="report-actions">
        {/* ปุ่มส่ง */}
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งรีวิว'}</button>
        {/* ปุ่มยกเลิก (ปิดฟอร์ม) */}
        <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>ยกเลิก</button>
      </div>
      {/* คำเตือน */}
      <p className="card-meta">ส่งแล้วแก้ไขไม่ได้ ผู้ดูแลระบบลบได้เฉพาะรีวิวที่ไม่เหมาะสม</p>
    </form>
  )
}
