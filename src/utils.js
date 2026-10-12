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

export const dateText = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })

// สถานะออเดอร์ซื้อเครดิต (หน้าเครดิต หน้าชำระเงิน และหน้าแอดมิน)
export const ORDER_STATUS = {
  pending: { label: 'รอชำระ / รอตรวจสอบ', badge: 'badge-rent' },
  approved: { label: 'อนุมัติแล้ว', badge: 'badge-ok' },
  rejected: { label: 'ไม่ผ่าน', badge: 'badge-danger' },
  cancelled: { label: 'ยกเลิกแล้ว', badge: 'badge-muted' },
}
