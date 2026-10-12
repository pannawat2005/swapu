import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import MessageBubble from '../components/MessageBubble'
import ReportButton from '../components/ReportButton'
import { useChat } from '../chat'
import { useApi } from '../useApi'
import { TYPE_LABEL, priceText, statusLabel } from '../utils'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

export default function ChatRoomPage() {
  const { id } = useParams()
  // key ทำให้เปลี่ยนห้องแล้วสถานะทุกอย่างรีเซ็ตเอง
  return <Room key={id} id={id} />
}

function Room({ id }) {
  const conv = useApi(`/conversations/${id}`)
  const chat = useChat(id)
  const [text, setText] = useState('')
  const [attachment, setAttachment] = useState(null) // { file, slip }
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const logRef = useRef(null)
  const nearBottom = useRef(true)

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่ (ถ้าผู้ใช้ไม่ได้เลื่อนขึ้นไปอ่านข้อความเก่าอยู่)
  const count = chat.messages.length
  const lastMine = chat.messages[count - 1]?.mine
  useEffect(() => {
    const el = logRef.current
    if (el && (nearBottom.current || lastMine)) el.scrollTop = el.scrollHeight
  }, [count, lastMine, chat.loaded])

  if (conv.loading) return <p className="page-sub">กำลังโหลด…</p>
  if (conv.status === 403 || conv.status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบห้องแชทนี้</p>
        <Link to="/chats" className="btn btn-primary">กลับไปห้องแชททั้งหมด</Link>
      </div>
    )
  }
  if (conv.error || !conv.data) return <p className="notice notice-error" role="alert">{conv.error}</p>

  const c = conv.data.data
  const isBuyer = c.role === 'buyer'

  function pick(slip) {
    return (e) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      if (!IMAGE_TYPES.includes(file.type)) return setError('ใช้ได้เฉพาะรูป JPG, PNG, WebP')
      if (file.size > MAX_BYTES) return setError('รูปต้องไม่เกิน 5 MB')
      setError('')
      setAttachment({ file, slip })
    }
  }

  async function submit(e) {
    e?.preventDefault()
    const body = text.trim()
    if (sending || (!body && !attachment)) return
    setSending(true)
    setError('')
    try {
      await chat.send({ body, image: attachment?.file, slip: attachment?.slip })
      setText('')
      setAttachment(null)
      nearBottom.current = true
    } catch (err) {
      const fields = fieldErrors(err)
      setError(fields.body || fields.image || errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  function onKeyDown(e) {
    // Enter ส่ง / Shift+Enter ขึ้นบรรทัดใหม่ (ไม่ส่งตอนกำลังเลือกคำจากแป้นพิมพ์ภาษาไทย)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
  }

  async function confirmSlip(message) {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/messages/${message.id}/confirm`)
      chat.merge([data])
      chat.poll()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function sell() {
    if (!window.confirm(`ยืนยันขาย "${c.product.title}" ให้ ${c.buyer.name} ใช่ไหม\nประกาศจะถูกปิดเป็น "ขายแล้ว" และทั้งสองฝ่ายให้คะแนนกันได้`)) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/conversations/${id}/sell`)
      conv.reload()
      chat.poll()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const productLink = c.product.deleted
    ? <span>{c.product.title} (ลบแล้ว)</span>
    : <Link to={`/products/${c.product.id}`} className="row-title">{c.product.title}</Link>

  return (
    <>
      <Link to="/chats" className="crumb">← ห้องแชททั้งหมด</Link>

      <section className="chat" aria-label={`แชทเรื่อง ${c.product.title}`}>
        <header className="chat-head">
          {c.product.image
            ? <img className="thumb thumb-sm" src={c.product.image} alt="" />
            : <div className="thumb thumb-sm thumb-empty" aria-hidden="true" />}
          <div className="chat-head-main">
            {productLink}
            <p className="card-meta">
              <span className={`badge badge-${c.product.type}`}>{TYPE_LABEL[c.product.type]}</span>{' '}
              {priceText(c.product)} · {statusLabel(c.product)}
            </p>
            <p className="card-meta">
              คุยกับ <Link to={`/users/${c.other.id}`}>{c.other.name}</Link> ({isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'})
            </p>
          </div>
          {c.can_sell && (
            <button type="button" className="btn btn-primary" disabled={busy} onClick={sell}>
              ขายให้ {c.buyer.name}
            </button>
          )}
        </header>

        {c.sale === 'to_buyer' && (
          <p className="chat-banner chat-banner-ok" role="status">
            {isBuyer ? 'ผู้ขายยืนยันขายสินค้านี้ให้คุณแล้ว' : `ขายให้ ${c.buyer.name} แล้ว`}
            {' · '}
            <Link to={`/products/${c.product.id}`}>ให้คะแนน{isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'}ที่หน้าสินค้า</Link>
          </p>
        )}
        {c.sale === 'to_other' && (
          <p className="chat-banner" role="status">สินค้านี้ขายให้ผู้ซื้อคนอื่นแล้ว</p>
        )}
        <p className="chat-safety">
          การโอนเงินเป็นเรื่องระหว่างคุณกับคู่สนทนา ระบบไม่ได้ตรวจสอบสลิป ผู้ขายควรเช็กยอดเข้าบัญชีก่อนส่งมอบของ
          และนัดรับของในมหาวิทยาลัย
        </p>

        <div
          className="chat-log"
          ref={logRef}
          onScroll={(e) => {
            const el = e.currentTarget
            nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
          }}
          aria-live="polite"
        >
          {chat.error && <p className="notice notice-error" role="alert">{chat.error}</p>}
          {!chat.loaded && <p className="page-sub">กำลังโหลดข้อความ…</p>}
          {chat.hasMore && (
            <button type="button" className="link chat-older" onClick={chat.loadOlder}>โหลดข้อความเก่ากว่านี้</button>
          )}
          {chat.loaded && chat.messages.length === 0 && (
            <p className="chat-empty">ยังไม่มีข้อความ ทักทายและสอบถามรายละเอียด ราคา สภาพสินค้า และนัดวันเวลาสถานที่รับของได้เลย</p>
          )}
          {chat.messages.map((m) => (
            <MessageBubble key={m.id} message={m} onConfirm={confirmSlip} busy={busy} />
          ))}
        </div>

        <form className="chat-composer" onSubmit={submit} noValidate>
          {attachment && (
            <p className="chat-attachment">
              {attachment.slip ? 'สลิปโอนเงิน' : 'รูป'}: {attachment.file.name}
              <button type="button" className="link" onClick={() => setAttachment(null)}>เอาออก</button>
            </p>
          )}
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="chat-input-row">
            <textarea
              className="field"
              rows={2}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="พิมพ์ข้อความ… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"
              aria-label="ข้อความ"
            />
            <button className="btn btn-primary" type="submit" disabled={sending}>{sending ? 'กำลังส่ง…' : 'ส่ง'}</button>
          </div>
          <div className="chat-tools">
            <label className="btn btn-outline chat-attach">
              แนบรูป
              <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick(false)} />
            </label>
            {isBuyer && (
              <label className="btn btn-outline chat-attach">
                แนบสลิปโอนเงิน
                <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick(true)} />
              </label>
            )}
          </div>
        </form>
      </section>

      <ReportButton targetType="conversation" targetId={Number(id)} label="รายงานการสนทนานี้" />
    </>
  )
}
