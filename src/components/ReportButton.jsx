import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../api'

const REASONS = [
  ['fraud', 'ฉ้อโกง / หลอกลวง'],
  ['spam', 'สแปม / โฆษณา'],
  ['inappropriate', 'เนื้อหาไม่เหมาะสม'],
  ['misleading', 'ข้อมูลไม่ตรงความจริง'],
  ['other', 'อื่นๆ'],
]

// ปุ่มรายงานปัญหา กดแล้วเปิดแบบฟอร์มสั้นๆ ใต้ปุ่ม (targetType: 'product' | 'user')
export default function ReportButton({ targetType, targetId, label, inline = false, onCancel }) {
  const [open, setOpen] = useState(false)
  const shown = inline || open
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      const { data } = await api.post('/reports', {
        target_type: targetType,
        target_id: targetId,
        reason,
        details,
      })
      setMessage(data.message)
      setSent(true)
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (sent) return <p className="report-sent" role="status">{message}</p>

  return (
    <div className="report">
      {!inline && (
        <button type="button" className="link report-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {label}
        </button>
      )}

      {shown && (
        <form className="report-form" onSubmit={submit} noValidate>
          <label className="field-label" htmlFor={`reason-${targetType}-${targetId}`}>เหตุผล</label>
          <select
            id={`reason-${targetType}-${targetId}`}
            className="field"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setErrors({}) }}
          >
            <option value="">เลือกเหตุผล</option>
            {REASONS.map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </select>
          {errors.reason && <p className="msg error" role="alert">{errors.reason}</p>}

          <label className="field-label" htmlFor={`details-${targetType}-${targetId}`}>
            รายละเอียด{reason === 'other' ? '' : ' (ไม่บังคับ)'}
          </label>
          <textarea
            id={`details-${targetType}-${targetId}`}
            className="field"
            rows={3}
            maxLength={500}
            value={details}
            onChange={(e) => { setDetails(e.target.value); setErrors((c) => ({ ...c, details: '' })) }}
            placeholder="บอกเราว่าเกิดอะไรขึ้น"
          />
          {errors.details && <p className="msg error" role="alert">{errors.details}</p>}
          {errors.target_id && <p className="msg error" role="alert">{errors.target_id}</p>}
          {message && <p className="msg error" role="alert">{message}</p>}

          <div className="report-actions">
            <button className="btn btn-danger" type="submit" disabled={busy}>
              {busy ? 'กำลังส่ง…' : 'ส่งรายงาน'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => (inline ? onCancel?.() : setOpen(false))}>ยกเลิก</button>
          </div>
          <p className="card-meta">ผู้ถูกรายงานจะไม่เห็นว่าใครรายงาน เฉพาะผู้ดูแลระบบ</p>
        </form>
      )}
    </div>
  )
}
