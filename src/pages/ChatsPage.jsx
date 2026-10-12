import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../useApi'
import { TYPE_LABEL, dateText, priceText } from '../utils'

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

export default function ChatsPage() {
  const { data, error, loading, reload } = useApi('/conversations', { keepPrevious: true })
  const reloadRef = useRef(reload)
  useEffect(() => {
    reloadRef.current = reload
  })
  useEffect(() => {
    const timer = setInterval(() => reloadRef.current(), POLL_MS)
    return () => clearInterval(timer)
  }, [])

  const rooms = data?.data || []

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">แชท</h1>
        <p className="page-sub">คุยตกลงราคา สภาพสินค้า และนัดรับของ เริ่มแชทได้จากหน้าสินค้า</p>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {data && rooms.length === 0 && (
        <div className="empty">
          <p className="empty-title">ยังไม่มีห้องแชท</p>
          <p>เปิดหน้าสินค้าที่สนใจแล้วกด "แชทกับผู้ขาย"</p>
          <Link to="/" className="btn btn-primary">ไปเลือกสินค้า</Link>
        </div>
      )}

      <ul className="rows">
        {rooms.map((room) => (
          <li key={room.id}>
            <Link to={`/chats/${room.id}`} className={`room ${room.unread > 0 ? 'has-unread' : ''}`}>
              {room.product.image
                ? <img className="thumb thumb-sm" src={room.product.image} alt="" />
                : <div className="thumb thumb-sm thumb-empty" aria-hidden="true" />}
              <div className="room-main">
                <div className="room-top">
                  <strong>{room.other.name}</strong>
                  <span className="badge badge-line">{room.role === 'buyer' ? 'คุณเป็นผู้ซื้อ' : 'คุณเป็นผู้ขาย'}</span>
                  {room.last_message_at && <span className="card-meta room-time">{clock(room.last_message_at)}</span>}
                </div>
                <p className="room-product">
                  <span className={`badge badge-${room.product.type}`}>{TYPE_LABEL[room.product.type]}</span>{' '}
                  {room.product.title} · {priceText(room.product)}
                </p>
                <p className="room-preview">{preview(room.last_message)}</p>
              </div>
              {room.unread > 0 && (
                <span className="nav-badge" role="status" aria-label={`ยังไม่อ่าน ${room.unread} ข้อความ`}>{room.unread}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
