// ============================================================================
// ไฟล์: swapu-web/src/pages/ChatRoomPage.jsx
// หน้าที่: หน้าห้องแชท 1 ห้อง (คุยเรื่องสินค้า 1 ชิ้น ระหว่างผู้ซื้อกับผู้ขาย)
//         - ส่งข้อความ / รูป / สลิปโอนเงิน (ผู้ซื้อ), ข้อความด่วน, แสดง "อ่านแล้ว", ป้ายคั่นวัน
//         - ผู้ขาย: ยืนยันรับเงินจากสลิป, ทำเครื่องหมายว่าขายแล้วให้ผู้ซื้อคนนี้
//         - เมนู ⋯: รายงานการสนทนา, บล็อก/เลิกบล็อกผู้ใช้
//         - สินค้าให้เช่า: การ์ดรายการเช่าปักไว้บนสุด รับ/ปฏิเสธ/ส่งมอบ/คืนของ/ให้คะแนนได้ในแชทเลย
//         - สินค้าขาย: การ์ดคำขอซื้อ (ผู้ซื้อกด "ขอซื้อ" -> ผู้ขายกด "ขายให้คนนี้" หรือปฏิเสธ)
// URL: /chats/:id   (แสดงอยู่ในคอลัมน์ขวาของหน้า /chats — ไฟล์ ChatsPage.jsx)
// API ที่ใช้: GET /api/conversations/{id}, GET/POST /api/conversations/{id}/messages,
//            POST /api/messages/{id}/confirm, POST /api/conversations/{id}/sell, PUT/DELETE /api/users/{id}/block
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React
import { Link, useParams } from 'react-router-dom' // ลิงก์, อ่าน :id
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import Avatar from '../components/Avatar' // รูปโปรไฟล์
import Dropdown from '../components/Dropdown' // เมนู ⋯
import MessageBubble from '../components/MessageBubble' // ฟองข้อความ
import RentalChatCard from '../components/RentalChatCard' // การ์ดรายการเช่าในแชท
import ReportButton from '../components/ReportButton' // ฟอร์มรายงาน
import { useChat } from '../chat' // hook ระบบแชท (โหลด/ดึงใหม่/ส่ง)
import { useConfirm } from '../feedback' // กล่องยืนยัน
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { STATUS_LABELS, TYPE_LABEL, baht, dayKey, dayLabel, priceText, statusLabel, displayName } from '../utils' // ตัวช่วยต่างๆ

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] // ชนิดรูปที่ส่งได้
const MAX_BYTES = 5 * 1024 * 1024 // รูปไม่เกิน 5 MB
const QUICK_REPLIES = ['ยังว่างอยู่ไหม', 'ลดราคาได้ไหม', 'นัดรับที่ไหนได้บ้าง'] // ข้อความด่วน (ห้องว่าง)
const TIP_KEY = 'swapu_chat_tip' // ช่องจำว่าปิดคำแนะนำความปลอดภัยแล้ว
const MAX_ROWS = 5 // ช่องพิมพ์สูงสุด 5 บรรทัด

export default function ChatRoomPage() {
  const { id } = useParams() // รหัสห้องจาก URL
  // key ทำให้เปลี่ยนห้องแล้วสถานะทุกอย่างรีเซ็ตเอง
  return <Room key={id} id={id} />
}

// ขยายช่องพิมพ์ตามจำนวนบรรทัด (1-5 บรรทัด เกินนั้นเลื่อนในช่อง)
function grow(el) {
  if (!el) return
  el.style.height = 'auto' // รีเซ็ตความสูงก่อนวัด
  const style = getComputedStyle(el) // อ่านสไตล์จริง
  const line = parseFloat(style.lineHeight) || 24 // ความสูงต่อบรรทัด
  const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) // ระยะขอบบน+ล่าง
  el.style.height = `${Math.min(el.scrollHeight, line * MAX_ROWS + pad)}px` // ตั้งความสูง (ไม่เกิน 5 บรรทัด)
}

// กรอบไอคอน svg
function Icon({ children }) {
  return <svg className="cs-icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
}

