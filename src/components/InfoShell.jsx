import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import Footer from './Footer'
import Layout from './Layout'
import { Mark } from './Brand'
import ThemeToggle from './ThemeToggle'

// หน้าข้อมูลสาธารณะ (ช่วยเหลือ/กฎ/ติดต่อ): ล็อกอินแล้วใช้เลย์เอาต์ปกติ ยังไม่ล็อกอินใช้หัวเรียบๆ + ลิงก์ไปเข้าสู่ระบบ
// (หน้า login ลิงก์ไปกฎการใช้งาน ผู้ใช้ยังไม่ได้ล็อกอินจึงต้องเปิดได้)
export default function InfoShell() {
  const { user, loading } = useAuth()

  if (loading) return <div className="splash">กำลังตรวจสอบ…</div>
  if (user) return <Layout />

  return (
    <div className="shell">
      <header className="nav">
        <div className="nav-inner">
          <Link to="/login" className="brand" aria-label="SwapU เข้าสู่ระบบ">
            <Mark className="brand-mark" />
            <span>SwapU</span>
          </Link>
          <div className="nav-user">
            <ThemeToggle />
            <Link to="/login" className="btn btn-primary">เข้าสู่ระบบ</Link>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
