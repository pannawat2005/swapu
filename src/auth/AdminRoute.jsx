import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './authContext'

// หน้าแอดมิน: คนที่ไม่ใช่แอดมินถูกพากลับหน้าตลาด (เซิร์ฟเวอร์ตรวจสิทธิ์ซ้ำทุก API อยู่แล้ว)
export default function AdminRoute() {
  const { user } = useAuth()

  return user.role === 'admin' ? <Outlet /> : <Navigate to="/" replace state={{ notice: 'หน้านี้สำหรับผู้ดูแลระบบเท่านั้น' }} />
}
