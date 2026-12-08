// ============================================================================
// ไฟล์: swapu-web/src/pages/NotificationsPage.jsx
// หน้าที่: หน้า "การแจ้งเตือน" — รายการแจ้งเตือน (คำขอเช่า, ออเดอร์เครดิต, ประกาศใกล้หมดอายุ ฯลฯ)
//         กดรายการแล้วไปหน้าที่เกี่ยวข้อง, มีปุ่ม "อ่านทั้งหมดแล้ว", แบ่งหน้า
// URL: /notifications   (เข้าจากไอคอนกระดิ่งบนแถบเมนู)
// API ที่ใช้: GET /api/notifications, POST /api/notifications/{id}/read, POST /api/notifications/read-all
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useNavigate, useSearchParams } from 'react-router-dom' // ลิงก์, สั่งเปลี่ยนหน้า, อ่าน/เขียน ?page=
import api, { errorMessage } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { dateText, refreshSummary } from '../utils' // จัดรูปแบบวันที่, สั่งรีเฟรชตัวเลขบนเมนู

export default function NotificationsPage() {
  const navigate = useNavigate() // ฟังก์ชันเปลี่ยนหน้า
  const [params, setParams] = useSearchParams() // query string ใน URL
  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน (ค่าเริ่มต้น 1)
  const { data, error, loading, reload } = useApi(`/notifications?page=${page}`) // ดึงรายการแจ้งเตือนของหน้านี้
  const [actionError, setActionError] = useState('') // error ตอนกดปุ่ม
  const rows = data?.data || [] // รายการแจ้งเตือน
  const hasUnread = rows.some((n) => !n.read) // มีรายการที่ยังไม่อ่านไหม

  // กดแจ้งเตือน 1 รายการ
  async function open(n) {
    setActionError('') // ล้าง error เก่า
    try {
      // ถ้ายังไม่อ่าน: ทำเครื่องหมายว่าอ่านแล้ว
      if (!n.read) {
        await api.post(`/notifications/${n.id}/read`)
        refreshSummary() // อัปเดตตัวเลขบนกระดิ่ง
      }
    } catch (err) {
      setActionError(errorMessage(err)) // แสดง error
      return
    }
    if (n.url) navigate(n.url) // มีลิงก์: ไปหน้าที่เกี่ยวข้อง
    else reload() // ไม่มีลิงก์: โหลดรายการใหม่ (ให้สถานะอ่านแล้วอัปเดต)
  }

  // กดปุ่ม "อ่านทั้งหมดแล้ว"
  async function readAll() {
    setActionError('')
    try {
      await api.post('/notifications/read-all') // ทำเครื่องหมายอ่านทุกรายการ
      reload() // โหลดรายการใหม่
      refreshSummary() // อัปเดตตัวเลขบนกระดิ่ง
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  return (
    <>
      {/* หัวหน้า + ปุ่มด้านขวา */}
      <div className="page-head page-head-row">
        <div>
          {/* ชื่อหน้า */}
          <h1 className="page-title">การแจ้งเตือน</h1>
          {/* คำอธิบาย */}
          <p className="page-sub">ความคืบหน้าการเช่า ออเดอร์เครดิต และเรื่องที่ต้องทำ เช่น ประกาศใกล้หมดอายุ</p>
        </div>
        {/* ปุ่มอ่านทั้งหมด (กดไม่ได้ถ้าไม่มีรายการที่ยังไม่อ่าน) */}
        <button type="button" className="btn btn-outline" disabled={!hasUnread} onClick={readAll}>อ่านทั้งหมดแล้ว</button>
      </div>

      {/* แสดง error */}
      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* ไม่มีแจ้งเตือนเลย */}
      {data && rows.length === 0 && (
        <div className="empty empty-bell">
          {/* หัวข้อ */}
          <p className="empty-title">ยังไม่มีการแจ้งเตือน</p>
          {/* คำอธิบาย */}
          <p>เมื่อมีคนขอเช่า ตอบรับ หรือมีเรื่องที่ต้องทำ จะแสดงที่นี่</p>
          {/* ปุ่มไปหน้าแรก */}
          <Link to="/" className="btn btn-primary">ไปที่ตลาด</Link>
        </div>
      )}

      {/* รายการแจ้งเตือน */}
      <ul className="rows">
        {/* วนแสดงทีละรายการ */}
        {rows.map((n) => (
          <li key={n.id}>
            {/* ทั้งแถวเป็นปุ่ม (is-unread = ยังไม่อ่าน ตัวหนา) */}
            <button type="button" className={`notice-item${n.read ? '' : ' is-unread'}`} onClick={() => open(n)}>
              {/* จุดสีบอกว่ายังไม่อ่าน */}
              <span className="notice-dot" aria-hidden="true" />
              {/* ข้อความ */}
              <span className="notice-text">
                {/* หัวข้อ (+ข้อความซ่อนสำหรับโปรแกรมอ่านจอ) */}
                <strong>{n.title}{!n.read && <span className="sr-only"> (ยังไม่ได้อ่าน)</span>}</strong>
                {/* รายละเอียด */}
                {n.body && <span className="notice-body">{n.body}</span>}
                {/* วันที่ */}
                <span className="card-meta">{dateText(n.created_at)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {/* ตัวเปลี่ยนหน้า (มีมากกว่า 1 หน้า) */}
      {data && data.last_page > 1 && (
        <nav className="pager" aria-label="เปลี่ยนหน้า">
          {/* ปุ่มหน้าก่อน */}
          <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>ก่อนหน้า</button>
          {/* บอกหน้าปัจจุบัน */}
          <span>หน้า {data.current_page} / {data.last_page}</span>
          {/* ปุ่มหน้าถัดไป */}
          <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => setParams({ page: String(page + 1) })}>ถัดไป</button>
        </nav>
      )}
    </>
  )
}
