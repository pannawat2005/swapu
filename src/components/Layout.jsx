import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useApi } from '../useApi'
import AnnouncementModal from './AnnouncementModal'
import { Mark } from './Brand'
import ThemeToggle from './ThemeToggle'

const POLL_MS = 20000

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // ตัวเลขคำขอเช่าที่รอตอบรับ: เปลี่ยนหน้าทีไรดึงใหม่ (at= ทำให้ url เปลี่ยน) และดึงซ้ำทุก 1 นาที
  const summary = useApi(`/my/summary?at=${encodeURIComponent(location.pathname)}`, { keepPrevious: true })
  const reloadRef = useRef(summary.reload)
  useEffect(() => {
    reloadRef.current = summary.reload
  })
  useEffect(() => {
    const timer = setInterval(() => reloadRef.current(), POLL_MS)
    return () => clearInterval(timer)
  }, [])
  const pending = summary.data?.pending_requests || 0
  const openReports = summary.data?.open_reports || 0
  const pendingOrders = summary.data?.pending_orders || 0
  const adminTodo = openReports + pendingOrders
  const credits = summary.data?.credits
  const unread = summary.data?.unread_messages || 0

  async function onLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="shell">
      <header className="nav">
        <div className="nav-inner">
          <Link to="/" className="brand" aria-label="SwapU หน้าแรก">
            <Mark className="brand-mark" />
            <span>SwapU</span>
          </Link>

          <nav className="nav-links" aria-label="เมนูหลัก">
            <NavLink to="/" end>ตลาด</NavLink>
            <NavLink to="/my-products">ประกาศของฉัน</NavLink>
            <NavLink to="/chats">
              แชท
              {unread > 0 && (
                <span className="nav-badge" role="status" aria-label={`ข้อความที่ยังไม่อ่าน ${unread} ข้อความ`}>
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </NavLink>
            <NavLink to="/wishlist">ที่บันทึกไว้</NavLink>
            {user.role === 'admin' && (
              <NavLink to="/admin">
                จัดการระบบ
                {adminTodo > 0 && (
                  <span className="nav-badge" role="status" aria-label={`มีงานรอดำเนินการ ${adminTodo} เรื่อง (รายงาน ${openReports}, ออเดอร์ ${pendingOrders})`}>
                    {adminTodo}
                  </span>
                )}
              </NavLink>
            )}
            <NavLink to="/rentals">
              การเช่า
              {pending > 0 && (
                <span className="nav-badge" role="status" aria-label={`มีคำขอเช่ารอตอบรับ ${pending} รายการ`}>
                  {pending}
                </span>
              )}
            </NavLink>
          </nav>

          <div className="nav-user">
            <ThemeToggle />
            {user.role !== 'admin' && credits !== undefined && (
              <Link to="/credits" className="credit-chip" title="เครดิตลงประกาศคงเหลือ (กดเพื่อดูประวัติ/ซื้อเพิ่ม)" aria-label={`เครดิตคงเหลือ ${credits}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.2 9.6c.5-.9 1.5-1.4 2.8-1.4 1.6 0 2.8.8 2.8 2s-1.1 1.7-2.8 2c-1.7.3-2.9.9-2.9 2.1s1.3 2.1 3 2.1c1.2 0 2.3-.5 2.9-1.4" /></svg>
                {credits}
              </Link>
            )}
            <Link to="/products/new" className="btn btn-primary">+ ลงขาย</Link>
            <Link to="/profile" className="nav-name" title={`${user.email} (แก้โปรไฟล์)`}>{user.name}</Link>
            {user.role === 'admin' && <span className="admin-badge">แอดมิน</span>}
            <button type="button" className="btn btn-ghost" onClick={onLogout}>ออกจากระบบ</button>
          </div>
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <AnnouncementModal />
    </div>
  )
}
