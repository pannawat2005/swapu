// ============================================================================
// ไฟล์: swapu-web/src/components/ReportButton.jsx
// หน้าที่: ปุ่ม/ฟอร์ม "รายงานปัญหา" (รายงานประกาศ, ผู้ใช้ หรือห้องแชท ให้แอดมินตรวจ)
// ใช้ที่หน้า: /products/:id, /users/:id, /chats/:id
// API ที่ใช้: POST /api/reports
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error

// ตัวเลือกเหตุผล: [ค่าที่ส่งไปหลังบ้าน, ข้อความที่แสดง]
const REASONS = [
  ['fraud', 'ฉ้อโกง / หลอกลวง'],
  ['spam', 'สแปม / โฆษณา'],
  ['inappropriate', 'เนื้อหาไม่เหมาะสม'],
  ['misleading', 'ข้อมูลไม่ตรงความจริง'],
  ['other', 'อื่นๆ'], // เลือก "อื่นๆ" ต้องกรอกรายละเอียด
]

// ปุ่มรายงานปัญหา กดแล้วเปิดแบบฟอร์มสั้นๆ ใต้ปุ่ม (targetType: 'product' | 'user')
export default function ReportButton({ targetType, targetId, label, inline = false, onCancel }) {
  const [open, setOpen] = useState(false) // ฟอร์มเปิดอยู่หรือไม่
  const shown = inline || open // inline = แสดงฟอร์มทันทีไม่ต้องกดปุ่ม
  const [reason, setReason] = useState('') // เหตุผลที่เลือก
  const [details, setDetails] = useState('') // รายละเอียด
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState('') // ข้อความผล
  const [busy, setBusy] = useState(false) // กำลังส่ง
  const [sent, setSent] = useState(false) // ส่งสำเร็จแล้ว

  // กดส่งรายงาน
  async function submit(e) {
    e.preventDefault() // ไม่ให้ฟอร์มโหลดหน้าใหม่
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      // ส่งรายงานไปหลังบ้าน
      const { data } = await api.post('/reports', {
        target_type: targetType, // ประเภทสิ่งที่รายงาน (product/user/conversation)
        target_id: targetId, // รหัสสิ่งที่รายงาน
        reason, // เหตุผล
        details, // รายละเอียด
      })
      setMessage(data.message) // ข้อความขอบคุณจากเซิร์ฟเวอร์
      setSent(true) // เปลี่ยนเป็นสถานะส่งแล้ว
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (sent) return <p className="report-sent" role="status">{message}</p> // ส่งแล้ว: แสดงแค่ข้อความ

  return (
    <div className="report">
      {/* ปุ่มเปิด/ปิดฟอร์ม (ไม่แสดงในโหมด inline) */}
      {!inline && (
        <button type="button" className="link report-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {label}
        </button>
      )}

      {/* ตัวฟอร์ม */}
      {shown && (
        <form className="report-form" onSubmit={submit} noValidate>
          {/* ป้ายช่องเหตุผล */}
          <label className="field-label" htmlFor={`reason-${targetType}-${targetId}`}>เหตุผล</label>
          {/* ตัวเลือกเหตุผล */}
          <select
            id={`reason-${targetType}-${targetId}`} // id ไม่ซ้ำ
            className="field" // class CSS
            value={reason} // ค่าที่เลือก
            onChange={(e) => { setReason(e.target.value); setErrors({}) }} // เลือกแล้วเก็บค่า
          >
            {/* ตัวเลือกว่าง */}
            <option value="">เลือกเหตุผล</option>
            {/* วนสร้างตัวเลือก */}
            {REASONS.map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </select>
          {/* error ของเหตุผล */}
          {errors.reason && <p className="msg error" role="alert">{errors.reason}</p>}

          {/* ป้ายช่องรายละเอียด (บังคับเมื่อเลือก "อื่นๆ") */}
          <label className="field-label" htmlFor={`details-${targetType}-${targetId}`}>
            รายละเอียด{reason === 'other' ? '' : ' (ไม่บังคับ)'}
          </label>
          {/* ช่องรายละเอียด */}
          <textarea
            id={`details-${targetType}-${targetId}`} // id ไม่ซ้ำ
            className="field" // class CSS
            rows={3} // สูง 3 บรรทัด
            maxLength={500} // ไม่เกิน 500 ตัวอักษร
            value={details} // ค่าปัจจุบัน
            onChange={(e) => { setDetails(e.target.value); setErrors((c) => ({ ...c, details: '' })) }} // พิมพ์แล้วเก็บค่า
            placeholder="บอกเราว่าเกิดอะไรขึ้น" // ตัวอย่าง
          />
          {/* error ต่างๆ */}
          {errors.details && <p className="msg error" role="alert">{errors.details}</p>}
          {errors.target_id && <p className="msg error" role="alert">{errors.target_id}</p>}
          {message && <p className="msg error" role="alert">{message}</p>}

          {/* กลุ่มปุ่ม */}
          <div className="report-actions">
            {/* ปุ่มส่ง */}
            <button className="btn btn-danger" type="submit" disabled={busy}>
              {busy ? 'กำลังส่ง…' : 'ส่งรายงาน'}
            </button>
            {/* ปุ่มยกเลิก */}
            <button className="btn btn-ghost" type="button" onClick={() => (inline ? onCancel?.() : setOpen(false))}>ยกเลิก</button>
          </div>
          {/* คำอธิบายความเป็นส่วนตัว */}
          <p className="card-meta">ผู้ถูกรายงานจะไม่เห็นว่าใครรายงาน เฉพาะผู้ดูแลระบบ</p>
        </form>
      )}
    </div>
  )
}
