// ============================================================================
// ไฟล์: swapu-web/src/components/BuyerPicker.jsx
// หน้าที่: หน้าต่าง "ขายให้ใคร?" ตอนกดทำเครื่องหมายว่าขายแล้ว — เลือกจากคนที่ทักแชทเรื่องสินค้านี้
//         (คนที่กด "ขอซื้อ" ขึ้นก่อน) หรือเลือก "ขายนอกระบบ / ไม่ระบุผู้ซื้อ"
// ใช้ที่หน้า: /my-products (MyProductsPage.jsx) สำหรับของขาย
// API ที่ใช้: GET /api/products/{id}/buyers
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React
import { useApi } from '../useApi' // hook ดึงข้อมูล

// onPick(conversationId | null): null = ขายนอกระบบ
export default function BuyerPicker({ product, onPick, onCancel }) {
  const { data, error, loading } = useApi(`/products/${product.id}/buyers`) // คนที่ทักแชท
  const [choice, setChoice] = useState('') // ตัวเลือก: id ห้องแชท หรือ 'none'
  const boxRef = useRef(null) // อ้างอิงกล่อง
  const buyers = data?.data || [] // รายชื่อ
  const picked = choice || (buyers[0] ? String(buyers[0].conversation_id) : 'none') // ค่าเริ่มต้น = คนแรก (คนที่ขอซื้อ)

  const cancelRef = useRef(onCancel) // เก็บฟังก์ชันยกเลิกล่าสุด (กันโฟกัสกระโดดทุกครั้งที่หน้าแม่ render)
  useEffect(() => {
    cancelRef.current = onCancel
  })

  // เปิด: โฟกัสกล่อง, Esc = ยกเลิก, ล็อกการเลื่อนหน้า (ทำครั้งเดียวตอนเปิด)
  useEffect(() => {
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    boxRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') cancelRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  // กดยืนยัน
  function submit(e) {
    e.preventDefault()
    onPick(picked === 'none' ? null : Number(picked))
  }

  return (
    // ฉากหลังมืด (คลิกฉากหลัง = ยกเลิก)
    <div className="dlg-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form ref={boxRef} tabIndex={-1} className="dlg" role="dialog" aria-modal="true" aria-labelledby="buyer-pick-title" onSubmit={submit}>
        {/* หัวข้อ */}
        <h2 id="buyer-pick-title" className="dlg-title">ขาย “{product.title}” ให้ใคร?</h2>
        <p className="dlg-msg">เลือกผู้ซื้อเพื่อให้รายการขึ้นในประวัติการซื้อขายของทั้งสองฝ่าย และให้คะแนนกันได้</p>

        {/* error / กำลังโหลด */}
        {error && <p className="dlg-err" role="alert">{error}</p>}
        {loading && <p className="dlg-hint">กำลังโหลดรายชื่อ…</p>}

        {/* รายชื่อให้เลือก */}
        <fieldset className="buyer-pick">
          <legend className="sr-only">ผู้ซื้อ</legend>
          {buyers.map((b) => (
            <label key={b.conversation_id} className="check">
              <input type="radio" name="buyer" value={b.conversation_id} checked={picked === String(b.conversation_id)} onChange={(e) => setChoice(e.target.value)} />
              {b.name}{b.requested ? ' · กดขอซื้อไว้' : ''}
            </label>
          ))}
          <label className="check">
            <input type="radio" name="buyer" value="none" checked={picked === 'none'} onChange={(e) => setChoice(e.target.value)} />
            ขายนอกระบบ / ไม่ระบุผู้ซื้อ
          </label>
        </fieldset>

        {/* ปุ่ม */}
        <div className="dlg-actions">
          <button type="button" className="btn btn-outline dlg-btn" onClick={onCancel}>ยกเลิก</button>
          <button type="submit" className="btn btn-primary dlg-btn" disabled={loading}>ยืนยันขายแล้ว</button>
        </div>
      </form>
    </div>
  )
}
