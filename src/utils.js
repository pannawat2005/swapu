// ============================================================================
// ไฟล์: swapu-web/src/utils.js
// หน้าที่: ฟังก์ชันช่วยและค่าคงที่ที่ใช้ร่วมกันทั้งเว็บ — จัดรูปแบบเงิน/วันที่, ชื่อสถานะประกาศ, สีป้าย,
//         สถานะออเดอร์เครดิต, สภาพสินค้า, คำนวณเปอร์เซ็นต์ ฯลฯ
// ใช้ที่หน้า: เกือบทุกหน้า
// ============================================================================
export const TYPE_LABEL = { sale: 'ขาย', rent: 'ให้เช่า' } // ชื่อประเภทสินค้าภาษาไทย

// จัดรูปแบบเงินบาท: 1500 -> '฿1,500' (ไม่มีค่า -> '-')
export const baht = (n) => (n === null || n === undefined ? '-' : `฿${Number(n).toLocaleString('th-TH')}`)

// ข้อความราคาของสินค้า: เช่า = '฿50 / วัน', ขาย = '฿1,500'
export function priceText(product) {
  return product.type === 'rent' ? `${baht(product.rent_price_per_day)} / วัน` : baht(product.price)
}

// ---------- สถานะประกาศ: ที่เดียวที่กำหนดชื่อและสีของทุกสถานะ (ทั้งหน้าผู้ใช้และแอดมิน) ----------
// tone ใช้กับ <Badge tone> / BADGE_CLASS: success เขียว, warning เหลือง, danger แดง, neutral เทา, info ม่วง
// "closed" ของสินค้าขายเรียกว่า "ขายแล้ว" ของให้เช่าเรียกว่า "ปล่อยเช่าแล้ว" ในตัวกรองที่รวมทั้งสองแบบใช้ label ของ closed
export const STATUS_LABELS = {
  available: { label: 'ว่าง', tone: 'success' }, // พร้อมขาย/เช่า
  pending: { label: 'กำลังทำรายการ', tone: 'warning' }, // กำลังตกลงกัน
  closed: { label: 'ขายแล้ว / ปล่อยเช่าแล้ว', sale: 'ขายแล้ว', rent: 'ปล่อยเช่าแล้ว', tone: 'neutral' }, // ปิดการขาย
  expired: { label: 'หมดอายุ', tone: 'danger' }, // เกิน 30 วัน ต้องต่ออายุ
  deleted: { label: 'ถูกลบแล้ว', tone: 'danger' }, // ถูกลบ (soft delete)
}

// สถานะที่แสดงจริงของประกาศหนึ่งชิ้น: ถูกลบ > ปิด > หมดอายุ > สถานะในฐานข้อมูล
// รับได้ทั้ง product.expired (API ผู้ใช้) และ product.is_expired (API แอดมิน)
export function productStatus(product) {
  let key = product.status // เริ่มจากสถานะในฐานข้อมูล
  if (product.deleted_at) key = 'deleted' // ถูกลบแล้ว
  else if (product.status !== 'closed' && (product.expired || product.is_expired)) key = 'expired' // หมดอายุ (ยกเว้นที่ปิดไปแล้ว)
  const s = STATUS_LABELS[key] || STATUS_LABELS.available // หาข้อมูลสถานะ (ไม่รู้จักถือว่าว่าง)
  const label = key === 'closed' ? (product.type === 'rent' ? s.rent : s.sale) : s.label // closed แยกชื่อตามประเภท
  return { key, label, tone: s.tone } // คืนรหัส ชื่อ และสี
}

export const statusLabel = (product) => productStatus(product).label // เอาเฉพาะชื่อสถานะ

// คลาส CSS ของ badge แต่ละ tone (สีอยู่ใน ui-kit.css ใช้ตัวแปรจาก colors.css)
export const BADGE_CLASS = {
  success: 'badge-ok', // เขียว
  warning: 'badge-warn', // เหลือง
  danger: 'badge-danger', // แดง
  neutral: 'badge-muted', // เทา
  info: 'badge-info', // ม่วง
}

// 'YYYY-MM-DD' -> '14 ต.ค. 2569' (แยกส่วนเองเพื่อไม่ให้ timezone ทำให้วันเลื่อน)
export function thaiDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number) // แยก ปี เดือน วัน
  return new Date(y, m - 1, d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' }) // สร้างวันที่แบบเวลาท้องถิ่นแล้วแปลงเป็นไทย
}

