// ============================================================================
// ไฟล์: swapu-web/src/components/Layout.jsx
// หน้าที่: โครงหน้าหลักของเว็บ (หลังล็อกอิน) — แถบเมนูด้านบน (ตลาด/ประกาศของฉัน/แชท/ที่บันทึกไว้/การเช่า),
//         กระดิ่งแจ้งเตือน, ปุ่มธีม, เครดิตคงเหลือ, ปุ่ม "+ ลงขาย", เมนูผู้ใช้, แถบเมนูล่างบนมือถือ,
//         ตัวเลขแจ้งเตือนสีแดง (ดึงใหม่ทุก 20 วินาที) และป๊อปอัปประกาศ
// ใช้ที่หน้า: ครอบทุกหน้าหลังล็อกอิน (กำหนดใน App.jsx)
// API ที่ใช้: GET /api/my/summary
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom' // ลิงก์, ลิงก์เมนู, จุดแสดงหน้า, URL, เปลี่ยนหน้า
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import { useApi } from '../useApi' // hook ดึงข้อมูล
import AnnouncementModal from './AnnouncementModal' // ป๊อปอัปประกาศ
import Footer from './Footer' // แถบท้ายเว็บ
import { Mark } from './Brand' // โลโก้
import ThemeToggle from './ThemeToggle' // ปุ่มสลับธีม
import { SUMMARY_EVENT, isDefaultName } from '../utils' // ชื่อ event สั่งรีเฟรชตัวเลข, ตรวจชื่อเริ่มต้น

const POLL_MS = 20000 // ดึงตัวเลขสรุปใหม่ทุก 20 วินาที
const NAME_NUDGE_KEY = 'swapu_name_nudge_off' // จำว่าปิดแถบชวนตั้งชื่อแล้ว (ในแท็บนี้)

