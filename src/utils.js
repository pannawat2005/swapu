export const TYPE_LABEL = { sale: 'ขาย', rent: 'ให้เช่า' }

export const baht = (n) => (n === null || n === undefined ? '-' : `฿${Number(n).toLocaleString('th-TH')}`)

export function priceText(product) {
  return product.type === 'rent' ? `${baht(product.rent_price_per_day)} / วัน` : baht(product.price)
}

export function statusLabel(product) {
  if (product.status === 'available') return 'ว่าง'
  if (product.status === 'pending') return 'กำลังทำรายการ'
  return product.type === 'rent' ? 'ปล่อยเช่าแล้ว' : 'ขายแล้ว'
}

// 'YYYY-MM-DD' -> '14 ต.ค. 2569' (แยกส่วนเองเพื่อไม่ให้ timezone ทำให้วันเลื่อน)
export function thaiDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
}

// ป้ายคั่นวันในแชท: วันนี้ / เมื่อวาน / วันที่
export function dayLabel(iso) {
  const d = new Date(iso)
  const key = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (key(d) === key(today)) return 'วันนี้'
  if (key(d) === key(yesterday)) return 'เมื่อวาน'
  return dateText(iso)
}

export const dayKey = (iso) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

// สั่งให้ Layout ดึง /my/summary ใหม่ทันที (ตัวเลขบนกระดิ่ง/แชท/การเช่า) หลังทำอะไรที่เปลี่ยนตัวเลขนั้น
export const SUMMARY_EVENT = 'swapu:summary-refresh'
export const refreshSummary = () => window.dispatchEvent(new Event(SUMMARY_EVENT))

// ชื่อที่ยังเป็นรหัสนักศึกษาดิบ (ยังไม่ได้ตั้งชื่อ) ย่อให้อ่านง่าย: 's6806021410370' -> 'นักศึกษา s68…0370'
export function displayName(name) {
  return /^s\d{13}$/i.test(name || '') ? `นักศึกษา ${name.slice(0, 3)}…${name.slice(-4)}` : name
}

// วันนี้ตามเวลาไทยเป็น 'YYYY-MM-DD' (เทียบกับ start_date/end_date ของการเช่าแบบสตริงได้ตรงๆ)
export const bangkokToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })

// วันที่แบบสั้นสำหรับตาราง: '12 ต.ค. 69' (ปี พ.ศ. 2 หลัก)
export const shortThaiDate = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { year: '2-digit', month: 'short', day: 'numeric' })

export const dateText = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })

// สถานะออเดอร์ซื้อเครดิต (หน้าเครดิต หน้าชำระเงิน และหน้าแอดมิน)
export const ORDER_STATUS = {
  pending: { label: 'รอชำระ / รอตรวจสอบ', badge: 'badge-warn' },
  approved: { label: 'อนุมัติแล้ว', badge: 'badge-ok' },
  rejected: { label: 'ไม่ผ่าน', badge: 'badge-danger' },
  cancelled: { label: 'ยกเลิกแล้ว', badge: 'badge-muted' },
}

// สภาพสินค้า (ค่าต้องตรงกับ App\Enums\ProductCondition ฝั่งหลังบ้าน)
export const CONDITIONS = [
  ['new', 'ใหม่ ยังไม่เคยใช้'],
  ['like_new', 'เหมือนใหม่'],
  ['good', 'สภาพดี'],
  ['fair', 'พอใช้'],
  ['worn', 'มีร่องรอยการใช้งานมาก'],
]
export const CONDITION_LABEL = Object.fromEntries(CONDITIONS)
