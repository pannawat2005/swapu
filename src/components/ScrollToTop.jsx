import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// เปลี่ยนหน้า (path) แล้วเลื่อนกลับขึ้นบนสุด ใช้ทั้งเว็บ
// เปลี่ยนแค่ query (?page=, ตัวกรอง) ไม่เลื่อน เพื่อไม่ให้กระโดดตอนกรองรายการ; ลิงก์ที่มี #anchor ปล่อยให้เบราว์เซอร์จัดการ
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}
