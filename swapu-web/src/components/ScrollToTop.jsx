// ============================================================================
// ไฟล์: swapu-web/src/components/ScrollToTop.jsx
// หน้าที่: เปลี่ยนหน้าแล้วเลื่อนจอกลับขึ้นบนสุดอัตโนมัติ
// ใช้ที่หน้า: ทุกหน้า (วางไว้ใน App.jsx)
// ============================================================================
import { useEffect } from 'react' // hook สั่งงานหลังวาดจอ
import { useLocation } from 'react-router-dom' // อ่าน URL ปัจจุบัน

// เปลี่ยนหน้า (path) แล้วเลื่อนกลับขึ้นบนสุด ใช้ทั้งเว็บ
// เปลี่ยนแค่ query (?page=, ตัวกรอง) ไม่เลื่อน เพื่อไม่ให้กระโดดตอนกรองรายการ; ลิงก์ที่มี #anchor ปล่อยให้เบราว์เซอร์จัดการ
export default function ScrollToTop() {
  const { pathname, hash } = useLocation() // pathname = เส้นทาง เช่น /products/5, hash = ส่วน #...
  useEffect(() => {
    if (hash) return // มี #anchor ไม่ต้องเลื่อน
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' }) // เลื่อนไปบนสุดทันที
  }, [pathname, hash]) // ทำใหม่ทุกครั้งที่ path หรือ hash เปลี่ยน
  return null // คอมโพเนนต์นี้ไม่แสดงอะไรบนจอ
}
