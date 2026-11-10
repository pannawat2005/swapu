import { Link, useParams } from 'react-router-dom'
import MessageBubble from '../../components/MessageBubble'
import { useApi } from '../../useApi'
import { TYPE_LABEL, priceText } from '../../utils'

// แอดมินอ่านบทสนทนาได้เฉพาะห้องที่มีผู้ใช้กดรายงาน (เซิร์ฟเวอร์ตรวจ ถ้าไม่มีรายงานจะได้ 403)
export default function AdminConversation() {
  const { id } = useParams()
  const { data, error, status, loading } = useApi(`/admin/conversations/${id}`)

  if (loading) return <p className="page-sub">กำลังโหลด…</p>
  if (status === 403) {
    return (
      <div className="empty empty-chat">
        <p className="empty-title">เปิดดูห้องแชทนี้ไม่ได้</p>
        <p>แอดมินอ่านได้เฉพาะแชทที่มีผู้ใช้กดรายงาน</p>
        <Link to="/admin/reports" className="btn btn-primary">กลับไปหน้ารายงาน</Link>
      </div>
    )
  }
  if (error || !data) return <p className="notice notice-error" role="alert">{error}</p>

  const { conversation: c, messages } = data

  return (
    <>
      <Link to="/admin/reports" className="crumb">← กลับไปหน้ารายงาน</Link>
      <section className="chat">
        <header className="chat-head">
          <div className="chat-head-main">
            <strong>แชทเรื่อง {c.product.title}</strong>
            <p className="card-meta">
              <span className={`badge badge-${c.product.type}`}>{TYPE_LABEL[c.product.type]}</span> {priceText(c.product)}
            </p>
            <p className="card-meta">
              ผู้ซื้อ: <Link to={`/users/${c.buyer.id}`}>{c.buyer.name}</Link> · ผู้ขาย: <Link to={`/users/${c.seller.id}`}>{c.seller.name}</Link>
            </p>
          </div>
        </header>
        <p className="chat-safety">โหมดอ่านอย่างเดียว เปิดได้เพราะมีผู้ใช้รายงานห้องนี้ ({messages.length} ข้อความ)</p>
        <div className="chat-log chat-log-admin">
          {messages.length === 0 && <p className="chat-empty">ยังไม่มีข้อความในห้องนี้</p>}
          {messages.map((m) => <MessageBubble key={m.id} message={m} showSender />)}
        </div>
      </section>
    </>
  )
}
