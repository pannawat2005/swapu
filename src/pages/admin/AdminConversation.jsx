// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminConversation.jsx
// หน้าที่: หน้าแอดมินอ่านห้องแชทที่ถูกรายงาน (อ่านอย่างเดียว)
// URL: /admin/conversations/:id   (เข้าจากปุ่มในหน้า /admin/reports)
// API ที่ใช้: GET /api/admin/conversations/{id}
// ============================================================================
import { Link, useParams } from 'react-router-dom' // ลิงก์ + อ่านค่า :id จาก URL
import MessageBubble from '../../components/MessageBubble' // ฟองข้อความ
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import { TYPE_LABEL, priceText } from '../../utils' // ป้ายชื่อประเภท (ขาย/เช่า) และตัวจัดรูปแบบราคา

// แอดมินอ่านบทสนทนาได้เฉพาะห้องที่มีผู้ใช้กดรายงาน (เซิร์ฟเวอร์ตรวจ ถ้าไม่มีรายงานจะได้ 403)
export default function AdminConversation() {
  const { id } = useParams() // รหัสห้องแชทจาก URL
  const { data, error, status, loading } = useApi(`/admin/conversations/${id}`) // ดึงห้องแชท + ข้อความ

  if (loading) return <p className="page-sub">กำลังโหลด…</p> // กำลังโหลด
  // 403 = ห้องนี้ไม่มีรายงาน แอดมินไม่มีสิทธิ์อ่าน
  if (status === 403) {
    return (
      <div className="empty empty-chat">
        {/* หัวข้อ */}
        <p className="empty-title">เปิดดูห้องแชทนี้ไม่ได้</p>
        {/* เหตุผล */}
        <p>แอดมินอ่านได้เฉพาะแชทที่มีผู้ใช้กดรายงาน</p>
        {/* ปุ่มกลับ */}
        <Link to="/admin/reports" className="btn btn-primary">กลับไปหน้ารายงาน</Link>
      </div>
    )
  }
  if (error || !data) return <p className="notice notice-error" role="alert">{error}</p> // error อื่นๆ

  const { conversation: c, messages } = data // แยกข้อมูลห้อง (c) และรายการข้อความ

  return (
    <>
      {/* ลิงก์กลับหน้ารายงาน */}
      <Link to="/admin/reports" className="crumb">← กลับไปหน้ารายงาน</Link>
      {/* กล่องแชท */}
      <section className="chat">
        {/* หัวห้องแชท */}
        <header className="chat-head">
          {/* ข้อมูลหลักของห้อง */}
          <div className="chat-head-main">
            {/* ชื่อสินค้าที่คุยกัน */}
            <strong>แชทเรื่อง {c.product.title}</strong>
            {/* ป้ายขาย/เช่า + ราคา */}
            <p className="card-meta">
              <span className={`badge badge-${c.product.type}`}>{TYPE_LABEL[c.product.type]}</span> {priceText(c.product)}
            </p>
            {/* ลิงก์ไปโปรไฟล์ผู้ซื้อและผู้ขาย */}
            <p className="card-meta">
              ผู้ซื้อ: <Link to={`/users/${c.buyer.id}`}>{c.buyer.name}</Link> · ผู้ขาย: <Link to={`/users/${c.seller.id}`}>{c.seller.name}</Link>
            </p>
          </div>
        </header>
        {/* แถบแจ้งว่าเป็นโหมดอ่านอย่างเดียว */}
        <p className="chat-safety">โหมดอ่านอย่างเดียว เปิดได้เพราะมีผู้ใช้รายงานห้องนี้ ({messages.length} ข้อความ)</p>
        {/* รายการข้อความ */}
        <div className="chat-log chat-log-admin">
          {/* ห้องว่าง */}
          {messages.length === 0 && <p className="chat-empty">ยังไม่มีข้อความในห้องนี้</p>}
          {/* แสดงทุกข้อความ พร้อมชื่อผู้ส่ง */}
          {messages.map((m) => <MessageBubble key={m.id} message={m} showSender />)}
        </div>
      </section>
    </>
  )
}
