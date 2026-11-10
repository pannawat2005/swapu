import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import Avatar from '../components/Avatar'
import Dropdown from '../components/Dropdown'
import MessageBubble from '../components/MessageBubble'
import ReportButton from '../components/ReportButton'
import { useChat } from '../chat'
import { useApi } from '../useApi'
import { TYPE_LABEL, dayKey, dayLabel, priceText, statusLabel, displayName } from '../utils'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024
const QUICK_REPLIES = ['ยังว่างอยู่ไหม', 'ลดราคาได้ไหม', 'นัดรับที่ไหนได้บ้าง']
const TIP_KEY = 'swapu_chat_tip'
const MAX_ROWS = 5

export default function ChatRoomPage() {
  const { id } = useParams()
  // key ทำให้เปลี่ยนห้องแล้วสถานะทุกอย่างรีเซ็ตเอง
  return <Room key={id} id={id} />
}

// ขยายช่องพิมพ์ตามจำนวนบรรทัด (1-5 บรรทัด เกินนั้นเลื่อนในช่อง)
function grow(el) {
  if (!el) return
  el.style.height = 'auto'
  const style = getComputedStyle(el)
  const line = parseFloat(style.lineHeight) || 24
  const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
  el.style.height = `${Math.min(el.scrollHeight, line * MAX_ROWS + pad)}px`
}

function Icon({ children }) {
  return <svg className="cs-icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
}

