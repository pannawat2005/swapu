// ============================================================================
// ไฟล์: swapu-web/src/pages/ChatsPage.jsx
// หน้าที่: หน้า "แชท" — รายการห้องแชททั้งหมด (ซ้าย) + บทสนทนาที่เลือก (ขวา), ค้นหาห้อง, จุดแจ้งยังไม่อ่าน
//         ChatShell = โครงหน้าแชท, ChatPlaceholder = ข้อความตอนยังไม่เลือกห้อง
// URL: /chats   (บทสนทนาแต่ละห้อง /chats/:id อยู่ในไฟล์ ChatRoomPage.jsx)
// API ที่ใช้: GET /api/conversations (ดึงซ้ำทุก 10 วินาที)
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React
import { Link, Outlet, useMatch } from 'react-router-dom' // ลิงก์, จุดแสดงห้องแชท, เช็คว่า URL ตรง /chats/:id ไหม
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { dateText, displayName } from '../utils' // จัดรูปแบบวันที่, ย่อชื่อที่เป็นรหัสนักศึกษา

const POLL_MS = 10000 // ดึงรายการห้องใหม่ทุก 10 วินาที

// เวลาของข้อความล่าสุด: วันนี้แสดงเวลา วันอื่นแสดงวันที่
const clock = (iso) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) // วันนี้: ชม:นาที
    : dateText(iso) // วันอื่น: วันที่
}

// ข้อความตัวอย่างของข้อความล่าสุดในห้อง
function preview(last) {
  if (!last) return 'ยังไม่มีข้อความ' // ห้องว่าง
  const text = last.type === 'image' ? '[รูปภาพ]' : last.type === 'slip' ? '[สลิปโอนเงิน]' : last.body // รูป/สลิป แสดงเป็นป้าย
  return `${last.mine ? 'คุณ: ' : ''}${text || ''}` // ถ้าเราส่ง นำหน้าด้วย "คุณ:"
}

