import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { Mark } from './Brand'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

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
            <NavLink to="/rentals">การเช่า</NavLink>
          </nav>

          <div className="nav-user">
            <Link to="/products/new" className="btn btn-primary">+ ลงขาย</Link>
            <span className="nav-name" title={user.email}>{user.name}</span>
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
