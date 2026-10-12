import { useState } from 'react'
import api from '../api'

// ปุ่มหัวใจ บันทึก/เอาออกจากรายการที่สนใจ (เปลี่ยนสีทันที ถ้าเซิร์ฟเวอร์ปฏิเสธจะย้อนกลับ)
export default function WishlistButton({ productId, initial, className = '', withLabel = false, onChange }) {
  const [on, setOn] = useState(Boolean(initial))
  const [busy, setBusy] = useState(false)

  async function toggle(e) {
    // ปุ่มนี้วางบนการ์ดที่เป็นลิงก์ ต้องไม่ให้คลิกทะลุไปเปิดหน้าสินค้า
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    const next = !on
    setOn(next)
    setBusy(true)
    try {
      if (next) await api.put(`/products/${productId}/wishlist`)
      else await api.delete(`/products/${productId}/wishlist`)
      onChange?.(next)
    } catch {
      setOn(!next)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className={`heart ${on ? 'is-on' : ''} ${className}`}
      aria-pressed={on}
      aria-label={on ? 'เอาออกจากที่บันทึกไว้' : 'บันทึกสินค้านี้ไว้'}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.7-9.3C.8 8.4 2.6 5 6 5c2 0 3.4 1 4 2.2h4C14.6 6 16 5 18 5c3.4 0 5.2 3.4 3.7 6.7C19.5 16.4 12 21 12 21z" />
      </svg>
      {withLabel && <span>{on ? 'บันทึกไว้แล้ว' : 'บันทึก'}</span>}
    </button>
  )
}
