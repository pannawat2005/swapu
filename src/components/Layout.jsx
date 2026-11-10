import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useApi } from '../useApi'
import AnnouncementModal from './AnnouncementModal'
import Footer from './Footer'
import { Mark } from './Brand'
import ThemeToggle from './ThemeToggle'
import { SUMMARY_EVENT } from '../utils'

const POLL_MS = 20000
const STUDENT_ID = /^s\d{13}/i

// ปุ่มโปรไฟล์: ตัวอักษรแรกของชื่อ (ถ้าชื่อเป็นรหัสนักศึกษาดิบ ใช้ไอคอนคนแทน) กดแล้วเปิดเมนู โปรไฟล์/ออกจากระบบ
function UserMenu({ user, onLogout, adminTodo = 0 }) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const rawId = STUDENT_ID.test(user.name || '')
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase()

  return (
    <div className="user-menu" ref={boxRef}>
      <button
        type="button"
        className="avatar-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`เมนูบัญชีของ ${user.name}${adminTodo > 0 ? ` (มีงานแอดมินรอดำเนินการ ${adminTodo} เรื่อง)` : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        {adminTodo > 0 && <span className="avatar-dot" aria-hidden="true" />}
        {rawId ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></svg>
        ) : (
          initial
        )}
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <div className="menu-head">
            <strong>{user.name}</strong>
            {user.role === 'admin' && <span className="admin-badge">แอดมิน</span>}
            <span className="card-meta">{user.email}</span>
          </div>
          <Link to="/profile" role="menuitem" className="menu-item" onClick={() => setOpen(false)}>โปรไฟล์ของฉัน</Link>
          <Link to="/my-products" role="menuitem" className="menu-item menu-mobile-only" onClick={() => setOpen(false)}>ประกาศของฉัน</Link>
          {user.role === 'admin' && (
            <Link to="/admin" role="menuitem" className="menu-item menu-item-row" onClick={() => setOpen(false)}>
              จัดการระบบ
              {adminTodo > 0 && <span className="nav-badge" aria-label={`มีงานรอดำเนินการ ${adminTodo} เรื่อง`}>{adminTodo}</span>}
            </Link>
          )}
          <button type="button" role="menuitem" className="menu-item menu-item-danger" onClick={onLogout}>ออกจากระบบ</button>
        </div>
      )}
    </div>
  )
}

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
    const refresh = () => reloadRef.current()
    window.addEventListener(SUMMARY_EVENT, refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener(SUMMARY_EVENT, refresh)
    }
  }, [])
  const pending = summary.data?.pending_requests || 0
  const openReports = summary.data?.open_reports || 0
  const pendingOrders = summary.data?.pending_orders || 0
  const adminTodo = openReports + pendingOrders
  const credits = summary.data?.credits
  const unread = summary.data?.unread_messages || 0
  const unreadNotices = summary.data?.unread_notifications || 0

  // หน้า /admin/*: ซ่อนเมนูของผู้ใช้ทั่วไป แสดงป้ายโหมดแอดมิน + ปุ่มกลับสู่หน้าเว็บแทน
  const adminMode = location.pathname === '/admin' || location.pathname.startsWith('/admin/')

  async function onLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`shell${adminMode ? ' is-admin-mode' : ''}`}>
      <header className="nav">
        <div className="nav-inner">
          <Link to="/" className="brand" aria-label="SwapU หน้าแรก">
            <Mark className="brand-mark" />
            <span>SwapU</span>
          </Link>

          {adminMode ? (
            <div className="admin-mode">
              <span className="admin-mode-badge">โหมดแอดมิน</span>
              <Link to="/" className="admin-mode-back" aria-label="กลับสู่หน้าเว็บ">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                <span className="admin-mode-back-text">กลับสู่หน้าเว็บ</span>
              </Link>
            </div>
          ) : (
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
            <NavLink to="/rentals">
              การเช่า
              {pending > 0 && (
                <span className="nav-badge" role="status" aria-label={`มีคำขอเช่ารอตอบรับ ${pending} รายการ`}>
                  {pending}
                </span>
              )}
            </NavLink>
          </nav>
          )}

          <div className="nav-user">
            <NavLink to="/notifications" className="bell" title="การแจ้งเตือน" aria-label={unreadNotices > 0 ? `การแจ้งเตือน ยังไม่อ่าน ${unreadNotices} รายการ` : 'การแจ้งเตือน'}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>
              {unreadNotices > 0 && <span className="nav-badge" aria-hidden="true">{unreadNotices > 99 ? '99+' : unreadNotices}</span>}
            </NavLink>
            <ThemeToggle />
            {!adminMode && user.role !== 'admin' && credits !== undefined && (
              <Link to="/credits" className="credit-chip" title="เครดิตลงประกาศคงเหลือ (กดเพื่อดูประวัติ/ซื้อเพิ่ม)" aria-label={`เครดิตคงเหลือ ${credits}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.2 9.6c.5-.9 1.5-1.4 2.8-1.4 1.6 0 2.8.8 2.8 2s-1.1 1.7-2.8 2c-1.7.3-2.9.9-2.9 2.1s1.3 2.1 3 2.1c1.2 0 2.3-.5 2.9-1.4" /></svg>
                {credits}
              </Link>
            )}
            {!adminMode && <Link to="/products/new" className="btn btn-primary">+ ลงขาย</Link>}
            <UserMenu user={user} onLogout={onLogout} adminTodo={adminTodo} />
          </div>
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <Footer />

      {/* แถบเมนูล่างสำหรับมือถือ (ซ่อนบนจอใหญ่ด้วย CSS) */}
      {!adminMode && <nav className="tabbar" aria-label="เมนูหลัก (มือถือ)">
        <NavLink to="/" end>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" /></svg>
          <span>ตลาด</span>
        </NavLink>
        <NavLink to="/chats">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5h15v10h-8l-4.5 4v-4h-2.5z" /></svg>
          <span>แชท</span>
          {unread > 0 && <span className="tabbar-badge" aria-label={`ยังไม่อ่าน ${unread}`}>{unread > 99 ? '99+' : unread}</span>}
        </NavLink>
        <NavLink to="/products/new" className="tabbar-sell">
          <span className="tabbar-plus" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg></span>
          <span>ลงขาย</span>
        </NavLink>
        <NavLink to="/wishlist">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.3-9-8.7C1.6 8.2 3.3 5 6.4 5c1.9 0 3.1.9 3.7 2h3.8c.6-1.1 1.8-2 3.7-2 3.1 0 4.8 3.2 3.4 6.3C19 15.7 12 20 12 20z" /></svg>
          <span>บันทึกไว้</span>
        </NavLink>
        <NavLink to="/rentals">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></svg>
          <span>การเช่า</span>
          {pending > 0 && <span className="tabbar-badge" aria-label={`คำขอเช่ารอตอบรับ ${pending}`}>{pending}</span>}
        </NavLink>
      </nav>}

      <AnnouncementModal />
    </div>
  )
}
