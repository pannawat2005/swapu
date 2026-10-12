import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useApi } from '../useApi'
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
                {openReports > 0 && (
                  <span className="nav-badge" role="status" aria-label={`มีรายงานรอตรวจสอบ ${openReports} เรื่อง`}>
                    {openReports}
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
    </div>
  )
}
