// ============================================================================
// ไฟล์: swapu-web/src/components/MessageBubble.jsx
// หน้าที่: ฟองข้อความ 1 อันในห้องแชท (ข้อความ, รูป, สลิปโอนเงิน, ข้อความระบบ)
// ใช้ที่หน้า: /chats/:id (ChatRoomPage.jsx) และ /admin/conversations/:id (AdminConversation.jsx)
// ============================================================================
import { useBlobUrl } from '../chat' // hook โหลดรูปส่วนตัว (ต้องแนบ token) มาแสดง

const time = (iso) => new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) // แปลงเวลาเป็น ชม:นาที

// รูปในแชท: โหลดผ่าน API เพราะไฟล์แชทเป็นไฟล์ส่วนตัว
function ChatImage({ path, alt }) {
  const { url, failed, loading } = useBlobUrl(path) // ดาวน์โหลดรูปแล้วได้ url ชั่วคราว

  if (failed) return <p className="msg error">เปิดรูปไม่ได้</p> // โหลดไม่สำเร็จ
  if (loading || !url) return <div className="chat-img chat-img-loading">กำลังโหลดรูป…</div> // กำลังโหลด

  return (
    // กดรูปแล้วเปิดแท็บใหม่ดูรูปเต็ม
    <a href={url} target="_blank" rel="noreferrer" className="chat-img-link">
      {/* ตัวรูป */}
      <img className="chat-img" src={url} alt={alt} />
    </a>
  )
}

// showSender: ใช้ตอนแอดมินดูบทสนทนา (ไม่มี "ข้อความของฉัน" จึงต้องบอกว่าใครพูด)
export default function MessageBubble({ message, showSender = false, read = false, onConfirm, busy }) {
  // ข้อความระบบ (เช่น "ผู้ขายยืนยันรับเงินแล้ว") แสดงตรงกลาง
  if (message.type === 'system') {
    return <div className="bubble-system">{message.body}</div>
  }

  const isSlip = message.type === 'slip' // เป็นสลิปโอนเงินหรือไม่
  return (
    // แถวข้อความ (is-mine = ข้อความของเรา ชิดขวา)
    <div className={`bubble-row ${message.mine ? 'is-mine' : ''}`}>
      {/* ตัวฟองข้อความ */}
      <div className={`bubble ${isSlip ? 'bubble-slip' : ''}`}>
        {/* ชื่อผู้ส่ง (เฉพาะโหมดแอดมิน) */}
        {showSender && <p className="bubble-sender">{message.sender.name}</p>}
        {/* ป้าย "สลิปโอนเงิน" */}
        {isSlip && <p className="bubble-tag">สลิปโอนเงิน</p>}
        {/* รูปแนบ (ถ้ามี) */}
        {message.file_url && <ChatImage path={message.file_url} alt={isSlip ? 'สลิปโอนเงิน' : 'รูปในแชท'} />}
        {/* ข้อความตัวอักษร (ถ้ามี) */}
        {message.body && <p className="bubble-text">{message.body}</p>}

        {/* สลิปที่ผู้ขายยืนยันแล้ว */}
        {isSlip && message.confirmed_at && <p className="bubble-ok">✓ ผู้ขายยืนยันได้รับเงินแล้ว</p>}
        {/* สลิปที่ยังไม่ยืนยัน และเราไม่ใช่คนที่กดยืนยันได้ (คือผู้ซื้อ) */}
        {isSlip && !message.confirmed_at && !message.can_confirm && (
          <p className="bubble-wait">รอผู้ขายตรวจสอบสลิป</p>
        )}
        {/* ปุ่มยืนยันรับเงิน (เฉพาะผู้ขาย — เซิร์ฟเวอร์บอกมาใน can_confirm) */}
        {message.can_confirm && (
          <button type="button" className="btn btn-primary bubble-confirm" disabled={busy} onClick={() => onConfirm(message)}>
            ยืนยันว่าได้รับเงินแล้ว
          </button>
        )}
        {/* เวลาส่ง + "อ่านแล้ว" ถ้าอีกฝ่ายอ่านข้อความของเราแล้ว */}
        <span className="bubble-time">{time(message.created_at)}{message.mine && read ? ' · อ่านแล้ว' : ''}</span>
      </div>
    </div>
  )
}
