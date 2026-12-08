// ============================================================================
// ไฟล์: swapu-web/src/feedback.js
// หน้าที่: hook useToast() (ข้อความแจ้งเตือนสั้นมุมจอ) และ useConfirm() (กล่องถามยืนยัน)
// ใช้ที่หน้า: แทบทุกหน้าที่มีปุ่มบันทึก/ลบ (ตัวแสดงผลจริงอยู่ที่ components/FeedbackProvider.jsx)
// ============================================================================
import { createContext, useContext } from 'react' // เครื่องมือสร้าง/อ่าน Context

// toast และกล่องยืนยันกลางของทั้งเว็บ (ตัว provider อยู่ใน components/FeedbackProvider.jsx)

export const ToastContext = createContext(null) // Context ของ toast
export const ConfirmContext = createContext(null) // Context ของกล่องยืนยัน

/**
 * แสดงข้อความสั้นมุมขวาล่าง หายเองใน 3 วินาที
 *   const toast = useToast(); toast('บันทึกแล้ว') หรือ toast('ลบไม่สำเร็จ', 'error')
 */
export function useToast() {
  const show = useContext(ToastContext) // ดึงฟังก์ชันแสดง toast
  if (!show) throw new Error('useToast ต้องอยู่ใน <FeedbackProvider>') // ลืมครอบ Provider
  return show // คืนฟังก์ชัน toast(ข้อความ, ชนิด)
}

/**
 * เปิดกล่องยืนยันของเว็บแทน window.confirm คืน Promise:
 *   - กดยกเลิก / Esc → false
 *   - กดยืนยัน → true หรือ { reason } ถ้าขอเหตุผล
 *
 *   const confirm = useConfirm()
 *   const ok = await confirm({ title, message, confirmLabel: 'ลบ', danger: true })
 *   const res = await confirm({ ..., reason: { label: 'เหตุผล', placeholder: '...' } })  // บังคับกรอก
 */
export function useConfirm() {
  const open = useContext(ConfirmContext) // ดึงฟังก์ชันเปิดกล่องยืนยัน
  if (!open) throw new Error('useConfirm ต้องอยู่ใน <FeedbackProvider>') // ลืมครอบ Provider
  return open // คืนฟังก์ชัน confirm({...})
}
