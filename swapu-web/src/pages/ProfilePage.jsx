// ============================================================================
// ไฟล์: swapu-web/src/pages/ProfilePage.jsx
// หน้าที่: หน้า "โปรไฟล์ของฉัน" — แก้ชื่อที่แสดง และช่องทางติดต่อ (LINE/เบอร์โทร), ดูเครดิตคงเหลือ
// URL: /profile   (เข้าจากเมนูผู้ใช้มุมขวาบน)
// API ที่ใช้: PATCH /api/me
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link } from 'react-router-dom' // ลิงก์
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import Avatar from '../components/Avatar' // รูปโปรไฟล์วงกลม

export default function ProfilePage() {
  const { user, updateUser } = useAuth() // ผู้ใช้ปัจจุบัน + ฟังก์ชันอัปเดตข้อมูลผู้ใช้ทั้งเว็บ
  const [name, setName] = useState(user.name) // ค่าช่องชื่อ
  const [contact, setContact] = useState(user.contact || '') // ค่าช่องติดต่อ
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState({ text: '', kind: '' }) // ข้อความผล (ok/error)
  const [busy, setBusy] = useState(false) // กำลังบันทึก

  // กดบันทึก
  async function onSubmit(e) {
    e.preventDefault() // ไม่ให้ฟอร์มโหลดหน้าใหม่
    if (busy) return // กำลังบันทึกอยู่
    setBusy(true)
    setErrors({}) // ล้าง error เก่า
    setMessage({ text: '', kind: '' })
    try {
      const { data } = await api.patch('/me', { name, contact }) // ส่งชื่อ + ช่องทางติดต่อไปบันทึก
      updateUser(data) // อัปเดตชื่อบนเมนูทันที
      setName(data.name) // ใช้ค่าที่เซิร์ฟเวอร์ตอบกลับ (ถูกตัดช่องว่างแล้ว)
      setContact(data.contact || '')
      setMessage({ text: 'บันทึกโปรไฟล์แล้ว', kind: 'ok' }) // แจ้งสำเร็จ
    } catch (err) {
      const fields = fieldErrors(err) // error รายช่อง
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage({ text: errorMessage(err), kind: 'error' }) // error ทั่วไป
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {/* หัวหน้า */}
      <div className="page-head">
        {/* ชื่อหน้า */}
        <h1 className="page-title">โปรไฟล์ของฉัน</h1>
        {/* คำอธิบาย */}
        <p className="page-sub">ข้อมูลที่ผู้ซื้อและผู้เช่าจะเห็น</p>
      </div>

      {/* เลย์เอาต์ 2 คอลัมน์: การ์ดบัญชี (ซ้าย) + ฟอร์ม (ขวา) */}
      <div className="form-layout form-layout-left">
      {/* การ์ดบัญชีของฉัน */}
      <aside className="me-card" aria-label="บัญชีของฉัน">
        {/* แถบสีด้านบนการ์ด */}
        <div className="me-cover" aria-hidden="true" />
        {/* รูปโปรไฟล์ */}
        <Avatar name={user.name} size={76} />
        {/* ชื่อ */}
        <p className="me-name">{user.name}</p>
        {/* อีเมล */}
        <p className="me-email">{user.email}</p>
        {/* เครดิตคงเหลือ (แอดมินไม่ต้องใช้เครดิต จึงไม่แสดง) */}
        {user.role !== 'admin' && (
          <p className="me-credits"><strong>{user.credits ?? 0}</strong> เครดิต</p>
        )}
        {/* ทางลัด */}
        <nav className="me-links" aria-label="ทางลัด">
          {/* ไปหน้าโปรไฟล์ที่คนอื่นเห็น */}
          <Link to={`/users/${user.id}`}>ดูโปรไฟล์สาธารณะ</Link>
          {/* ไปหน้าประกาศของฉัน */}
          <Link to="/my-products">ประกาศของฉัน</Link>
          {/* ไปหน้าเครดิต */}
          <Link to="/credits">เครดิตและประวัติ</Link>
        </nav>
      </aside>

      {/* ฟอร์มแก้ไขโปรไฟล์ */}
      <form className="form" onSubmit={onSubmit} noValidate>
        {/* ช่องอีเมล (แก้ไม่ได้) */}
        <div className="form-field">
          <label className="field-label" htmlFor="email">อีเมลที่ใช้เข้าสู่ระบบ</label>
          <input id="email" className="field" value={user.email} readOnly />
        </div>

        {/* ช่องชื่อที่แสดง */}
        <div className="form-field">
          <label className="field-label" htmlFor="name">ชื่อที่แสดง</label>
          {/* พิมพ์แล้วเก็บค่า + ล้าง error ของช่องนี้ */}
          <input id="name" className="field" maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setErrors((c) => ({ ...c, name: '' })) }} />
          {/* error ของช่องชื่อ */}
          {errors.name && <p className="msg error" role="alert">{errors.name}</p>}
          {/* คำแนะนำ: ไม่ใช้รหัสนักศึกษาเต็ม */}
          <p className="card-meta hint">ผู้ซื้อและผู้ขายเห็นชื่อนี้ ใช้ชื่อเล่นหรือชื่อจริงได้ ห้ามใส่รหัสนักศึกษาเต็ม</p>
        </div>

        {/* ช่องช่องทางติดต่อ */}
        <div className="form-field">
          <label className="field-label" htmlFor="contact">ช่องทางติดต่อ (ไม่บังคับ)</label>
          <input
            id="contact" // id ผูกกับ label
            className="field" // class CSS
            maxLength={100} // ไม่เกิน 100 ตัวอักษร
            value={contact} // ค่าปัจจุบัน
            onChange={(e) => { setContact(e.target.value); setErrors((c) => ({ ...c, contact: '' })) }} // พิมพ์แล้วเก็บค่า
            placeholder="เช่น LINE: myid หรือ โทร 08x-xxx-xxxx" // ตัวอย่าง
          />
          {/* error ของช่องติดต่อ */}
          {errors.contact && <p className="msg error" role="alert">{errors.contact}</p>}
          {/* คำอธิบายว่าใครเห็นช่องทางติดต่อ */}
          <p className="card-meta hint">
            สินค้าขาย: นักศึกษาที่ล็อกอินเห็นช่องทางนี้ในหน้าสินค้าของคุณ<br />
            สินค้าเช่า: เห็นเฉพาะผู้เช่าที่คุณรับคำขอแล้ว (และคุณเห็นของผู้เช่าเช่นกัน)
          </p>
        </div>

        {/* ข้อความผลการบันทึก */}
        {message.text && <p className={`msg ${message.kind}`} role="status">{message.text}</p>}

        {/* ปุ่มบันทึก */}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'กำลังบันทึก…' : 'บันทึก'}
        </button>
      </form>
      </div>
    </>
  )
}