// ปุ่มโปรไฟล์: ตัวอักษรแรกของชื่อ (ถ้าชื่อเป็นรหัสนักศึกษาดิบ ใช้ไอคอนคนแทน) กดแล้วเปิดเมนู โปรไฟล์/ออกจากระบบ
function UserMenu({ user, onLogout, adminTodo = 0 }) {
  const [open, setOpen] = useState(false) // เมนูเปิดอยู่ไหม
  const boxRef = useRef(null) // อ้างอิงกล่องเมนู

  // เมนูเปิดอยู่: คลิกข้างนอกหรือกด Esc เพื่อปิด
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false) // คลิกนอกเมนู
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false) // กด Esc
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const rawId = isDefaultName(user.name) // ชื่อเป็นรหัสนักศึกษาไหม
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase() // ตัวอักษรแรก

  return (
    <div className="user-menu" ref={boxRef}>
      {/* ปุ่มวงกลมโปรไฟล์ */}
      <button
        type="button" // ไม่ใช่ submit
        className="avatar-btn" // class CSS
        aria-haspopup="menu" // มีเมนู
        aria-expanded={open} // เปิดอยู่ไหม
        aria-label={`เมนูบัญชีของ ${user.name}${adminTodo > 0 ? ` (มีงานแอดมินรอดำเนินการ ${adminTodo} เรื่อง)` : ''}`} // คำอธิบาย
        onClick={() => setOpen((v) => !v)} // สลับเปิด/ปิด
      >
        {/* จุดแดง: มีงานแอดมินรอ */}
        {adminTodo > 0 && <span className="avatar-dot" aria-hidden="true" />}
        {rawId ? (
          // ไอคอนคน
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></svg>
        ) : (
          // ตัวอักษรแรก
          initial
        )}
      </button>
      {/* เมนูที่เปิดออกมา */}
      {open && (
        <div className="menu-pop" role="menu">
          {/* หัวเมนู: ชื่อ, ป้ายแอดมิน, อีเมล */}
          <div className="menu-head">
            <strong>{user.name}</strong>
            {user.role === 'admin' && <span className="admin-badge">แอดมิน</span>}
            <span className="card-meta">{user.email}</span>
          </div>
          {/* ไปหน้าโปรไฟล์ */}
          <Link to="/profile" role="menuitem" className="menu-item" onClick={() => setOpen(false)}>โปรไฟล์ของฉัน</Link>
          {/* ไปหน้าประวัติการซื้อขาย */}
          <Link to="/orders" role="menuitem" className="menu-item" onClick={() => setOpen(false)}>ประวัติการซื้อขาย</Link>
          {/* ไปหน้าประกาศของฉัน (แสดงเฉพาะมือถือ) */}
          <Link to="/my-products" role="menuitem" className="menu-item menu-mobile-only" onClick={() => setOpen(false)}>ประกาศของฉัน</Link>
          {/* ไปหน้าแอดมิน (เฉพาะแอดมิน) */}
          {user.role === 'admin' && (
            <Link to="/admin" role="menuitem" className="menu-item menu-item-row" onClick={() => setOpen(false)}>
              จัดการระบบ
              {adminTodo > 0 && <span className="nav-badge" aria-label={`มีงานรอดำเนินการ ${adminTodo} เรื่อง`}>{adminTodo}</span>}
            </Link>
          )}
          {/* ปุ่มออกจากระบบ */}
          <button type="button" role="menuitem" className="menu-item menu-item-danger" onClick={onLogout}>ออกจากระบบ</button>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth() // ผู้ใช้ + ฟังก์ชันออกจากระบบ
  const navigate = useNavigate() // เปลี่ยนหน้า
  const location = useLocation() // URL ปัจจุบัน

  // ตัวเลขคำขอเช่าที่รอตอบรับ: เปลี่ยนหน้าทีไรดึงใหม่ (at= ทำให้ url เปลี่ยน) และดึงซ้ำทุก 1 นาที
  const summary = useApi(`/my/summary?at=${encodeURIComponent(location.pathname)}`, { keepPrevious: true })
  const reloadRef = useRef(summary.reload) // เก็บฟังก์ชัน reload ล่าสุด
  // อัปเดต reloadRef ทุก render
  useEffect(() => {
    reloadRef.current = summary.reload
  })
  // ตั้งตัวจับเวลา + ฟัง event รีเฟรชจากหน้าอื่น
  useEffect(() => {
    const timer = setInterval(() => reloadRef.current(), POLL_MS) // ดึงซ้ำตามเวลา
    const refresh = () => reloadRef.current() // ดึงทันทีเมื่อมี event
    window.addEventListener(SUMMARY_EVENT, refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener(SUMMARY_EVENT, refresh)
    }
  }, [])
  const pending = summary.data?.pending_requests || 0 // คำขอเช่าที่รอตอบรับ
  const openReports = summary.data?.open_reports || 0 // รายงานที่รอแอดมินตรวจ
  const pendingOrders = summary.data?.pending_orders || 0 // ออเดอร์เครดิตที่รอแอดมินตรวจ
  const adminTodo = openReports + pendingOrders // งานแอดมินรวม
  const credits = summary.data?.credits // เครดิตคงเหลือ
  const unread = summary.data?.unread_messages || 0 // ข้อความแชทที่ยังไม่อ่าน
  const unreadNotices = summary.data?.unread_notifications || 0 // แจ้งเตือนที่ยังไม่อ่าน

  // หน้า /admin/*: ซ่อนเมนูของผู้ใช้ทั่วไป แสดงป้ายโหมดแอดมิน + ปุ่มกลับสู่หน้าเว็บแทน
  const adminMode = location.pathname === '/admin' || location.pathname.startsWith('/admin/')

  // แถบชวนตั้งชื่อที่แสดง: ชื่อยังเป็นรหัสนักศึกษาแบบซ่อน (ชื่อเริ่มต้น) ปิดได้ จำไว้ในแท็บนี้
  const [nudgeOff, setNudgeOff] = useState(() => sessionStorage.getItem(NAME_NUDGE_KEY) === '1')
  const showNudge = isDefaultName(user.name) && !nudgeOff && !adminMode && location.pathname !== '/profile'
  function closeNudge() {
    sessionStorage.setItem(NAME_NUDGE_KEY, '1')
    setNudgeOff(true)
  }

  // กดออกจากระบบ
  async function onLogout() {
    await logout() // ออกจากระบบ
    navigate('/login', { replace: true }) // ไปหน้า login
  }

  return (
    // โครงหน้า
    <div className={`shell${adminMode ? ' is-admin-mode' : ''}`}>
      {/* แถบเมนูด้านบน */}
      <header className="nav">
        <div className="nav-inner">
          {/* โลโก้ กดกลับหน้าแรก */}
          <Link to="/" className="brand" aria-label="SwapU หน้าแรก">
            <Mark className="brand-mark" />
            <span>SwapU</span>
          </Link>

          {adminMode ? (
            // โหมดแอดมิน: ป้าย + ปุ่มกลับหน้าเว็บ
            <div className="admin-mode">
              <span className="admin-mode-badge">โหมดแอดมิน</span>
              <Link to="/" className="admin-mode-back" aria-label="กลับสู่หน้าเว็บ">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                <span className="admin-mode-back-text">กลับสู่หน้าเว็บ</span>
              </Link>
            </div>
          ) : (
          // โหมดปกติ: เมนูหลัก
          <nav className="nav-links" aria-label="เมนูหลัก">
            {/* หน้าแรก */}
            <NavLink to="/" end>ตลาด</NavLink>
            {/* ประกาศของฉัน */}
            <NavLink to="/my-products">ประกาศของฉัน</NavLink>
            {/* แชท + ตัวเลขยังไม่อ่าน */}
            <NavLink to="/chats">
              แชท
              {unread > 0 && (
                <span className="nav-badge" role="status" aria-label={`ข้อความที่ยังไม่อ่าน ${unread} ข้อความ`}>
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </NavLink>
            {/* ที่บันทึกไว้ */}
            <NavLink to="/wishlist">ที่บันทึกไว้</NavLink>
            {/* การเช่า + ตัวเลขคำขอรอตอบ */}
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

          {/* ด้านขวาของแถบเมนู */}
          <div className="nav-user">
            {/* กระดิ่งแจ้งเตือน */}
            <NavLink to="/notifications" className="bell" title="การแจ้งเตือน" aria-label={unreadNotices > 0 ? `การแจ้งเตือน ยังไม่อ่าน ${unreadNotices} รายการ` : 'การแจ้งเตือน'}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>
              {unreadNotices > 0 && <span className="nav-badge" aria-hidden="true">{unreadNotices > 99 ? '99+' : unreadNotices}</span>}
            </NavLink>
            {/* ปุ่มธีม */}
            <ThemeToggle />
            {/* เครดิตคงเหลือ (ไม่ใช่แอดมิน) กดไปหน้า /credits */}
            {!adminMode && user.role !== 'admin' && credits !== undefined && (
              <Link to="/credits" className="credit-chip" title="เครดิตลงประกาศคงเหลือ (กดเพื่อดูประวัติ/ซื้อเพิ่ม)" aria-label={`เครดิตคงเหลือ ${credits}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.2 9.6c.5-.9 1.5-1.4 2.8-1.4 1.6 0 2.8.8 2.8 2s-1.1 1.7-2.8 2c-1.7.3-2.9.9-2.9 2.1s1.3 2.1 3 2.1c1.2 0 2.3-.5 2.9-1.4" /></svg>
                {credits}
              </Link>
            )}
            {/* ปุ่มลงขาย */}
            {!adminMode && <Link to="/products/new" className="btn btn-primary">+ ลงขาย</Link>}
            {/* เมนูผู้ใช้ */}
            <UserMenu user={user} onLogout={onLogout} adminTodo={adminTodo} />
          </div>
        </div>
      </header>

      {/* พื้นที่เนื้อหาของแต่ละหน้า */}
      <main className="page">
        {/* แถบชวนตั้งชื่อที่แสดง (ชื่อยังเป็นรหัสนักศึกษา) */}
        {showNudge && (
          <p className="notice notice-warn shop-notice" role="status">
            ตอนนี้ผู้ซื้อและผู้ขายเห็นชื่อคุณเป็น <strong>{user.name}</strong> ตั้งชื่อที่แสดงเพื่อให้จำคุณได้ง่ายขึ้น{' '}
            <Link to="/profile">ตั้งชื่อเลย</Link>
            <button type="button" aria-label="ปิดข้อความ" onClick={closeNudge}>×</button>
          </p>
        )}
        <Outlet />
      </main>

      {/* ท้ายเว็บ */}
      <Footer />

      {/* แถบเมนูล่างสำหรับมือถือ (ซ่อนบนจอใหญ่ด้วย CSS) */}
      {!adminMode && <nav className="tabbar" aria-label="เมนูหลัก (มือถือ)">
        {/* ตลาด */}
        <NavLink to="/" end>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" /></svg>
          <span>ตลาด</span>
        </NavLink>
        {/* แชท */}
        <NavLink to="/chats">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5h15v10h-8l-4.5 4v-4h-2.5z" /></svg>
          <span>แชท</span>
          {unread > 0 && <span className="tabbar-badge" aria-label={`ยังไม่อ่าน ${unread}`}>{unread > 99 ? '99+' : unread}</span>}
        </NavLink>
        {/* ลงขาย (ปุ่มกลาง) */}
        <NavLink to="/products/new" className="tabbar-sell">
          <span className="tabbar-plus" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg></span>
          <span>ลงขาย</span>
        </NavLink>
        {/* บันทึกไว้ */}
        <NavLink to="/wishlist">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.3-9-8.7C1.6 8.2 3.3 5 6.4 5c1.9 0 3.1.9 3.7 2h3.8c.6-1.1 1.8-2 3.7-2 3.1 0 4.8 3.2 3.4 6.3C19 15.7 12 20 12 20z" /></svg>
          <span>บันทึกไว้</span>
        </NavLink>
        {/* การเช่า */}
        <NavLink to="/rentals">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></svg>
          <span>การเช่า</span>
          {pending > 0 && <span className="tabbar-badge" aria-label={`คำขอเช่ารอตอบรับ ${pending}`}>{pending}</span>}
        </NavLink>
      </nav>}

      {/* ป๊อปอัปประกาศ/โปรโมชัน */}
      <AnnouncementModal />
    </div>
  )
}
