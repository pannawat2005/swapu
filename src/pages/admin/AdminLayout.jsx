import { NavLink, Outlet } from 'react-router-dom'
import { useApi } from '../../useApi'

export default function AdminLayout() {
  const summary = useApi('/my/summary', { keepPrevious: true })
  const openReports = summary.data?.open_reports || 0
  const pendingOrders = summary.data?.pending_orders || 0

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">จัดการระบบ</h1>
        <p className="page-sub">เครื่องมือสำหรับผู้ดูแลระบบ</p>
      </div>

      <nav className="tabs admin-tabs" aria-label="เมนูแอดมิน">
        <NavLink to="/admin" end>ภาพรวม</NavLink>
        <NavLink to="/admin/users">ผู้ใช้</NavLink>
        <NavLink to="/admin/products">ประกาศ</NavLink>
        <NavLink to="/admin/reports">
          รายงาน
          {openReports > 0 && <span className="nav-badge" aria-label={`รอตรวจสอบ ${openReports} เรื่อง`}>{openReports}</span>}
        </NavLink>
        <NavLink to="/admin/orders">
          ออเดอร์เครดิต
          {pendingOrders > 0 && <span className="nav-badge" aria-label={`รอตรวจสลิป ${pendingOrders} ออเดอร์`}>{pendingOrders}</span>}
        </NavLink>
        <NavLink to="/admin/pricing">ราคา/แพ็กเกจ</NavLink>
        <NavLink to="/admin/announcements">โปรโมชัน</NavLink>
        <NavLink to="/admin/categories">หมวดหมู่</NavLink>
      </nav>

      <Outlet />
    </>
  )
}
