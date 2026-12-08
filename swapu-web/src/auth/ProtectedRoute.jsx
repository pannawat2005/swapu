// ============================================================================
// ไฟล์: swapu-web/src/auth/ProtectedRoute.jsx
// หน้าที่: "ประตู" กั้นหน้าที่ต้องล็อกอิน — ยังไม่ล็อกอินจะถูกส่งไปหน้า /login
// ใช้ที่หน้า: ครอบทุกหน้าในตลาด (ยกเว้น /login, /admin/login, /info/*) กำหนดใน App.jsx
// ============================================================================
import { Navigate, Outlet, useLocation } from 'react-router-dom' // เครื่องมือเปลี่ยนหน้า / แสดงหน้าลูก / อ่าน URL ปัจจุบัน
import { useAuth } from './authContext' // hook ดึงสถานะล็อกอิน

export default function ProtectedRoute() {
  const { user, loading } = useAuth() // ผู้ใช้ปัจจุบัน และสถานะกำลังตรวจ token
  const location = useLocation() // หน้าที่ผู้ใช้พยายามเข้า (จำไว้เพื่อพากลับหลังล็อกอิน)

  if (loading) return <div className="splash">กำลังตรวจสอบ…</div> // ระหว่างตรวจ token แสดงข้อความรอ
  if (!user) return <Navigate to="/login" replace state={{ from: location }} /> // ไม่ได้ล็อกอิน: ไปหน้า login

  return <Outlet /> // ล็อกอินแล้ว: แสดงหน้าที่ขอตามปกติ
}