// เนื้อหาห้องแชท
function Room({ id }) {
  const conv = useApi(`/conversations/${id}`) // ข้อมูลห้อง (สินค้า, อีกฝ่าย, สิทธิ์)
  const chat = useChat(id) // ข้อความในห้อง
  const [text, setText] = useState('') // ข้อความที่กำลังพิมพ์
  const [attachment, setAttachment] = useState(null) // { file, slip }
  const [sending, setSending] = useState(false) // กำลังส่ง
  const [error, setError] = useState('') // error
  const [busy, setBusy] = useState(false) // กำลังทำรายการอื่น (ยืนยันสลิป/ขาย/บล็อก)
  const confirm = useConfirm() // กล่องยืนยัน
  const [reporting, setReporting] = useState(false) // เปิดฟอร์มรายงานอยู่
  const [tip, setTip] = useState(() => localStorage.getItem(TIP_KEY) !== 'off') // แสดงคำแนะนำความปลอดภัย
  const logRef = useRef(null) // อ้างอิงกล่องข้อความ (ไว้เลื่อน)
  const inputRef = useRef(null) // อ้างอิงช่องพิมพ์
  const nearBottom = useRef(true) // ผู้ใช้อยู่ใกล้ล่างสุดไหม

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่ (ถ้าผู้ใช้ไม่ได้เลื่อนขึ้นไปอ่านข้อความเก่าอยู่)
  const count = chat.messages.length // จำนวนข้อความ
  const lastMine = chat.messages[count - 1]?.mine // ข้อความล่าสุดเป็นของเราไหม
  useEffect(() => {
    const el = logRef.current
    if (el && (nearBottom.current || lastMine)) el.scrollTop = el.scrollHeight // เลื่อนลงล่างสุด
  }, [count, lastMine, chat.loaded])

  // มีข้อความระบบใหม่ (เช่น อีกฝ่ายกดรับคำขอเช่า) ให้โหลดข้อมูลห้องใหม่ การ์ดการเช่าจะอัปเดตสถานะเอง
  const lastSystemId = chat.messages.reduce((max, m) => (m.type === 'system' && m.id > max ? m.id : max), 0) // id ข้อความระบบล่าสุด
  const reloadConv = useRef(conv.reload) // เก็บฟังก์ชันโหลดห้องล่าสุด
  useEffect(() => {
    reloadConv.current = conv.reload
  })
  const seenSystemId = useRef(0) // ข้อความระบบล่าสุดที่เห็นแล้ว
  useEffect(() => {
    if (!lastSystemId) return
    if (seenSystemId.current && lastSystemId > seenSystemId.current) reloadConv.current() // มีข้อความระบบใหม่หลังเปิดห้อง
    seenSystemId.current = lastSystemId
  }, [lastSystemId])

  if (conv.loading) return <p className="page-sub cs-note">กำลังโหลด…</p> // กำลังโหลด
  // ไม่ใช่สมาชิกห้อง หรือไม่มีห้องนี้
  if (conv.status === 403 || conv.status === 404) {
    return (
      <div className="cs-placeholder">
        <p className="empty-title">ไม่พบห้องแชทนี้</p>
        <Link to="/chats" className="btn btn-primary">กลับไปห้องแชททั้งหมด</Link>
      </div>
    )
  }
  if (conv.error || !conv.data) return <p className="notice notice-error cs-note" role="alert">{conv.error}</p> // error อื่น

  const c = conv.data.data // ข้อมูลห้อง
  const rentals = conv.data.rentals || [] // การ์ดรายการเช่าของห้องนี้ (สินค้าให้เช่า)
  const isBuyer = c.role === 'buyer' // เราเป็นผู้ซื้อไหม
  const blocked = Boolean(c.blocked_by_me) // เราบล็อกอีกฝ่ายอยู่ไหม
  const canQuick = isBuyer && !blocked && c.product.status !== 'closed' && !c.product.deleted // แสดงข้อความด่วนได้ไหม

  // ตัวสร้าง onChange ของช่องเลือกไฟล์ (slip = true คือสลิปโอนเงิน)
  function pick(slip) {
    return (e) => {
      const file = e.target.files?.[0] // ไฟล์ที่เลือก
      e.target.value = '' // ล้างค่า ให้เลือกไฟล์เดิมซ้ำได้
      if (!file) return
      if (!IMAGE_TYPES.includes(file.type)) return setError('ใช้ได้เฉพาะรูป JPG, PNG, WebP') // ชนิดไม่ถูก
      if (file.size > MAX_BYTES) return setError('รูปต้องไม่เกิน 5 MB') // ใหญ่เกิน
      setError('')
      setAttachment({ file, slip }) // เก็บไฟล์แนบ
    }
  }

  // ส่งข้อความ (ข้อความ / รูป / สลิป)
  async function deliver({ body, image, slip }) {
    if (sending) return // กำลังส่งอยู่
    setSending(true)
    setError('')
    try {
      await chat.send({ body, image, slip }) // ส่งไปหลังบ้าน
      setText('') // ล้างช่องพิมพ์
      setAttachment(null) // ล้างไฟล์แนบ
      nearBottom.current = true // ให้เลื่อนลงล่างสุด
      if (inputRef.current) inputRef.current.style.height = '' // คืนความสูงช่องพิมพ์
    } catch (err) {
      const fields = fieldErrors(err)
      setError(fields.body || fields.image || errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  // กดส่ง (ปุ่มหรือ Enter)
  function submit(e) {
    e?.preventDefault()
    const body = text.trim() // ข้อความตัดช่องว่าง
    if (!body && !attachment) return // ไม่มีอะไรให้ส่ง
    deliver({ body, image: attachment?.file, slip: attachment?.slip })
  }

  // คีย์บอร์ดในช่องพิมพ์
  function onKeyDown(e) {
    // Enter ส่ง / Shift+Enter ขึ้นบรรทัดใหม่ (ไม่ส่งตอนกำลังเลือกคำจากแป้นพิมพ์ภาษาไทย)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
  }

  // ผู้ขายกดยืนยันว่าได้รับเงินจากสลิป
  async function confirmSlip(message) {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/messages/${message.id}/confirm`) // ยืนยันสลิป
      chat.merge([data]) // อัปเดตฟองสลิป
      chat.poll() // ดึงข้อความระบบที่เพิ่งเกิด
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ผู้ขายกด "ทำเครื่องหมายว่าขายแล้ว" ให้ผู้ซื้อคนนี้
  async function sell() {
    const ok = await confirm({
      title: `ขาย "${c.product.title}" ให้ ${c.buyer.name}?`, // หัวข้อ
      message: `ประกาศจะถูกปิดเป็น "${STATUS_LABELS.closed.sale}" และทั้งสองฝ่ายให้คะแนนกันได้`, // คำอธิบาย
      confirmLabel: 'ยืนยันขาย', // ปุ่ม
    })
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/conversations/${id}/sell`) // ปิดการขาย
      conv.reload() // โหลดข้อมูลห้องใหม่
      chat.poll() // ดึงข้อความระบบ
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ผู้ซื้อกด "ขอซื้อ" ในห้องแชท
  async function requestPurchase() {
    setBusy(true)
    setError('')
    try {
      await api.post(`/products/${c.product.id}/purchase-request`) // ส่งคำขอซื้อ
      conv.reload() // แสดงการ์ดคำขอ
      chat.poll() // ดึงข้อความระบบ
    } catch (err) {
      setError(fieldErrors(err).product || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ยกเลิกคำขอซื้อ (ผู้ซื้อ) / ปฏิเสธ (ผู้ขาย)
  async function cancelPurchase() {
    const ok = await confirm(isBuyer
      ? { title: 'ยกเลิกคำขอซื้อ?', message: 'ผู้ขายจะเห็นข้อความว่าคุณยกเลิกแล้ว', confirmLabel: 'ยกเลิกคำขอ', cancelLabel: 'ไม่ยกเลิก', danger: true }
      : { title: `ปฏิเสธคำขอซื้อของ ${c.buyer.name}?`, message: 'ประกาศยังแสดงในตลาดตามปกติ', confirmLabel: 'ปฏิเสธ', danger: true })
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/conversations/${id}/purchase-request/cancel`)
      conv.reload()
      chat.poll()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // บล็อก / เลิกบล็อกอีกฝ่าย
  async function toggleBlock() {
    // จะบล็อก: ถามยืนยันก่อน
    if (!blocked && !(await confirm({
      title: `บล็อก ${c.other.name}?`,
      message: 'ทั้งสองฝ่ายจะส่งข้อความหากันไม่ได้ และเริ่มห้องแชทใหม่ไม่ได้ (เลิกบล็อกได้ทุกเมื่อ)',
      confirmLabel: 'บล็อก',
      danger: true,
    }))) return
    setBusy(true)
    setError('')
    try {
      if (blocked) await api.delete(`/users/${c.other.id}/block`) // เลิกบล็อก
      else await api.put(`/users/${c.other.id}/block`) // บล็อก
      conv.reload() // โหลดข้อมูลห้องใหม่
    } catch (err) {
      setError(fieldErrors(err).user || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ปิดคำแนะนำความปลอดภัย (จำไว้ ไม่แสดงอีก)
  function closeTip() {
    localStorage.setItem(TIP_KEY, 'off')
    setTip(false)
  }

  // ใส่ป้ายคั่นวันระหว่างข้อความที่คนละวัน
  const items = [] // สิ่งที่จะแสดงในกล่องข้อความ
  let prevDay = '' // วันของข้อความก่อนหน้า
  chat.messages.forEach((m) => {
    const day = dayKey(m.created_at) // วันของข้อความนี้
    // เปลี่ยนวัน: ใส่ป้าย "วันนี้ / เมื่อวาน / วันที่"
    if (day !== prevDay) {
      items.push(<div key={`day-${m.id}`} className="day-sep"><span>{dayLabel(m.created_at)}</span></div>)
      prevDay = day
    }
    // ฟองข้อความ (read = อีกฝ่ายอ่านแล้ว)
    items.push(
      <MessageBubble key={m.id} message={m} read={m.id <= chat.otherReadId} onConfirm={confirmSlip} busy={busy} />,
    )
  })

  const canSend = (text.trim() !== '' || attachment !== null) && !sending // ปุ่มส่งกดได้ไหม

  return (
    <>
      {/* หัวห้องแชท */}
      <header className="cs-head">
        {/* ปุ่มย้อนกลับ (มือถือ) */}
        <Link to="/chats" className="cs-back" aria-label="กลับไปรายการแชท">‹</Link>
        {/* รูปอีกฝ่าย */}
        <Avatar name={c.other.name} size={40} />
        {/* ชื่ออีกฝ่าย + บทบาท */}
        <div className="cs-who">
          <Link to={`/users/${c.other.id}`} className="cs-who-name" title={c.other.name}>{displayName(c.other.name)}</Link>
          <span className="badge badge-line">{isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'}</span>
        </div>

        {/* การ์ดสินค้าที่คุยกัน */}
        {c.product.deleted ? (
          // สินค้าถูกลบแล้ว
          <div className="cs-product cs-product-gone"><span>{c.product.title} (ลบแล้ว)</span></div>
        ) : (
          // ลิงก์ไปหน้าสินค้า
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

        {/* ปุ่มขายแล้ว (เฉพาะผู้ขายที่ขายได้ — เซิร์ฟเวอร์บอกใน can_sell) */}
        {c.can_sell && !c.purchase_requested && (
          <button type="button" className="btn btn-outline cs-sell" disabled={busy} onClick={sell}>
            ทำเครื่องหมายว่าขายแล้ว
          </button>
        )}

        {/* เมนู ⋯ */}
        <Dropdown label="ตัวเลือกของห้องแชท">
          {(close) => (
            <>
              {/* รายงานการสนทนา */}
              <button type="button" role="menuitem" className="menu-item" onClick={() => { close(); setReporting(true) }}>
                รายงานการสนทนา
              </button>
              {/* บล็อก / เลิกบล็อก */}
              <button type="button" role="menuitem" className="menu-item menu-item-danger" disabled={busy} onClick={() => { close(); toggleBlock() }}>
                {blocked ? 'เลิกบล็อกผู้ใช้' : 'บล็อกผู้ใช้'}
              </button>
            </>
          )}
        </Dropdown>
      </header>

      {/* คำแนะนำความปลอดภัย */}
      {tip && (
        <div className="cs-tip" role="note">
          <svg className="cs-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>
          <span>ตรวจยอดเงินก่อนส่งของ และนัดรับในมหาวิทยาลัย</span>
          <button type="button" className="cs-tip-close" aria-label="ปิดคำแนะนำ" onClick={closeTip}>✕</button>
        </div>
      )}

      {/* การ์ดรายการเช่า (ทำรายการในแชทได้เลย) */}
      {rentals.map((r) => (
        <RentalChatCard key={r.id} rental={r} otherName={c.other.name} onChanged={() => { conv.reload(); chat.poll() }} />
      ))}

      {/* การ์ดคำขอซื้อ (ของขาย ที่ผู้ซื้อกด "ขอซื้อ" ไว้) */}
      {c.purchase_requested && c.sale === 'none' && (
        <section className="cs-rental" aria-label="คำขอซื้อ">
          <div className="cs-rental-top">
            <strong>ขอซื้อ {c.product.title}</strong>
            <span className="cs-rental-total">{baht(c.product.price)}</span>
            <span className="badge badge-warn">กำลังทำรายการ · รอผู้ขายยืนยัน</span>
          </div>
          <p className="card-meta">
            {isBuyer ? 'ตกลงราคาและนัดรับของกันในแชทนี้ ผู้ขายจะกด "ขายให้คนนี้" เมื่อขายให้คุณ' : 'ตกลงราคาและนัดรับของในแชท แล้วกด "ขายให้คนนี้" รายการจะขึ้นในประวัติการซื้อขายของทั้งสองฝ่าย'}
          </p>
          <div className="rental-actions">
            {c.can_sell && <button type="button" className="btn btn-primary" disabled={busy} onClick={sell}>ขายให้คนนี้</button>}
            <button type="button" className="btn btn-danger" disabled={busy} onClick={cancelPurchase}>{isBuyer ? 'ยกเลิกคำขอ' : 'ปฏิเสธ'}</button>
          </div>
        </section>
      )}
      {/* ผู้ซื้อที่ทักแชทไว้แต่ยังไม่ได้ขอซื้อ: ปุ่มขอซื้อ */}
      {isBuyer && c.product.type === 'sale' && !c.purchase_requested && c.sale === 'none' && c.product.status !== 'closed' && !c.product.deleted && !blocked && (
        <div className="cs-panel">
          <span className="card-meta">ตกลงกันได้แล้ว? ส่งคำขอซื้อให้ผู้ขายยืนยัน</span>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={requestPurchase}>ขอซื้อชิ้นนี้</button>
        </div>
      )}

      {/* แถบแจ้งว่าขายให้ผู้ซื้อคนนี้แล้ว */}
      {c.sale === 'to_buyer' && (
        <p className="chat-banner chat-banner-ok" role="status">
          {isBuyer ? 'ผู้ขายยืนยันขายสินค้านี้ให้คุณแล้ว' : `ขายให้ ${c.buyer.name} แล้ว`}
          {' · '}
          <Link to={isBuyer ? '/orders' : '/orders?tab=sales'}>ให้คะแนน{isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'}ที่ประวัติการซื้อขาย</Link>
        </p>
      )}
      {/* แถบแจ้งว่าขายให้คนอื่นไปแล้ว */}
      {c.sale === 'to_other' && <p className="chat-banner" role="status">สินค้านี้ขายให้ผู้ซื้อคนอื่นแล้ว</p>}

      {/* ฟอร์มรายงาน */}
      {reporting && (
        <div className="cs-panel">
          <ReportButton inline targetType="conversation" targetId={Number(id)} onCancel={() => setReporting(false)} />
          <button type="button" className="link" onClick={() => setReporting(false)}>ปิด</button>
        </div>
      )}

      {/* กล่องข้อความ */}
      <div
        className="cs-log" // class
        ref={logRef} // อ้างอิง
        role="log" // บันทึกข้อความ
        aria-live="polite" // โปรแกรมอ่านจออ่านข้อความใหม่
        aria-label="ข้อความในห้องแชท" // คำอธิบาย
        onScroll={(e) => {
          const el = e.currentTarget
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 // อยู่ห่างล่างสุดไม่เกิน 80px
        }}
      >
        {/* error */}
        {chat.error && <p className="notice notice-error" role="alert">{chat.error}</p>}
        {/* กำลังโหลด */}
        {!chat.loaded && <p className="page-sub">กำลังโหลดข้อความ…</p>}
        {/* ปุ่มโหลดข้อความเก่า */}
        {chat.hasMore && (
          <button type="button" className="link chat-older" onClick={chat.loadOlder}>โหลดข้อความเก่ากว่านี้</button>
        )}
        {/* ห้องว่าง: ข้อความต้อนรับ + ข้อความด่วน */}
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
        {/* ข้อความทั้งหมด + ป้ายคั่นวัน */}
        {items}
      </div>

      {blocked ? (
        // บล็อกอยู่: แสดงแถบแจ้ง + ปุ่มเลิกบล็อก แทนช่องพิมพ์
        <div className="cs-blocked" role="status">
          <span>คุณบล็อก {c.other.name} อยู่ จึงส่งข้อความไม่ได้</span>
          <button type="button" className="btn btn-outline" disabled={busy} onClick={toggleBlock}>เลิกบล็อก</button>
        </div>
      ) : (
        // ช่องพิมพ์ข้อความ
        <form className="cs-composer" onSubmit={submit} noValidate>
          {/* ไฟล์ที่แนบอยู่ */}
          {attachment && (
            <p className="chat-attachment">
              {attachment.slip ? 'สลิปโอนเงิน' : 'รูป'}: {attachment.file.name}
              <button type="button" className="link" onClick={() => setAttachment(null)}>เอาออก</button>
            </p>
          )}
          {/* error */}
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="cs-bar">
            {/* ปุ่มแนบรูป */}
            <label className="icon-btn cs-attach" title="แนบรูป">
              <Icon><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></Icon>
              <span className="sr-only">แนบรูป</span>
              <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick(false)} />
            </label>
            {/* ปุ่มแนบสลิป (เฉพาะผู้ซื้อ) */}
            {isBuyer && (
              <label className="icon-btn cs-attach" title="แนบสลิปโอนเงิน">
                <Icon><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2v-17z" /><path d="M9 8h6M9 12h6" /></Icon>
                <span className="sr-only">แนบสลิปโอนเงิน</span>
                <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick(true)} />
              </label>
            )}
            {/* ช่องพิมพ์ */}
            <textarea
              ref={inputRef} // อ้างอิง
              className="field cs-input" // class
              rows={1} // เริ่ม 1 บรรทัด
              maxLength={1000} // ไม่เกิน 1000 ตัวอักษร
              value={text} // ค่าปัจจุบัน
              onChange={(e) => {
                setText(e.target.value) // เก็บข้อความ
                grow(e.target) // ขยายความสูง
              }}
              onKeyDown={onKeyDown} // Enter ส่ง
              placeholder="พิมพ์ข้อความ..." // ตัวอย่าง
              aria-label="ข้อความ" // คำอธิบาย
            />
            {/* ปุ่มส่ง */}
            <button type="submit" className="cs-send" disabled={!canSend} aria-label="ส่งข้อความ" title="ส่ง">
              <Icon><path d="M4 12l16-8-6 16-3-6.5L4 12z" /></Icon>
            </button>
          </div>
        </form>
      )}
    </>
  )
}
