// ============================================================================
// ไฟล์: swapu-web/src/components/Dropdown.jsx
// หน้าที่: ปุ่ม "⋯" ที่กดแล้วเปิดเมนูตัวเลือกเล็กๆ (ปิดเมื่อคลิกข้างนอกหรือกด Esc)
// ใช้ที่หน้า: หน้าที่มีเมนูตัวเลือกเพิ่มเติม เช่น หน้าแชท / โปรไฟล์ผู้ใช้
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React

// ปุ่ม ⋯ เปิดเมนูตัวเลือก: คลิกนอกเมนูหรือกด Esc เพื่อปิด children เป็นฟังก์ชันรับ close()
export default function Dropdown({ label, children }) {
  const [open, setOpen] = useState(false) // เมนูเปิดอยู่หรือไม่
  const boxRef = useRef(null) // อ้างอิงกล่องเมนู ไว้เช็คว่าคลิกข้างในหรือข้างนอก

  useEffect(() => {
    if (!open) return // เมนูปิดอยู่ ไม่ต้องฟังเหตุการณ์
    // คลิกเมาส์: ถ้าคลิกนอกกล่องให้ปิดเมนู
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    // กดคีย์บอร์ด: Esc ปิดเมนู
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown) // เริ่มฟังการคลิกทั้งหน้า
    document.addEventListener('keydown', onKey) // เริ่มฟังการกดคีย์
    return () => {
      document.removeEventListener('mousedown', onDown) // เลิกฟังเมื่อเมนูปิด
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    // กล่องครอบปุ่มและเมนู
    <div className="user-menu" ref={boxRef}>
      {/* ปุ่ม ⋯ กดสลับเปิด/ปิดเมนู */}
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((v) => !v)}>
        {/* ไอคอนจุดสามจุด */}
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
      </button>
      {/* เมื่อเปิด: แสดงรายการเมนู (children เป็นฟังก์ชันรับตัวปิดเมนู) */}
      {open && <div className="menu-pop" role="menu">{children(() => setOpen(false))}</div>}
    </div>
  )
}
