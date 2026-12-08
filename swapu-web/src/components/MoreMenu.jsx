// ============================================================================
// ไฟล์: swapu-web/src/components/MoreMenu.jsx
// หน้าที่: ปุ่ม "⋯" เปิดเมนูคำสั่งรอง (เช่น ลบ, ระงับ) แยกปุ่มอันตรายออกจากปุ่มปกติ กันกดพลาด
// ใช้ที่หน้า: /my-products และหน้าแอดมินแทบทุกหน้า (/admin/users, /admin/products, /admin/categories ฯลฯ)
// ============================================================================
import { useEffect, useId, useRef, useState } from 'react' // hook ของ React

/**
 * ปุ่ม ⋯ เปิดเมนูคำสั่งรอง (เช่น "ลบ") เพื่อไม่ให้ปุ่มอันตรายวางเรียงกับปุ่มอื่นจนกดพลาด
 * รูปแบบ menu button: Esc ปิด, ลูกศรขึ้น/ลงเลื่อน, คลิกนอกเมนูปิด, Tab ออกจากเมนูปิด
 * items: [{ label, onSelect, danger?, disabled? }]
 */
export default function MoreMenu({ label, items, disabled = false, className = '' }) {
  const [open, setOpen] = useState(false) // เมนูเปิดอยู่หรือไม่
  const [pos, setPos] = useState(null) // ตำแหน่งเมนูแบบ fixed (ไม่ถูกตัดโดยตารางที่เลื่อนแนวนอนได้)
  const wrap = useRef(null) // อ้างอิงกล่องครอบ (เช็คคลิกข้างนอก)
  const button = useRef(null) // อ้างอิงปุ่ม ⋯ (หาตำแหน่ง/คืนโฟกัส)
  const itemRefs = useRef([]) // อ้างอิงปุ่มในเมนู (เลื่อนด้วยลูกศร)
  const menuId = useId() // id ไม่ซ้ำของเมนู
  const usable = items.filter(Boolean) // ตัดรายการที่เป็น null/false ออก (ส่งแบบมีเงื่อนไขได้)

  // ตอนเมนูเปิด
  useEffect(() => {
    if (!open) return
    itemRefs.current.find((el) => el?.isConnected && !el.disabled)?.focus() // โฟกัสรายการแรกที่กดได้
    // คลิกนอกเมนู: ปิด
    const onDoc = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false)
    }
    const onMove = () => setOpen(false) // เลื่อนหน้า/ย่อขยายจอ ปิดเมนู (ตำแหน่งคงที่จะไม่ตรงปุ่มแล้ว)
    document.addEventListener('pointerdown', onDoc) // ฟังการคลิก
    window.addEventListener('resize', onMove) // ฟังการย่อขยายจอ
    window.addEventListener('scroll', onMove, true) // ฟังการเลื่อน (ทุกกล่องที่เลื่อนได้)
    return () => {
      // เลิกฟังทั้งหมดเมื่อปิด
      document.removeEventListener('pointerdown', onDoc)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open])

  // กดปุ่ม ⋯
  function toggle() {
    if (open) return setOpen(false) // เปิดอยู่: ปิด
    const r = button.current.getBoundingClientRect() // ตำแหน่งปุ่มบนจอ
    const below = window.innerHeight - r.bottom // พื้นที่ว่างใต้ปุ่ม
    const est = 52 * usable.length + 16 // ความสูงเมนูโดยประมาณ ถ้าด้านล่างไม่พอให้เปิดขึ้นด้านบน
    // คำนวณตำแหน่งเมนู (ชิดขวาปุ่ม, เปิดลงล่างหรือขึ้นบน)
    setPos({
      right: Math.max(8, window.innerWidth - r.right),
      ...(below < est && r.top > est ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    })
    setOpen(true) // เปิดเมนู
  }

  // ปิดเมนู (คืนโฟกัสไปที่ปุ่ม ⋯ ถ้า focusButton = true)
  function close(focusButton = true) {
    setOpen(false)
    if (focusButton) button.current?.focus()
  }

  // กดคีย์บอร์ดในเมนู
  function onMenuKey(e) {
    const els = itemRefs.current.filter((el) => el?.isConnected && !el.disabled) // รายการที่กดได้
    const i = els.indexOf(document.activeElement) // รายการที่โฟกัสอยู่
    if (e.key === 'Escape') {
      // Esc: ปิดเมนู
      e.preventDefault()
      close()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      // ลูกศรลง/ขึ้น: เลื่อนโฟกัส (วนรอบ)
      e.preventDefault()
      els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus()
    } else if (e.key === 'Tab') {
      // Tab: ออกจากเมนูแล้วปิด
      setOpen(false)
    }
  }

  if (usable.length === 0) return null // ไม่มีรายการ: ไม่ต้องแสดงปุ่ม

  return (
    // กล่องครอบ
    <div className={`more${className ? ` ${className}` : ''}`} ref={wrap}>
      {/* ปุ่ม ⋯ */}
      <button
        ref={button} // อ้างอิงปุ่ม
        type="button" // ไม่ใช่ submit
        className="btn btn-outline more-btn" // class CSS
        aria-label={label} // คำอธิบาย
        title={label} // ข้อความตอนชี้
        aria-haspopup="menu" // บอกว่ามีเมนู
        aria-expanded={open} // เปิดอยู่หรือไม่
        aria-controls={open ? menuId : undefined} // ผูกกับเมนู
        disabled={disabled} // ปิดใช้งาน
        onClick={toggle} // กดแล้วเปิด/ปิด
      >
        {/* ไอคอนจุดสามจุด */}
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
      {/* ตัวเมนู (แสดงเมื่อเปิด) */}
      {open && (
        <ul id={menuId} className="more-menu" role="menu" aria-label={label} style={pos || undefined} onKeyDown={onMenuKey}>
          {/* วนสร้างรายการ */}
          {usable.map((item, i) => (
            <li key={item.label} role="none">
              <button
                ref={(el) => (itemRefs.current[i] = el)} // เก็บอ้างอิงปุ่ม
                type="button" // ไม่ใช่ submit
                role="menuitem" // เป็นรายการเมนู
                tabIndex={-1} // ไม่ให้ Tab เข้ามา (ใช้ลูกศรแทน)
                disabled={item.disabled} // ปิดใช้งานรายการนี้
                className={item.danger ? 'is-danger' : undefined} // รายการอันตราย = สีแดง
                onClick={() => {
                  close(false) // ปิดเมนู
                  item.onSelect() // ทำคำสั่งของรายการ
                }}
              >
                {/* ข้อความรายการ */}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
