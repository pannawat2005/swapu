// ============================================================================
// ไฟล์: swapu-web/src/components/ImageLightbox.jsx
// หน้าที่: ดูรูปสินค้าแบบเต็มจอ (เลื่อนซ้าย/ขวา, กด Esc ปิด)
// ใช้ที่หน้า: /products/:id (ProductDetailPage.jsx) เมื่อกดที่รูปสินค้า
// ============================================================================
import { useEffect, useRef } from 'react' // hook ของ React

// ดูรูปเต็มจอ: Esc ปิด, ลูกศรซ้าย/ขวาเปลี่ยนรูป, คลิกพื้นหลังปิด
export default function ImageLightbox({ images, index, title, onClose, onChange }) {
  const closeRef = useRef(null) // อ้างอิงปุ่มปิด (ให้โฟกัสตอนเปิด)
  const many = images.length > 1 // มีมากกว่า 1 รูปหรือไม่ (ถ้าใช่จึงมีปุ่มเลื่อน)

  // ตอนเปิด: โฟกัสปุ่มปิด และล็อกไม่ให้หน้าเว็บข้างหลังเลื่อน
  useEffect(() => {
    closeRef.current?.focus() // ย้ายโฟกัสไปปุ่มปิด (ช่วยผู้ใช้คีย์บอร์ด)
    const previous = document.body.style.overflow // จำค่าเดิมไว้
    document.body.style.overflow = 'hidden' // ห้ามเลื่อนหน้าข้างหลัง
    return () => {
      document.body.style.overflow = previous // ปิดแล้วคืนค่าเดิม
    }
  }, [])

  // ฟังปุ่มคีย์บอร์ด
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose() // Esc = ปิด
      else if (many && e.key === 'ArrowLeft') onChange((index - 1 + images.length) % images.length) // ลูกศรซ้าย = รูปก่อนหน้า (วนรอบ)
      else if (many && e.key === 'ArrowRight') onChange((index + 1) % images.length) // ลูกศรขวา = รูปถัดไป (วนรอบ)
    }
    document.addEventListener('keydown', onKey) // เริ่มฟัง
    return () => document.removeEventListener('keydown', onKey) // เลิกฟังเมื่อปิด
  }, [index, images.length, many, onClose, onChange])

  return (
    // พื้นหลังมืดเต็มจอ คลิกแล้วปิด
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={`รูปสินค้า ${title}`} onClick={onClose}>
      {/* ปุ่มปิด ✕ */}
      <button ref={closeRef} type="button" className="lightbox-close" aria-label="ปิด" onClick={onClose}>✕</button>
      {/* ปุ่มรูปก่อนหน้า (แสดงเมื่อมีหลายรูป) — stopPropagation กันคลิกทะลุไปปิด */}
      {many && (
        <button type="button" className="lightbox-nav lightbox-prev" aria-label="รูปก่อนหน้า" onClick={(e) => { e.stopPropagation(); onChange((index - 1 + images.length) % images.length) }}>‹</button>
      )}
      {/* รูปที่กำลังดู คลิกที่รูปไม่ปิด */}
      <img className="lightbox-img" src={images[index].url} alt={title} onClick={(e) => e.stopPropagation()} />
      {/* ปุ่มรูปถัดไป */}
      {many && (
        <button type="button" className="lightbox-nav lightbox-next" aria-label="รูปถัดไป" onClick={(e) => { e.stopPropagation(); onChange((index + 1) % images.length) }}>›</button>
      )}
      {/* ตัวบอกลำดับรูป เช่น 2 / 5 */}
      {many && <p className="lightbox-count" aria-live="polite">{index + 1} / {images.length}</p>}
    </div>
  )
}