// ป้ายคั่นวันในแชท: วันนี้ / เมื่อวาน / วันที่
export function dayLabel(iso) {
  const d = new Date(iso) // วันที่ของข้อความ
  const key = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` // รหัสวันไว้เทียบ
  const today = new Date() // วันนี้
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1) // เมื่อวาน
  if (key(d) === key(today)) return 'วันนี้'
  if (key(d) === key(yesterday)) return 'เมื่อวาน'
  return dateText(iso) // วันอื่นแสดงวันที่
}

// รหัสวันของเวลา (ไว้จัดกลุ่มข้อความตามวันในแชท)
export const dayKey = (iso) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

// สั่งให้ Layout ดึง /my/summary ใหม่ทันที (ตัวเลขบนกระดิ่ง/แชท/การเช่า) หลังทำอะไรที่เปลี่ยนตัวเลขนั้น
export const SUMMARY_EVENT = 'swapu:summary-refresh' // ชื่อ event
export const refreshSummary = () => window.dispatchEvent(new Event(SUMMARY_EVENT)) // ยิง event ให้ Layout รับ

// ชื่อที่ยังเป็นรหัสนักศึกษา (ข้อมูลเก่าที่ยังไม่ได้แปลง) แสดงแค่ปีที่เข้า: 's6806021410370' -> 'นักศึกษา ปี 68'
export function displayName(name) {
  return /^s\d{2}(\d{7}|x{7})\d{4}$/i.test(name || '') ? `นักศึกษา ปี ${name.slice(1, 3)}` : name
}

// ชื่อเริ่มต้นที่ระบบตั้งให้ ('นักศึกษา ปี 68 · K7Q2' หรือรหัสนักศึกษาของข้อมูลเก่า) = ยังไม่ได้ตั้งชื่อเอง
export const isDefaultName = (name) => /^นักศึกษา ปี \d{2} · [A-Z0-9]{4}$|^s\d{2}(x{7}|\d{7})\d{4}$/i.test(name || '')

// วันนี้ตามเวลาไทยเป็น 'YYYY-MM-DD' (เทียบกับ start_date/end_date ของการเช่าแบบสตริงได้ตรงๆ)
export const bangkokToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })

// วันที่แบบสั้นสำหรับตาราง: '12 ต.ค. 69' (ปี พ.ศ. 2 หลัก)
export const shortThaiDate = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { year: '2-digit', month: 'short', day: 'numeric' })

// วันที่แบบไทย: '12 ต.ค. 2569'
export const dateText = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })

// สถานะออเดอร์ซื้อเครดิต (หน้าเครดิต หน้าชำระเงิน และหน้าแอดมิน)
export const ORDER_STATUS = {
  pending: { label: 'รอชำระ / รอตรวจสอบ', badge: BADGE_CLASS.warning }, // รอโอน หรือรอแอดมินตรวจสลิป
  approved: { label: 'อนุมัติแล้ว', badge: BADGE_CLASS.success }, // ได้เครดิตแล้ว
  rejected: { label: 'ไม่ผ่าน', badge: BADGE_CLASS.danger }, // แอดมินปฏิเสธ
  cancelled: { label: 'ยกเลิกแล้ว', badge: BADGE_CLASS.neutral }, // ผู้ใช้ยกเลิก
}

// สภาพสินค้า (ค่าต้องตรงกับ App\Enums\ProductCondition ฝั่งหลังบ้าน)
// มือ 1 = new, มือ 2 = ระดับสภาพที่เหลือ (ใช้ในฟอร์มลงขาย: เลือกมือ 1/มือ 2 ก่อน แล้วมือ 2 เลือกระดับสภาพต่อ)
export const USED_CONDITIONS = [
  ['like_new', 'เหมือนใหม่'],
  ['good', 'สภาพดี'],
  ['fair', 'พอใช้'],
  ['worn', 'มีร่องรอยการใช้งานมาก'],
]
export const CONDITIONS = [
  ['new', 'มือ 1 · ของใหม่ ยังไม่เคยใช้'],
  ...USED_CONDITIONS.map(([value, label]) => [value, `มือ 2 · ${label}`]),
]
export const CONDITION_LABEL = Object.fromEntries(CONDITIONS) // แปลงเป็น { new: 'มือ 1 · ...', ... } ไว้ค้นหาเร็ว

// เปอร์เซ็นต์ที่รวมได้ 100 พอดี (largest remainder): ปัดลงทุกตัว แล้วแจกส่วนที่ขาดให้ตัวที่เศษมากสุดก่อน
export function percentages(values) {
  const total = values.reduce((a, b) => a + b, 0) // ผลรวม
  if (!total) return values.map(() => 0) // ผลรวม 0: ทุกตัวเป็น 0%
  const raw = values.map((v) => (v / total) * 100) // เปอร์เซ็นต์จริง (มีทศนิยม)
  const floors = raw.map(Math.floor) // ปัดลงทุกตัว
  let left = 100 - floors.reduce((a, b) => a + b, 0) // ยังขาดอีกกี่ % ให้ครบ 100
  raw
    .map((r, i) => ({ i, rem: r - floors[i] })) // คำนวณเศษของแต่ละตัว
    .sort((a, b) => b.rem - a.rem) // เรียงเศษมากไปน้อย
    .forEach(({ i }) => {
      // แจกทีละ 1% ให้ตัวที่เศษมากก่อน จนครบ
      if (left > 0) {
        floors[i] += 1
        left -= 1
      }
    })
  return floors // เปอร์เซ็นต์ที่รวมได้ 100
}
