// ============================================================================
// ไฟล์: swapu-web/src/components/InfoShell.jsx
// หน้าที่: โครงหน้า (หัว + ท้าย) ของหน้าข้อมูลสาธารณะ ที่เปิดได้แม้ยังไม่ล็อกอิน
// ใช้ที่หน้า: /info/help, /info/terms, /info/contact (เนื้อหาอยู่ที่ pages/InfoPage.jsx)
// ============================================================================
import { Link, Outlet } from 'react-router-dom' // ลิงก์ และจุดแสดงหน้าลูก
import { useAuth } from '../auth/authContext' // สถานะล็อกอิน
import Footer from './Footer' // แถบท้ายเว็บ
import Layout from './Layout' // โครงหน้าปกติ (มีเมนูเต็ม) สำหรับคนที่ล็อกอินแล้ว
import { Mark } from './Brand' // โลโก้
import ThemeToggle from './ThemeToggle' // ปุ่มสลับธีม

// หน้าข้อมูลสาธารณะ (ช่วยเหลือ/กฎ/ติดต่อ): ล็อกอินแล้วใช้เลย์เอาต์ปกติ ยังไม่ล็อกอินใช้หัวเรียบๆ + ลิงก์ไปเข้าสู่ระบบ
// (หน้า login ลิงก์ไปกฎการใช้งาน ผู้ใช้ยังไม่ได้ล็อกอินจึงต้องเปิดได้)
export default function InfoShell() {
  const { user, loading } = useAuth() // ผู้ใช้ปัจจุบัน + กำลังตรวจ token หรือไม่

  if (loading) return <div className="splash">กำลังตรวจสอบ…</div> // ยังตรวจ token อยู่
  if (user) return <Layout /> // ล็อกอินแล้ว: ใช้โครงหน้าปกติ

  return (
    // ยังไม่ล็อกอิน: โครงหน้าแบบเรียบ
    <div className="shell">
      {/* แถบหัวเว็บ */}
      <header className="nav">
        {/* กล่องเนื้อหาในแถบหัว */}
        <div className="nav-inner">
          {/* โลโก้ กดแล้วไปหน้าเข้าสู่ระบบ */}
          <Link to="/login" className="brand" aria-label="SwapU เข้าสู่ระบบ">
            {/* รูปโลโก้ */}
            <Mark className="brand-mark" />
            {/* ชื่อเว็บ */}
            <span>SwapU</span>
          </Link>
          {/* ด้านขวาของแถบหัว */}
          <div className="nav-user">
            {/* ปุ่มสลับธีม */}
            <ThemeToggle />
            {/* ปุ่มไปหน้าเข้าสู่ระบบ */}
            <Link to="/login" className="btn btn-primary">เข้าสู่ระบบ</Link>
          </div>
        </div>
      </header>
      {/* พื้นที่เนื้อหาหลัก */}
      <main className="page">
        {/* แสดงเนื้อหาหน้า InfoPage ตรงนี้ */}
        <Outlet />
      </main>
      {/* แถบท้ายเว็บ */}
      <Footer />
    </div>
  )
}
