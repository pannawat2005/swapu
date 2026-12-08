// ============================================================================
// ไฟล์: swapu-web/src/rental.js
// หน้าที่: ชื่อสถานะและปุ่มของ "การเช่า" ที่ใช้ร่วมกัน (หน้า /rentals และการ์ดการเช่าในห้องแชท)
// ใช้ที่: pages/RentalsPage.jsx, components/RentalChatCard.jsx
// ============================================================================

// ชื่อและสีของสถานะการเช่า (badge-*) และข้อความสั้นที่ใช้บนการ์ดในแชท (chat)
export const RENTAL_STATUS = {
  pending: { label: 'รอเจ้าของตอบรับ', badge: 'badge-warn', chat: 'กำลังทำรายการ · รอเจ้าของตอบรับ' },
  approved: { label: 'เจ้าของรับแล้ว', badge: 'badge-ok', chat: 'กำลังทำรายการ · นัดรับของกันในแชท' },
  picked_up: { label: 'กำลังเช่าอยู่', badge: 'badge-info', chat: 'กำลังเช่าอยู่' },
  returned: { label: 'คืนของแล้ว', badge: 'badge-muted', chat: 'เสร็จสิ้น · ให้คะแนนกันได้' },
  rejected: { label: 'ถูกปฏิเสธ', badge: 'badge-muted', chat: 'ถูกปฏิเสธ' },
  cancelled: { label: 'ยกเลิกแล้ว', badge: 'badge-muted', chat: 'ยกเลิกแล้ว' },
}

// ปุ่มคำสั่ง (เซิร์ฟเวอร์บอกว่าแต่ละรายการกดอะไรได้ใน rental.actions) + กล่องยืนยันของคำสั่งอันตราย
export const RENTAL_ACTIONS = {
  approve: { label: 'รับคำขอ', primary: true }, // เจ้าของรับคำขอ
  reject: { label: 'ปฏิเสธ', danger: true, confirm: { title: 'ปฏิเสธคำขอเช่านี้?', message: 'ผู้ขอเช่าจะได้รับแจ้งว่าคำขอถูกปฏิเสธ', confirmLabel: 'ปฏิเสธคำขอ' } }, // เจ้าของปฏิเสธ
  cancel: { label: 'ยกเลิก', danger: true, confirm: { title: 'ยกเลิกรายการเช่านี้?', message: 'อีกฝ่ายจะได้รับแจ้งว่ารายการถูกยกเลิก', confirmLabel: 'ยกเลิกรายการ', cancelLabel: 'ไม่ยกเลิก' } }, // ยกเลิก
  pickup: { label: 'ส่งมอบของแล้ว', primary: true }, // เจ้าของบันทึกว่าส่งของให้ผู้เช่าแล้ว
  return: { label: 'ได้ของคืนแล้ว', primary: true }, // เจ้าของบันทึกว่าได้ของคืนแล้ว
}

// class ของปุ่มตามชนิด
export const actionClass = (meta) => `btn ${meta.primary ? 'btn-primary' : meta.danger ? 'btn-danger' : 'btn-outline'}`