function Room({ id }) {
  const conv = useApi(`/conversations/${id}`)
  const chat = useChat(id)
  const [text, setText] = useState('')
  const [attachment, setAttachment] = useState(null) // { file, slip }
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [tip, setTip] = useState(() => localStorage.getItem(TIP_KEY) !== 'off')
  const logRef = useRef(null)
  const inputRef = useRef(null)
  const nearBottom = useRef(true)

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่ (ถ้าผู้ใช้ไม่ได้เลื่อนขึ้นไปอ่านข้อความเก่าอยู่)
  const count = chat.messages.length
  const lastMine = chat.messages[count - 1]?.mine
  useEffect(() => {
    const el = logRef.current
    if (el && (nearBottom.current || lastMine)) el.scrollTop = el.scrollHeight
  }, [count, lastMine, chat.loaded])

  if (conv.loading) return <p className="page-sub cs-note">กำลังโหลด…</p>
  if (conv.status === 403 || conv.status === 404) {
    return (
      <div className="cs-placeholder">
        <p className="empty-title">ไม่พบห้องแชทนี้</p>
        <Link to="/chats" className="btn btn-primary">กลับไปห้องแชททั้งหมด</Link>
      </div>
    )
  }
  if (conv.error || !conv.data) return <p className="notice notice-error cs-note" role="alert">{conv.error}</p>

  const c = conv.data.data
  const isBuyer = c.role === 'buyer'
  const blocked = Boolean(c.blocked_by_me)
  const canQuick = isBuyer && !blocked && c.product.status !== 'closed' && !c.product.deleted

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

  async function deliver({ body, image, slip }) {
    if (sending) return
    setSending(true)
    setError('')
    try {
      await chat.send({ body, image, slip })
      setText('')
      setAttachment(null)
      nearBottom.current = true
      if (inputRef.current) inputRef.current.style.height = ''
    } catch (err) {
      const fields = fieldErrors(err)
      setError(fields.body || fields.image || errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  function submit(e) {
    e?.preventDefault()
    const body = text.trim()
    if (!body && !attachment) return
    deliver({ body, image: attachment?.file, slip: attachment?.slip })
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

  async function toggleBlock() {
    if (!blocked && !window.confirm(`บล็อก ${c.other.name} ใช่ไหม\nทั้งสองฝ่ายจะส่งข้อความหากันไม่ได้ และเริ่มห้องแชทใหม่ไม่ได้ (เลิกบล็อกได้ทุกเมื่อ)`)) return
    setBusy(true)
    setError('')
    try {
      if (blocked) await api.delete(`/users/${c.other.id}/block`)
      else await api.put(`/users/${c.other.id}/block`)
      conv.reload()
    } catch (err) {
      setError(fieldErrors(err).user || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function closeTip() {
    localStorage.setItem(TIP_KEY, 'off')
    setTip(false)
  }

  // ใส่ป้ายคั่นวันระหว่างข้อความที่คนละวัน
  const items = []
  let prevDay = ''
  chat.messages.forEach((m) => {
    const day = dayKey(m.created_at)
    if (day !== prevDay) {
      items.push(<div key={`day-${m.id}`} className="day-sep"><span>{dayLabel(m.created_at)}</span></div>)
      prevDay = day
    }
    items.push(
      <MessageBubble key={m.id} message={m} read={m.id <= chat.otherReadId} onConfirm={confirmSlip} busy={busy} />,
    )
  })

  const canSend = (text.trim() !== '' || attachment !== null) && !sending

  return (
    <>
      <header className="cs-head">
        <Link to="/chats" className="cs-back" aria-label="กลับไปรายการแชท">‹</Link>
        <Avatar name={c.other.name} size={40} />
        <div className="cs-who">
          <Link to={`/users/${c.other.id}`} className="cs-who-name" title={c.other.name}>{displayName(c.other.name)}</Link>
          <span className="badge badge-line">{isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'}</span>
        </div>

        {c.product.deleted ? (
          <div className="cs-product cs-product-gone"><span>{c.product.title} (ลบแล้ว)</span></div>
        ) : (
          <Link to={`/products/${c.product.id}`} className="cs-product" aria-label={`ดูสินค้า ${c.product.title}`}>
            {c.product.image
              ? <img className="cs-product-img" src={c.product.image} alt="" />
              : <div className="cs-product-img thumb-empty" aria-hidden="true" />}
            <span className="cs-product-text">
              <strong>{c.product.title}</strong>
              <span className="card-meta">
                <span className={`badge badge-${c.product.type}`}>{TYPE_LABEL[c.product.type]}</span>{' '}
                {priceText(c.product)} · {statusLabel(c.product)}
              </span>
            </span>
          </Link>
        )}

        {c.can_sell && (
          <button type="button" className="btn btn-outline cs-sell" disabled={busy} onClick={sell}>
            ทำเครื่องหมายว่าขายแล้ว
          </button>
        )}

        <Dropdown label="ตัวเลือกของห้องแชท">
          {(close) => (
            <>
              <button type="button" role="menuitem" className="menu-item" onClick={() => { close(); setReporting(true) }}>
                รายงานการสนทนา
              </button>
              <button type="button" role="menuitem" className="menu-item menu-item-danger" disabled={busy} onClick={() => { close(); toggleBlock() }}>
                {blocked ? 'เลิกบล็อกผู้ใช้' : 'บล็อกผู้ใช้'}
              </button>
            </>
          )}
        </Dropdown>
      </header>

      {tip && (
        <div className="cs-tip" role="note">
          <svg className="cs-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>
          <span>ตรวจยอดเงินก่อนส่งของ และนัดรับในมหาวิทยาลัย</span>
          <button type="button" className="cs-tip-close" aria-label="ปิดคำแนะนำ" onClick={closeTip}>✕</button>
        </div>
      )}

      {c.sale === 'to_buyer' && (
        <p className="chat-banner chat-banner-ok" role="status">
          {isBuyer ? 'ผู้ขายยืนยันขายสินค้านี้ให้คุณแล้ว' : `ขายให้ ${c.buyer.name} แล้ว`}
          {' · '}
          <Link to={`/products/${c.product.id}`}>ให้คะแนน{isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'}ที่หน้าสินค้า</Link>
        </p>
      )}
      {c.sale === 'to_other' && <p className="chat-banner" role="status">สินค้านี้ขายให้ผู้ซื้อคนอื่นแล้ว</p>}

      {reporting && (
        <div className="cs-panel">
          <ReportButton inline targetType="conversation" targetId={Number(id)} onCancel={() => setReporting(false)} />
          <button type="button" className="link" onClick={() => setReporting(false)}>ปิด</button>
        </div>
      )}

      <div
        className="cs-log"
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="ข้อความในห้องแชท"
        onScroll={(e) => {
          const el = e.currentTarget
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }}
      >
        {chat.error && <p className="notice notice-error" role="alert">{chat.error}</p>}
        {!chat.loaded && <p className="page-sub">กำลังโหลดข้อความ…</p>}
        {chat.hasMore && (
          <button type="button" className="link chat-older" onClick={chat.loadOlder}>โหลดข้อความเก่ากว่านี้</button>
        )}
        {chat.loaded && chat.messages.length === 0 && (
          <div className="cs-empty-room">
            <p className="chat-empty">ยังไม่มีข้อความ ทักทายและสอบถามรายละเอียด สภาพสินค้า และนัดวันเวลาสถานที่รับของได้เลย</p>
            {canQuick && (
              <div className="quick-replies" role="group" aria-label="ข้อความด่วน">
                {QUICK_REPLIES.map((q) => (
                  <button key={q} type="button" className="chip" disabled={sending} onClick={() => deliver({ body: q })}>{q}</button>
                ))}
              </div>
            )}
          </div>
        )}
        {items}
      </div>

      {blocked ? (
        <div className="cs-blocked" role="status">
          <span>คุณบล็อก {c.other.name} อยู่ จึงส่งข้อความไม่ได้</span>
          <button type="button" className="btn btn-outline" disabled={busy} onClick={toggleBlock}>เลิกบล็อก</button>
        </div>
      ) : (
        <form className="cs-composer" onSubmit={submit} noValidate>
          {attachment && (
            <p className="chat-attachment">
              {attachment.slip ? 'สลิปโอนเงิน' : 'รูป'}: {attachment.file.name}
              <button type="button" className="link" onClick={() => setAttachment(null)}>เอาออก</button>
            </p>
          )}
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="cs-bar">
            <label className="icon-btn cs-attach" title="แนบรูป">
              <Icon><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></Icon>
              <span className="sr-only">แนบรูป</span>
              <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick(false)} />
            </label>
            {isBuyer && (
              <label className="icon-btn cs-attach" title="แนบสลิปโอนเงิน">
                <Icon><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2v-17z" /><path d="M9 8h6M9 12h6" /></Icon>
                <span className="sr-only">แนบสลิปโอนเงิน</span>
                <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick(true)} />
              </label>
            )}
            <textarea
              ref={inputRef}
              className="field cs-input"
              rows={1}
              maxLength={1000}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                grow(e.target)
              }}
              onKeyDown={onKeyDown}
              placeholder="พิมพ์ข้อความ..."
              aria-label="ข้อความ"
            />
            <button type="submit" className="cs-send" disabled={!canSend} aria-label="ส่งข้อความ" title="ส่ง">
              <Icon><path d="M4 12l16-8-6 16-3-6.5L4 12z" /></Icon>
            </button>
          </div>
        </form>
      )}
    </>
  )
}
