import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import AdminIcon from '../../components/AdminIcon'
import { useApi } from '../../useApi'

// เมนูแบ่งกลุ่ม: งานดูแลทั่วไป / เรื่องเงิน
const GROUPS = [
  {
    title: 'ทั่วไป',
    items: [
      { to: '/admin', label: 'ภาพรวม', icon: 'overview', end: true },
      { to: '/admin/users', label: 'ผู้ใช้', icon: 'users' },
      { to: '/admin/products', label: 'ประกาศ', icon: 'products' },
      { to: '/admin/reports', label: 'รายงาน', icon: 'reports', badge: 'open_reports' },
      { to: '/admin/categories', label: 'หมวดหมู่', icon: 'categories' },
    ],
  },
  {
    title: 'การเงิน',
    items: [
      { to: '/admin/orders', label: 'ออเดอร์เครดิต', icon: 'orders', badge: 'pending_orders' },
      { to: '/admin/pricing', label: 'ราคา/แพ็กเกจ', icon: 'pricing' },
      { to: '/admin/announcements', label: 'โปรโมชัน', icon: 'promo' },
    ],
  },
]
const NAV = GROUPS.flatMap((group) => group.items)

// ชื่อส่วนปัจจุบัน (หน้าที่ไม่อยู่ในเมนู เช่น ห้องแชทที่ถูกรายงาน ใช้ชื่อกลาง)
function currentTitle(pathname) {
  const hit = NAV.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))
  if (hit) return hit.label
  return pathname.startsWith('/admin/conversations') ? 'ห้องแชทที่ถูกรายงาน' : 'จัดการระบบ'
}

export default function AdminLayout() {
  const location = useLocation()
  const summary = useApi('/my/summary', { keepPrevious: true })
  // drawer มือถือ: จำว่าเปิดไว้ที่ path ไหน เปลี่ยนหน้าแล้วปิดเองโดยไม่ต้อง setState ใน effect
  const [openAt, setOpenAt] = useState(null)
  const open = openAt === location.pathname
  const close = () => setOpenAt(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenAt(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const title = currentTitle(location.pathname)

  return (
    <div className="admin-shell">
      <button
        type="button"
        className="admin-menu-btn"
        aria-expanded={open}
        aria-controls="admin-side"
        onClick={() => setOpenAt(location.pathname)}
      >
        <AdminIcon name="menu" />
        <span>เมนูแอดมิน · {title}</span>
      </button>

      {open && <div className="admin-backdrop" onClick={close} aria-hidden="true" />}

      <aside id="admin-side" className={`admin-side${open ? ' is-open' : ''}`} aria-label="เมนูแอดมิน">
        <nav className="admin-nav" aria-label="เมนูแอดมิน">
          {GROUPS.map((group) => (
            <div key={group.title} className="admin-nav-group" role="group" aria-labelledby={`admin-group-${group.title}`}>
              <p id={`admin-group-${group.title}`} className="admin-side-title">{group.title}</p>
              {group.items.map((item) => {
                const count = item.badge ? summary.data?.[item.badge] || 0 : 0
                return (
                  <NavLink key={item.to} to={item.to} end={item.end} onClick={close}>
                    <AdminIcon name={item.icon} />
                    <span className="admin-nav-label">{item.label}</span>
                    {count > 0 && <span className="nav-badge" aria-label={`รอดำเนินการ ${count} รายการ`}>{count}</span>}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>
      </aside>

      <section className="admin-main" aria-label={title}>
        <h1 className="page-title admin-title">{title}</h1>
        <Outlet />
      </section>
    </div>
  )
}
