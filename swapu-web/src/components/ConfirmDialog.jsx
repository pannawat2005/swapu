// ============================================================================
// ไฟล์: swapu-web/src/components/ConfirmDialog.jsx
// หน้าที่: หน้าต่างถามยืนยัน (เช่น "ลบประกาศนี้?") มีปุ่มยืนยัน/ยกเลิก และช่องกรอกเหตุผลได้
// ใช้ที่หน้า: ทุกหน้าที่เรียก useConfirm() (แสดงผ่าน FeedbackProvider.jsx)
// ============================================================================
import { useEffect, useId, useRef, useState } from 'react' // hook ของ React

const FOCUSABLE = 'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])' // element ที่โฟกัสได้

/**
 * กล่องยืนยันของเว็บ (modal): หัวข้อ ข้อความ ปุ่มยืนยัน/ยกเลิก กด Esc ปิด วนโฟกัสในกล่อง และคืนโฟกัสเมื่อปิด
 * ถ้ามี reason จะมีช่อง "เหตุผล" บังคับกรอกก่อนกดยืนยันได้
 */
export default function ConfirmDialog({
  title, // หัวข้อ
  message, // ข้อความอธิบาย
  confirmLabel = 'ยืนยัน', // ข้อความปุ่มยืนยัน
  cancelLabel = 'ยกเลิก', // ข้อความปุ่มยกเลิก
  danger = false, // true = ปุ่มยืนยันสีแดง
  reason = null, // { label, placeholder, maxLength }
  onConfirm, // ฟังก์ชันเมื่อกดยืนยัน
  onCancel, // ฟังก์ชันเมื่อกดยกเลิก
}) {
  const box = useRef(null) // อ้างอิงกล่อง
  const field = useRef(null) // อ้างอิงช่องเหตุผล
  const confirmBtn = useRef(null) // อ้างอิงปุ่มยืนยัน
  const [text, setText] = useState('') // ข้อความเหตุผล
  const [touched, setTouched] = useState(false) // เคยกดยืนยันแล้วหรือยัง (แสดง error หลังกด)
  const titleId = useId() // id ของหัวข้อ
  const descId = useId() // id ของข้อความ
  const fieldId = useId() // id ของช่องเหตุผล
  const errId = useId() // id ของข้อความ error

  const missing = Boolean(reason) && !text.trim() // ต้องกรอกเหตุผลแต่ยังว่าง

  // เปิด: ล็อกการเลื่อนหน้า โฟกัสช่องเหตุผล (หรือปุ่มยกเลิกถ้าเป็นการลบ เพื่อกัน Enter พลาด) และคืนโฟกัสตอนปิด
  useEffect(() => {
    const previous = document.activeElement // โฟกัสก่อนเปิด
    const overflow = document.body.style.overflow // ค่าเดิม
    document.body.style.overflow = 'hidden' // ห้ามเลื่อนหน้าหลัง
    const first = reason ? field.current : danger ? box.current?.querySelector('[data-cancel]') : confirmBtn.current // เลือกจุดโฟกัสแรก
    first?.focus() // โฟกัส
    return () => {
      document.body.style.overflow = overflow // คืนการเลื่อน
      if (previous instanceof HTMLElement) previous.focus() // คืนโฟกัส
    }
    // เปิดครั้งเดียวต่อกล่อง
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // คีย์บอร์ดในกล่อง
  function onKeyDown(e) {
    // Esc = ยกเลิก
    if (e.key === 'Escape') {
      e.preventDefault()
      onCancel()
      return
    }
    if (e.key !== 'Tab') return // สนใจแค่ Tab
    const items = [...box.current.querySelectorAll(FOCUSABLE)] // element ที่โฟกัสได้
    if (items.length === 0) return
    const firstEl = items[0] // ตัวแรก
    const lastEl = items[items.length - 1] // ตัวสุดท้าย
    if (e.shiftKey && document.activeElement === firstEl) {
      // Shift+Tab ที่ตัวแรก: วนไปตัวสุดท้าย
      e.preventDefault()
      lastEl.focus()
    } else if (!e.shiftKey && document.activeElement === lastEl) {
      // Tab ที่ตัวสุดท้าย: วนไปตัวแรก
      e.preventDefault()
      firstEl.focus()
    }
  }

  // กดยืนยัน
  function submit(e) {
    e.preventDefault() // ไม่ให้ฟอร์มโหลดหน้าใหม่
    // ยังไม่กรอกเหตุผล: แสดง error
    if (missing) {
      setTouched(true)
      field.current?.focus()
      return
    }
    onConfirm(reason ? { reason: text.trim() } : true) // ส่งผล: { reason } หรือ true
  }

  return (
    // ฉากหลังมืด (คลิกฉากหลัง = ยกเลิก)
    <div className="dlg-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      {/* กล่องยืนยัน (เป็นฟอร์ม กด Enter = ยืนยัน) */}
      <form
        ref={box} // อ้างอิง
        className="dlg" // class CSS
        role="alertdialog" // หน้าต่างแจ้งเตือนที่ต้องตอบ
        aria-modal="true" // บล็อกส่วนอื่น
        aria-labelledby={titleId} // ชื่อ = หัวข้อ
        aria-describedby={message ? descId : undefined} // คำอธิบาย = ข้อความ
        onKeyDown={onKeyDown} // คีย์บอร์ด
        onSubmit={submit} // ยืนยัน
        noValidate // ไม่ใช้ตัวตรวจของเบราว์เซอร์
      >
        {/* หัวข้อ */}
        <h2 id={titleId} className="dlg-title">{title}</h2>
        {/* ข้อความ (ถ้ามี) */}
        {message && <p id={descId} className="dlg-msg">{message}</p>}

        {/* ช่องเหตุผล (ถ้าขอ) */}
        {reason && (
          <div className="dlg-field">
            {/* ป้ายช่อง */}
            <label className="field-label" htmlFor={fieldId}>
              {reason.label || 'เหตุผล'} <span className="dlg-req">(จำเป็น)</span>
            </label>
            {/* ช่องพิมพ์เหตุผล */}
            <textarea
              ref={field} // อ้างอิง
              id={fieldId} // id
              className="field" // class CSS
              rows={3} // สูง 3 บรรทัด
              maxLength={reason.maxLength || 500} // ความยาวสูงสุด
              placeholder={reason.placeholder} // ตัวอย่าง
              value={text} // ค่าปัจจุบัน
              aria-invalid={touched && missing} // บอกว่าผิด
              aria-describedby={touched && missing ? errId : undefined} // ผูกกับข้อความ error
              onChange={(e) => setText(e.target.value)} // พิมพ์แล้วเก็บค่า
            />
            {/* error เมื่อไม่กรอก */}
            {touched && missing && <p id={errId} className="dlg-err" role="alert">กรุณาระบุเหตุผล</p>}
            {/* คำแนะนำเพิ่มเติม (ถ้ามี) */}
            {reason.hint && <p className="dlg-hint">{reason.hint}</p>}
          </div>
        )}

        {/* กลุ่มปุ่ม */}
        <div className="dlg-actions">
          {/* ปุ่มยกเลิก */}
          <button type="button" className="btn btn-outline dlg-btn" data-cancel onClick={onCancel}>{cancelLabel}</button>
          {/* ปุ่มยืนยัน (สีแดงถ้า danger) */}
          <button ref={confirmBtn} type="submit" className={`btn dlg-btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
