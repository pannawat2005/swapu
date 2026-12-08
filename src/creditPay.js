// ============================================================================
// ไฟล์: swapu-web/src/creditPay.js
// หน้าที่: ค่าคงที่และฟังก์ชันช่วยของขั้นตอนซื้อเครดิต (ชนิดไฟล์สลิป, ขนาดสูงสุด, รูปแบบวันที่)
// ใช้ที่หน้า: /credits และ /credits/orders/:id (CreditsPage, CreditOrderPage, components/CreditPay.jsx)
// ============================================================================
// ค่าคงที่และตัวช่วยของ flow ซื้อเครดิต (ใช้ร่วมกันระหว่าง CreditsPage, CreditOrderPage และ components/CreditPay.jsx)

export const SLIP_TYPES = ['image/jpeg', 'image/png', 'image/webp'] // ตรงกับ mimes ใน CreditController::slip
export const SLIP_MAX_BYTES = 5 * 1024 * 1024 // ขนาดไฟล์สลิปสูงสุด 5 MB
export const QR_SIZE = 220 // ขนาดรูป QR พร้อมเพย์ (พิกเซล)

// วันที่ + เวลาแบบไทย: '23 พ.ย. 2569 19:40 น.'
export function dateTimeText(iso) {
  const d = iso instanceof Date ? iso : new Date(iso) // รับได้ทั้ง Date และข้อความ ISO
  const day = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) // วันที่แบบไทย (พ.ศ.)
  const time = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) // เวลา ชั่วโมง:นาที
  return `${day} ${time} น.` // ต่อกันเป็นข้อความเดียว
}

// เวลาที่ส่งสลิป: หลังบ้านไม่ได้เก็บแยก จึงจำไว้ในแท็บนี้หลังส่งสำเร็จ (หายเมื่อปิดแท็บ)
const sentKey = (id) => `swapu_slip_sent_${id}` // ชื่อช่องเก็บใน sessionStorage ของแต่ละออเดอร์
// จำเวลาที่ส่งสลิปของออเดอร์ id
export function rememberSlipSent(id, when = new Date()) {
  try {
    sessionStorage.setItem(sentKey(id), when.toISOString()) // บันทึกเวลาเป็นข้อความ ISO
  } catch {
    // ไม่มี storage ก็แค่ไม่แสดงเวลาที่ส่ง
  }
}
// อ่านเวลาที่ส่งสลิปของออเดอร์ id (ไม่มีคืน null)
export function slipSentAt(id) {
  try {
    return sessionStorage.getItem(sentKey(id)) // อ่านค่าที่จำไว้
  } catch {
    return null // เบราว์เซอร์ปิด storage: ถือว่าไม่มีข้อมูล
  }
}
