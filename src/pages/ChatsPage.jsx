import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useMatch } from 'react-router-dom'
import { useApi } from '../useApi'
import { dateText, displayName } from '../utils'

const POLL_MS = 10000

const clock = (iso) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    : dateText(iso)
}

function preview(last) {
  if (!last) return 'ยังไม่มีข้อความ'
  const text = last.type === 'image' ? '[รูปภาพ]' : last.type === 'slip' ? '[สลิปโอนเงิน]' : last.body
  return `${last.mine ? 'คุณ: ' : ''}${text || ''}`
}

// หน้าแชทแบบสองคอลัมน์ (จอ md ขึ้นไป): ซ้ายรายการห้อง ขวาบทสนทนา (Outlet)
// มือถือแสดงทีละหน้า: /chats = รายการ, /chats/:id = บทสนทนา (มีปุ่มย้อนกลับ)
export default function ChatShell() {
  const match = useMatch('/chats/:id')
  const roomId = match?.params.id
  // at= ทำให้เปลี่ยนห้องแล้วดึงรายการใหม่ (ตัวเลขยังไม่อ่านของห้องที่เพิ่งเปิดจะหาย) และดึงซ้ำทุก 10 วินาที
  const { data, error, loading, reload } = useApi(`/conversations?at=${roomId || ''}`, { keepPrevious: true })
  const reloadRef = useRef(reload)
  useEffect(() => {
    reloadRef.current = reload
  })
  useEffect(() => {
    const timer = setInterval(() => reloadRef.current(), POLL_MS)
    return () => clearInterval(timer)
  }, [])

  const [q, setQ] = useState('')
  const rooms = data?.data || []
  const term = q.trim().toLowerCase()
  const shown = term
    ? rooms.filter((r) => r.other.name.toLowerCase().includes(term) || r.product.title.toLowerCase().includes(term))
    : rooms

  return (
    <div className={`chat-shell${roomId ? ' has-room' : ''}`}>
      <aside className="cs-list" aria-label="รายการห้องแชท">
        <div className="cs-list-head">
          <h1 className="cs-title">แชท</h1>
          <input
            className="field cs-search"
            type="search"
            placeholder="ค้นหาชื่อหรือสินค้า"
            aria-label="ค้นหาห้องแชท"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        {error && <p className="notice notice-error cs-note" role="alert">{error}</p>}
        {loading && !data && <p className="page-sub cs-note">กำลังโหลด…</p>}

        {data && rooms.length === 0 && (
          <div className="cs-empty">
            <p className="empty-title">ยังไม่มีห้องแชท</p>
            <p>เปิดหน้าสินค้าที่สนใจแล้วกด "แชทกับผู้ขาย"</p>
            <Link to="/" className="btn btn-primary">ไปเลือกสินค้า</Link>
          </div>
        )}
        {data && rooms.length > 0 && shown.length === 0 && <p className="page-sub cs-note">ไม่พบห้องที่ตรงกับ "{q.trim()}"</p>}

        <ul className="cs-rooms">
          {shown.map((room) => {
            const active = String(room.id) === roomId
            return (
              <li key={room.id}>
                <Link
                  to={`/chats/${room.id}`}
                  className={`cs-room${active ? ' is-active' : ''}${room.unread > 0 ? ' has-unread' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {room.product.image
                    ? <img className="cs-thumb" src={room.product.image} alt="" />
                    : <div className="cs-thumb thumb-empty" aria-hidden="true" />}
                  <div className="cs-room-main">
                    <div className="cs-room-top">
                      <strong className="cs-name" title={room.other.name}>{displayName(room.other.name)}</strong>
                      {room.last_message_at && <span className="cs-time">{clock(room.last_message_at)}</span>}
                    </div>
                    <p className="cs-product-line">{room.product.title}</p>
                    <p className="cs-preview">{preview(room.last_message)}</p>
                  </div>
                  {room.unread > 0 && (
                    <span className="cs-dot" role="status" aria-label={`ยังไม่อ่าน ${room.unread} ข้อความ`} />
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </aside>

      <section className="cs-main" aria-label="บทสนทนา">
        <Outlet />
      </section>
    </div>
  )
}

// ฝั่งขวาตอนยังไม่ได้เลือกห้อง (จอ md ขึ้นไป)
export function ChatPlaceholder() {
  return (
    <div className="cs-placeholder">
      <p className="empty-title">เลือกห้องแชทเพื่อเริ่มสนทนา</p>
      <p>คุยตกลงราคา สภาพสินค้า และนัดรับของในมหาวิทยาลัย เริ่มแชทใหม่ได้จากหน้าสินค้า</p>
    </div>
  )
}
