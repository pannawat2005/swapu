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

export const dateText = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
