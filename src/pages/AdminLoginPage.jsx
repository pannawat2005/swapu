// ============================================================================
// ไฟล์: swapu-web/src/pages/AdminLoginPage.jsx
// หน้าที่: หน้า "เข้าสู่ระบบผู้ดูแล" — แอดมินกรอกชื่อผู้ใช้ + รหัสผ่าน (แยกจากหน้า login ของนักศึกษา)
// URL: /admin/login   (ลิงก์เก่า /admin-login จะถูกส่งมาที่นี่)
// API ที่ใช้: POST /api/auth/admin-login
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, Navigate } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useAuth } from '../auth/authContext' // สถานะล็อกอิน
import { Mark } from '../components/Brand' // โลโก้
import ThemeToggle from '../components/ThemeToggle' // ปุ่มสลับธีม

// ผู้ดูแลระบบล็อกอินด้วยชื่อผู้ใช้ + รหัสผ่าน (นักศึกษาใช้หน้า /login ด้วยอีเมล + OTP/Google)
export default function AdminLoginPage() {
  const { user, login } = useAuth() // ผู้ใช้ + ฟังก์ชันบันทึกการล็อกอิน
  const [username, setUsername] = useState('') // ชื่อผู้ใช้
  const [password, setPassword] = useState('') // รหัสผ่าน
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState('') // error ทั่วไป
  const [busy, setBusy] = useState(false) // กำลังตรวจ

  // ล็อกอินแล้ว: แอดมินไปหน้าจัดการระบบ (คนที่ไม่ใช่แอดมินจะถูกพากลับหน้าตลาดโดย AdminRoute)
  if (user) return <Navigate to="/admin" replace />

  // กดเข้าสู่ระบบ
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      const { data } = await api.post('/auth/admin-login', { username, password }) // ส่งชื่อผู้ใช้+รหัสผ่าน
      login(data.token, data.user) // สำเร็จ: ล็อกอิน
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err)) // เช่น "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
      setPassword('') // ล้างรหัสผ่าน
      setBusy(false)
    }
  }

  return (
    <div className="frame">
      {/* ปุ่มธีมลอยมุมจอ */}
      <ThemeToggle className="theme-toggle-float" />
      <main className="center">
        <Mark />
        {/* ฟอร์มเข้าสู่ระบบ */}
        <form className="step" onSubmit={submit} noValidate>
          <h1 className="title">เข้าสู่ระบบผู้ดูแล</h1>
          <p className="sub">สำหรับผู้ดูแลระบบ SwapU เท่านั้น</p>

          {/* ช่องชื่อผู้ใช้ */}
          <label className="field-label" htmlFor="username">ชื่อผู้ใช้</label>
          <input
            id="username" // id
            className="field" // class
            autoComplete="username" // ให้เบราว์เซอร์จำ
            autoCapitalize="none" // ไม่ขึ้นตัวใหญ่อัตโนมัติ
            spellCheck={false} // ไม่ตรวจคำผิด
            value={username} // ค่าปัจจุบัน
            onChange={(e) => { setUsername(e.target.value); setErrors((c) => ({ ...c, username: '' })) }} // พิมพ์แล้วเก็บค่า
            autoFocus // โฟกัสอัตโนมัติ
          />
          {errors.username && <p className="msg error" role="alert">{errors.username}</p>}

          {/* ช่องรหัสผ่าน */}
          <label className="field-label admin-pass-label" htmlFor="password">รหัสผ่าน</label>
          <input
            id="password" // id
            className="field" // class
            type="password" // ซ่อนตัวอักษร
            autoComplete="current-password" // ให้เบราว์เซอร์เติมรหัส
            value={password} // ค่าปัจจุบัน
            onChange={(e) => { setPassword(e.target.value); setErrors((c) => ({ ...c, password: '' })) }} // พิมพ์แล้วเก็บค่า
          />
          {errors.password && <p className="msg error" role="alert">{errors.password}</p>}
          {/* ข้อความ error ทั่วไป */}
          <p className={`msg ${message ? 'error' : ''}`} role="alert" aria-live="polite">{message}</p>

          {/* ปุ่มเข้าสู่ระบบ */}
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
          </button>

          {/* ลิงก์กลับหน้า login นักศึกษา */}
          <Link to="/login" className="link admin-entry">← กลับไปหน้าเข้าสู่ระบบของนักศึกษา</Link>
        </form>
      </main>
    </div>
  )
}
