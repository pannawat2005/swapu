// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminLayout.jsx
// หน้าที่: โครงหน้าแอดมิน — เมนูด้านซ้าย (มือถือเป็นลิ้นชักเลื่อนออก) + ชื่อส่วน + พื้นที่แสดงหน้าย่อย
// URL: ครอบทุกหน้า /admin, /admin/users, /admin/products, /admin/reports, /admin/categories,
//      /admin/orders, /admin/pricing, /admin/announcements, /admin/conversations/:id
// API ที่ใช้: GET /api/my/summary (ตัวเลขรายการที่รอดำเนินการบนเมนู)
// ============================================================================
import { useEffect, useState } from 'react' // hook ของ React
import { NavLink, Outlet, useLocation } from 'react-router-dom' // ลิงก์เมนู (รู้ว่าอยู่หน้าไหน), จุดแสดงหน้าย่อย, URL ปัจจุบัน
import AdminIcon from '../../components/AdminIcon' // ไอคอนเมนู
import { useApi } from '../../useApi' // hook ดึงข้อมูล

// เมนูแบ่งกลุ่ม: งานดูแลทั่วไป / เรื่องเงิน
const GROUPS = [
  {
    title: 'ทั่วไป', // ชื่อกลุ่ม
    items: [
      { to: '/admin', label: 'ภาพรวม', icon: 'overview', end: true }, // หน้าสรุป (end = ตรง /admin เท่านั้น)
      { to: '/admin/users', label: 'ผู้ใช้', icon: 'users' }, // จัดการผู้ใช้
      { to: '/admin/products', label: 'ประกาศ', icon: 'products' }, // จัดการประกาศ
      { to: '/admin/reports', label: 'รายงาน', icon: 'reports', badge: 'open_reports' }, // รายงานปัญหา (มีตัวเลขรอตรวจ)
      { to: '/admin/categories', label: 'หมวดหมู่', icon: 'categories' }, // จัดการหมวดหมู่
    ],
  },
  {
    title: 'การเงิน', // ชื่อกลุ่ม
    items: [
      { to: '/admin/orders', label: 'ออเดอร์เครดิต', icon: 'orders', badge: 'pending_orders' }, // ตรวจสลิปซื้อเครดิต (มีตัวเลขรอตรวจ)
      { to: '/admin/pricing', label: 'ราคา/แพ็กเกจ', icon: 'pricing' }, // ตั้งราคาเครดิต
      { to: '/admin/announcements', label: 'โปรโมชัน', icon: 'promo' }, // ป๊อปอัปประกาศ/โปรโมชัน
    ],
  },
]
const NAV = GROUPS.flatMap((group) => group.items) // รวมเมนูทุกกลุ่มเป็นรายการเดียว

// ชื่อส่วนปัจจุบัน (หน้าที่ไม่อยู่ในเมนู เช่น ห้องแชทที่ถูกรายงาน ใช้ชื่อกลาง)
function currentTitle(pathname) {
  const hit = NAV.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to))) // หาเมนูที่ตรงกับ URL
  if (hit) return hit.label // เจอ: ใช้ชื่อเมนู
  return pathname.startsWith('/admin/conversations') ? 'ห้องแชทที่ถูกรายงาน' : 'จัดการระบบ' // ไม่เจอ: ชื่อกลาง
}

export default function AdminLayout() {
  const location = useLocation() // URL ปัจจุบัน
  const summary = useApi('/my/summary', { keepPrevious: true }) // ตัวเลขสรุป (รายงาน/ออเดอร์ที่รอ)
  // drawer มือถือ: จำว่าเปิดไว้ที่ path ไหน เปลี่ยนหน้าแล้วปิดเองโดยไม่ต้อง setState ใน effect
  const [openAt, setOpenAt] = useState(null) // path ที่เปิดลิ้นชักไว้
  const open = openAt === location.pathname // ลิ้นชักเปิดอยู่ (เฉพาะหน้าที่เปิดไว้)
  const close = () => setOpenAt(null) // ปิดลิ้นชัก

  // ลิ้นชักเปิดอยู่: กด Esc เพื่อปิด
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenAt(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const title = currentTitle(location.pathname) // ชื่อส่วนที่อยู่ตอนนี้

  return (
    // โครงหน้าแอดมิน
    <div className="admin-shell">
      {/* ปุ่มเปิดเมนู (แสดงบนมือถือ) */}
      <button
        type="button" // ไม่ใช่ submit
        className="admin-menu-btn" // class CSS
        aria-expanded={open} // บอกว่าเมนูเปิดอยู่ไหม
        aria-controls="admin-side" // ควบคุมเมนูด้านข้าง
        onClick={() => setOpenAt(location.pathname)} // เปิดลิ้นชัก
      >
        {/* ไอคอนสามขีด */}
        <AdminIcon name="menu" />
        {/* ข้อความบนปุ่ม */}
        <span>เมนูแอดมิน · {title}</span>
      </button>

      {/* ฉากหลังมืดตอนเปิดลิ้นชัก (คลิกแล้วปิด) */}
      {open && <div className="admin-backdrop" onClick={close} aria-hidden="true" />}

      {/* เมนูด้านข้าง */}
      <aside id="admin-side" className={`admin-side${open ? ' is-open' : ''}`} aria-label="เมนูแอดมิน">
        <nav className="admin-nav" aria-label="เมนูแอดมิน">
          {/* วนแสดงแต่ละกลุ่ม */}
          {GROUPS.map((group) => (
            <div key={group.title} className="admin-nav-group" role="group" aria-labelledby={`admin-group-${group.title}`}>
              {/* ชื่อกลุ่ม */}
              <p id={`admin-group-${group.title}`} className="admin-side-title">{group.title}</p>
              {/* วนแสดงเมนูในกลุ่ม */}
              {group.items.map((item) => {
                const count = item.badge ? summary.data?.[item.badge] || 0 : 0 // ตัวเลขรอดำเนินการของเมนูนี้
                return (
                  // ลิงก์เมนู (กดแล้วปิดลิ้นชัก)
                  <NavLink key={item.to} to={item.to} end={item.end} onClick={close}>
                    {/* ไอคอน */}
                    <AdminIcon name={item.icon} />
                    {/* ชื่อเมนู */}
                    <span className="admin-nav-label">{item.label}</span>
                    {/* ตัวเลขสีแดง (มีรายการรอ) */}
                    {count > 0 && <span className="nav-badge" aria-label={`รอดำเนินการ ${count} รายการ`}>{count}</span>}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* พื้นที่เนื้อหาหลัก */}
      <section className="admin-main" aria-label={title}>
        {/* ชื่อส่วน */}
        <h1 className="page-title admin-title">{title}</h1>
        {/* แสดงหน้าย่อยของแอดมินตรงนี้ */}
        <Outlet />
      </section>
    </div>
  )
}
