// ============================================================================
// ไฟล์: swapu-web/src/components/FeedbackProvider.jsx
// หน้าที่: ตัวแสดงผลจริงของ toast (ข้อความแจ้งมุมจอ) และกล่องยืนยัน ที่หน้าอื่นเรียกผ่าน useToast()/useConfirm()
// ใช้ที่หน้า: ครอบทั้งแอป (ใน main.jsx)
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react' // hook ของ React
import { ConfirmContext, ToastContext } from '../feedback' // Context ที่ประกาศไว้ใน feedback.js
import ConfirmDialog from './ConfirmDialog' // หน้าต่างกล่องยืนยัน

const TOAST_MS = 3000 // toast แสดงนาน 3 วินาที

// ครอบทั้งแอป: ให้ทุกหน้าเรียก useToast() / useConfirm() ได้ (ดู src/feedback.js)
export default function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]) // [{ id, text, kind }]
  const [dialog, setDialog] = useState(null) // { options, resolve }
  const nextId = useRef(1) // ตัวนับ id ของ toast
  const timers = useRef(new Map()) // ตัวจับเวลาของแต่ละ toast (ไว้ยกเลิก)

  // ปิด toast ตาม id
  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id)) // เอาออกจากรายการ
    clearTimeout(timers.current.get(id)) // ยกเลิกตัวจับเวลา
    timers.current.delete(id) // ลบออกจาก Map
  }, [])

  // แสดง toast ใหม่: toast('ข้อความ', 'ok' | 'error')
  const toast = useCallback(
    (text, kind = 'ok') => {
      const id = nextId.current++ // id ใหม่
      setToasts((list) => [...list.slice(-2), { id, text, kind }]) // ค้างบนจอไม่เกิน 3 อัน
      timers.current.set(id, setTimeout(() => dismiss(id), TOAST_MS)) // ตั้งเวลาให้หายเอง
    },
    [dismiss],
  )

  // ออกจากแอป: ยกเลิกตัวจับเวลาที่ค้างอยู่ทั้งหมด
  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => clearTimeout(t))
  }, [])

  // เปิดกล่องยืนยัน: คืน Promise ที่จะ resolve เมื่อผู้ใช้กดปุ่ม
  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setDialog({ options, resolve }) // เก็บตัวเลือก + ฟังก์ชันส่งผลกลับ
      }),
    [],
  )

  // ปิดกล่องยืนยัน พร้อมส่งผล (true / false / { reason })
  function close(result) {
    dialog?.resolve(result) // ส่งผลกลับไปหน้าที่เรียก
    setDialog(null) // ปิดกล่อง
  }

  return (
    // ให้บริการฟังก์ชัน toast
    <ToastContext.Provider value={toast}>
      {/* ให้บริการฟังก์ชัน confirm */}
      <ConfirmContext.Provider value={confirm}>
        {/* เนื้อหาแอปทั้งหมด */}
        {children}

        {/* กล่องยืนยัน (แสดงเมื่อมีการเรียก confirm) */}
        {dialog && <ConfirmDialog {...dialog.options} onConfirm={(r) => close(r)} onCancel={() => close(false)} />}

        {/* ประกาศผลแบบ polite ให้โปรแกรมอ่านจอ (error ใช้ assertive ผ่าน role=alert) */}
        <div className="toasts" aria-live="polite">
          {/* วนแสดง toast ทีละอัน */}
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
              {/* ไอคอน: ตกใจ (error) หรือเครื่องหมายถูก (ok) */}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {t.kind === 'error' ? <path d="M12 8v5m0 3.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" /> : <path d="m5 12.5 4.5 4.5L19 7.5" />}
              </svg>
              {/* ข้อความ */}
              <span>{t.text}</span>
              {/* ปุ่มปิด × */}
              <button type="button" className="toast-x" aria-label="ปิดข้อความ" onClick={() => dismiss(t.id)}>×</button>
            </div>
          ))}
        </div>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  )
}
