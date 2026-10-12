import { NavLink, Outlet } from 'react-router-dom'

export default function AdminLayout() {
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
        <NavLink to="/admin/categories">หมวดหมู่</NavLink>
      </nav>

      <Outlet />
    </>
  )
}
