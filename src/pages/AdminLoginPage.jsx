import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useAuth } from '../auth/authContext'
import { Mark } from '../components/Brand'
import ThemeToggle from '../components/ThemeToggle'

// ผู้ดูแลระบบล็อกอินด้วยชื่อผู้ใช้ + รหัสผ่าน (นักศึกษาใช้หน้า /login ด้วยอีเมล + OTP/Google)
export default function AdminLoginPage() {
  const { user, login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // ล็อกอินแล้ว: แอดมินไปหน้าจัดการระบบ (คนที่ไม่ใช่แอดมินจะถูกพากลับหน้าตลาดโดย AdminRoute)
  if (user) return <Navigate to="/admin" replace />

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      const { data } = await api.post('/auth/admin-login', { username, password })
      login(data.token, data.user)
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <div className="frame">
      <ThemeToggle className="theme-toggle-float" />
      <main className="center">
        <Mark />
        <form className="step" onSubmit={submit} noValidate>
          <h1 className="title">เข้าสู่ระบบผู้ดูแล</h1>
          <p className="sub">สำหรับผู้ดูแลระบบ SwapU เท่านั้น</p>

          <label className="field-label" htmlFor="username">ชื่อผู้ใช้</label>
          <input
            id="username"
            className="field"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => { setUsername(e.target.value); setErrors((c) => ({ ...c, username: '' })) }}
            autoFocus
          />
          {errors.username && <p className="msg error" role="alert">{errors.username}</p>}

          <label className="field-label admin-pass-label" htmlFor="password">รหัสผ่าน</label>
          <input
            id="password"
            className="field"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setErrors((c) => ({ ...c, password: '' })) }}
          />
          {errors.password && <p className="msg error" role="alert">{errors.password}</p>}
          <p className={`msg ${message ? 'error' : ''}`} role="alert" aria-live="polite">{message}</p>

          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
          </button>

          <Link to="/login" className="link admin-entry">← กลับไปหน้าเข้าสู่ระบบของนักศึกษา</Link>
        </form>
      </main>
    </div>
  )
}
