import { useBlobUrl } from '../chat'

const time = (iso) => new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })

function ChatImage({ path, alt }) {
  const { url, failed, loading } = useBlobUrl(path)

  if (failed) return <p className="msg error">เปิดรูปไม่ได้</p>
  if (loading || !url) return <div className="chat-img chat-img-loading">กำลังโหลดรูป…</div>

  return (
    <a href={url} target="_blank" rel="noreferrer" className="chat-img-link">
      <img className="chat-img" src={url} alt={alt} />
    </a>
  )
}

// showSender: ใช้ตอนแอดมินดูบทสนทนา (ไม่มี "ข้อความของฉัน" จึงต้องบอกว่าใครพูด)
export default function MessageBubble({ message, showSender = false, read = false, onConfirm, busy }) {
  if (message.type === 'system') {
    return <div className="bubble-system">{message.body}</div>
  }

  const isSlip = message.type === 'slip'
  return (
    <div className={`bubble-row ${message.mine ? 'is-mine' : ''}`}>
      <div className={`bubble ${isSlip ? 'bubble-slip' : ''}`}>
        {showSender && <p className="bubble-sender">{message.sender.name}</p>}
        {isSlip && <p className="bubble-tag">สลิปโอนเงิน</p>}
        {message.file_url && <ChatImage path={message.file_url} alt={isSlip ? 'สลิปโอนเงิน' : 'รูปในแชท'} />}
        {message.body && <p className="bubble-text">{message.body}</p>}

        {isSlip && message.confirmed_at && <p className="bubble-ok">✓ ผู้ขายยืนยันได้รับเงินแล้ว</p>}
        {isSlip && !message.confirmed_at && !message.can_confirm && (
          <p className="bubble-wait">รอผู้ขายตรวจสอบสลิป</p>
        )}
        {message.can_confirm && (
          <button type="button" className="btn btn-primary bubble-confirm" disabled={busy} onClick={() => onConfirm(message)}>
            ยืนยันว่าได้รับเงินแล้ว
          </button>
        )}
        <span className="bubble-time">{time(message.created_at)}{message.mine && read ? ' · อ่านแล้ว' : ''}</span>
      </div>
    </div>
  )
}
