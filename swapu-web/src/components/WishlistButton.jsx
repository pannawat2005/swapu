// ============================================================================
// ไฟล์: swapu-web/src/components/WishlistButton.jsx
// หน้าที่: ปุ่มหัวใจ "บันทึกสินค้าไว้ดูทีหลัง" (wishlist)
// ใช้ที่หน้า: การ์ดสินค้าในหน้าแรก, หน้ารายละเอียดสินค้า, หน้า /wishlist
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import api from '../api' // ตัวยิง HTTP

// ปุ่มหัวใจ บันทึก/เอาออกจากรายการที่สนใจ (เปลี่ยนสีทันที ถ้าเซิร์ฟเวอร์ปฏิเสธจะย้อนกลับ)
export default function WishlistButton({ productId, initial, className = '', withLabel = false, onChange }) {
  const [on, setOn] = useState(Boolean(initial)) // true = บันทึกไว้แล้ว (หัวใจสีแดง)
  const [busy, setBusy] = useState(false) // กำลังส่งคำขออยู่ (กันกดรัว)

  // กดปุ่มหัวใจ
  async function toggle(e) {
    // ปุ่มนี้วางบนการ์ดที่เป็นลิงก์ ต้องไม่ให้คลิกทะลุไปเปิดหน้าสินค้า
    e.preventDefault() // ไม่ให้ลิงก์ทำงาน
    e.stopPropagation() // ไม่ให้คลิกส่งต่อไปยังการ์ด
    if (busy) return // ยังส่งคำขอก่อนหน้าไม่เสร็จ
    const next = !on // สถานะใหม่ที่ต้องการ
    setOn(next) // เปลี่ยนสีทันที (ไม่ต้องรอเซิร์ฟเวอร์)
    setBusy(true) // เริ่มส่ง
    try {
      if (next) await api.put(`/products/${productId}/wishlist`) // บันทึก: PUT /api/products/{id}/wishlist
      else await api.delete(`/products/${productId}/wishlist`) // เอาออก: DELETE /api/products/{id}/wishlist
      onChange?.(next) // แจ้งหน้าที่เรียกใช้ (ถ้ามี)
    } catch {
      setOn(!next) // เซิร์ฟเวอร์ปฏิเสธ: ย้อนสีกลับ
    } finally {
      setBusy(false) // เสร็จแล้ว
    }
  }

  return (
    // ปุ่มหัวใจ
    <button
      type="button" // ไม่ใช่ปุ่ม submit
      className={`heart ${on ? 'is-on' : ''} ${className}`} // is-on = หัวใจสีแดง
      aria-pressed={on} // บอกโปรแกรมอ่านจอว่ากดอยู่หรือไม่
      aria-label={on ? 'เอาออกจากที่บันทึกไว้' : 'บันทึกสินค้านี้ไว้'} // คำอธิบายปุ่ม
      onClick={toggle} // กดแล้วสลับ
    >
      {/* รูปหัวใจ */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {/* เส้นรูปหัวใจ */}
        <path d="M12 21s-7.5-4.6-9.7-9.3C.8 8.4 2.6 5 6 5c2 0 3.4 1 4 2.2h4C14.6 6 16 5 18 5c3.4 0 5.2 3.4 3.7 6.7C19.5 16.4 12 21 12 21z" />
      </svg>
      {/* ข้อความข้างหัวใจ (ใช้เมื่อ withLabel = true เช่นในหน้ารายละเอียดสินค้า) */}
      {withLabel && <span>{on ? 'บันทึกไว้แล้ว' : 'บันทึก'}</span>}
    </button>
  )
}
