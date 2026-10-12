import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../api'
import { StarInput } from './Stars'

// ให้คะแนนอีกฝ่ายหลังคืนของแล้ว (ส่งแล้วแก้ไม่ได้ จึงมีข้อความเตือนก่อนส่ง)
// endpoint: เช่น /rentals/5/review หรือ /products/7/review (รีวิวการขาย) / formId ใช้ผูก label กับช่องข้อความ
export default function ReviewForm({ endpoint, formId, name, onDone }) {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    if (!rating) {
      setErrors({ rating: 'กรุณาเลือกคะแนน' })
      return
    }
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      await api.post(endpoint, { rating, comment })
      onDone()
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div className="rental-actions">
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>ให้คะแนน {name}</button>
      </div>
    )
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <p className="manage-title">ให้คะแนน {name}</p>
      <StarInput value={rating} onChange={(n) => { setRating(n); setErrors({}) }} label={`คะแนนของ ${name}`} />
      {errors.rating && <p className="msg error" role="alert">{errors.rating}</p>}

      <label className="field-label" htmlFor={`comment-${formId}`}>ข้อความ (ไม่บังคับ)</label>
      <textarea
        id={`comment-${formId}`}
        className="field"
        rows={3}
        maxLength={500}
        value={comment}
        onChange={(e) => { setComment(e.target.value); setErrors((c) => ({ ...c, comment: '' })) }}
        placeholder="เล่าประสบการณ์สั้นๆ เช่น ตรงเวลา ของสภาพดี"
      />
      {errors.comment && <p className="msg error" role="alert">{errors.comment}</p>}
      {message && <p className="msg error" role="alert">{message}</p>}

      <div className="report-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งรีวิว'}</button>
        <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>ยกเลิก</button>
      </div>
      <p className="card-meta">ส่งแล้วแก้ไขไม่ได้ ผู้ดูแลระบบลบได้เฉพาะรีวิวที่ไม่เหมาะสม</p>
    </form>
  )
}