// หน้าแชทแบบสองคอลัมน์ (จอ md ขึ้นไป): ซ้ายรายการห้อง ขวาบทสนทนา (Outlet)
// มือถือแสดงทีละหน้า: /chats = รายการ, /chats/:id = บทสนทนา (มีปุ่มย้อนกลับ)
export default function ChatShell() {
  const match = useMatch('/chats/:id') // เช็คว่าตอนนี้เปิดห้องอยู่ไหม
  const roomId = match?.params.id // รหัสห้องที่เปิดอยู่
  // at= ทำให้เปลี่ยนห้องแล้วดึงรายการใหม่ (ตัวเลขยังไม่อ่านของห้องที่เพิ่งเปิดจะหาย) และดึงซ้ำทุก 10 วินาที
  const { data, error, loading, reload } = useApi(`/conversations?at=${roomId || ''}`, { keepPrevious: true })
  const reloadRef = useRef(reload) // เก็บฟังก์ชัน reload ล่าสุด (ให้ตัวจับเวลาเรียกได้)
  // อัปเดต reloadRef ทุกครั้งที่ render
  useEffect(() => {
    reloadRef.current = reload
  })
  // ตั้งตัวจับเวลาดึงรายการใหม่ทุก 10 วินาที
  useEffect(() => {
    const timer = setInterval(() => reloadRef.current(), POLL_MS)
    return () => clearInterval(timer) // ออกจากหน้า: หยุดจับเวลา
  }, [])

  const [q, setQ] = useState('') // คำค้นหา
  const rooms = data?.data || [] // รายการห้องทั้งหมด
  const term = q.trim().toLowerCase() // คำค้นหาตัวพิมพ์เล็ก
  // กรองห้องตามชื่ออีกฝ่าย หรือชื่อสินค้า
  const shown = term
    ? rooms.filter((r) => r.other.name.toLowerCase().includes(term) || r.product.title.toLowerCase().includes(term))
    : rooms

  return (
    // โครงหน้าแชท (has-room = เปิดห้องอยู่ มือถือจะซ่อนรายการ)
    <div className={`chat-shell${roomId ? ' has-room' : ''}`}>
      {/* คอลัมน์ซ้าย: รายการห้อง */}
      <aside className="cs-list" aria-label="รายการห้องแชท">
        {/* หัวคอลัมน์ */}
        <div className="cs-list-head">
          {/* ชื่อหน้า */}
          <h1 className="cs-title">แชท</h1>
          {/* ช่องค้นหา */}
          <input
            className="field cs-search" // class CSS
            type="search" // ช่องค้นหา
            placeholder="ค้นหาชื่อหรือสินค้า" // ตัวอย่าง
            aria-label="ค้นหาห้องแชท" // คำอธิบาย
            value={q} // ค่าปัจจุบัน
            onChange={(e) => setQ(e.target.value)} // พิมพ์แล้วเก็บค่า
          />
        </div>

        {/* error */}
        {error && <p className="notice notice-error cs-note" role="alert">{error}</p>}
        {/* กำลังโหลด */}
        {loading && !data && <p className="page-sub cs-note">กำลังโหลด…</p>}

        {/* ยังไม่มีห้องแชท */}
        {data && rooms.length === 0 && (
          <div className="cs-empty">
            <p className="empty-title">ยังไม่มีห้องแชท</p>
            <p>เปิดหน้าสินค้าที่สนใจแล้วกด "แชทกับผู้ขาย"</p>
            <Link to="/" className="btn btn-primary">ไปเลือกสินค้า</Link>
          </div>
        )}
        {/* ค้นหาไม่เจอ */}
        {data && rooms.length > 0 && shown.length === 0 && <p className="page-sub cs-note">ไม่พบห้องที่ตรงกับ "{q.trim()}"</p>}

        {/* รายการห้อง */}
        <ul className="cs-rooms">
          {/* วนแสดงทีละห้อง */}
          {shown.map((room) => {
            const active = String(room.id) === roomId // ห้องที่เปิดอยู่
            return (
              <li key={room.id}>
                {/* ทั้งแถวเป็นลิงก์ไป /chats/{id} */}
                <Link
                  to={`/chats/${room.id}`} // ปลายทาง
                  className={`cs-room${active ? ' is-active' : ''}${room.unread > 0 ? ' has-unread' : ''}`} // ไฮไลต์ห้องที่เปิด / ยังไม่อ่าน
                  aria-current={active ? 'page' : undefined} // บอกโปรแกรมอ่านจอว่าเป็นห้องปัจจุบัน
                >
                  {/* รูปสินค้า (ไม่มีรูปแสดงกล่องว่าง) */}
                  {room.product.image
                    ? <img className="cs-thumb" src={room.product.image} alt="" />
                    : <div className="cs-thumb thumb-empty" aria-hidden="true" />}
                  {/* ข้อความในแถว */}
                  <div className="cs-room-main">
                    {/* บรรทัดบน: ชื่ออีกฝ่าย + เวลา */}
                    <div className="cs-room-top">
                      <strong className="cs-name" title={room.other.name}>{displayName(room.other.name)}</strong>
                      {room.last_message_at && <span className="cs-time">{clock(room.last_message_at)}</span>}
                    </div>
                    {/* ชื่อสินค้า */}
                    <p className="cs-product-line">{room.product.title}</p>
                    {/* ข้อความล่าสุด */}
                    <p className="cs-preview">{preview(room.last_message)}</p>
                  </div>
                  {/* จุดบอกว่ายังไม่อ่าน */}
                  {room.unread > 0 && (
                    <span className="cs-dot" role="status" aria-label={`ยังไม่อ่าน ${room.unread} ข้อความ`} />
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </aside>

      {/* คอลัมน์ขวา: บทสนทนา */}
      <section className="cs-main" aria-label="บทสนทนา">
        {/* แสดง ChatRoomPage หรือ ChatPlaceholder ตรงนี้ */}
        <Outlet />
      </section>
    </div>
  )
}

// ฝั่งขวาตอนยังไม่ได้เลือกห้อง (จอ md ขึ้นไป)
export function ChatPlaceholder() {
  return (
    <div className="cs-placeholder">
      {/* หัวข้อ */}
      <p className="empty-title">เลือกห้องแชทเพื่อเริ่มสนทนา</p>
      {/* คำอธิบาย */}
      <p>คุยตกลงราคา สภาพสินค้า และนัดรับของในมหาวิทยาลัย เริ่มแชทใหม่ได้จากหน้าสินค้า</p>
    </div>
  )
}
