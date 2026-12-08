// ============================================================================
// ไฟล์: swapu-web/src/pages/CreditOrderPage.jsx
// หน้าที่: หน้า "ออเดอร์ซื้อเครดิต" 1 รายการ — แสดง QR พร้อมเพย์, แนบ/เปลี่ยนสลิป, ดูสถานะ (รอตรวจ/อนุมัติ/ไม่ผ่าน),
//         ยกเลิกออเดอร์
// URL: /credits/orders/:id   (เข้าจากหน้า /credits)
// API ที่ใช้: GET /api/credit-orders/{id}, POST /api/credit-orders/{id}/slip, POST /api/credit-orders/{id}/cancel,
//            GET /api/credit-orders/{id}/slip (รูปสลิป)
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useNavigate, useParams } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า, อ่าน :id
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { OrderStepper, PaySteps, PaySummary, SlipDrop } from '../components/CreditPay' // ชิ้นส่วนหน้าจ่ายเงิน
import { QR_SIZE, dateTimeText, rememberSlipSent, slipSentAt } from '../creditPay' // ขนาด QR, จัดรูปแบบวันเวลา, จำเวลาส่งสลิป
import PromptPayQR from '../components/PromptPayQR' // รูป QR พร้อมเพย์
import { useBlobUrl } from '../chat' // โหลดรูปสลิป (ไฟล์ส่วนตัว)
import { useConfirm } from '../feedback' // กล่องยืนยัน
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { baht } from '../utils' // จัดรูปแบบเงิน

export default function CreditOrderPage() {
  const { id } = useParams() // รหัสออเดอร์จาก URL
  return <Order key={id} id={id} /> // key = เปลี่ยนออเดอร์แล้วเริ่มสถานะใหม่
}

// เนื้อหาหน้าออเดอร์
function Order({ id }) {
  const navigate = useNavigate() // เปลี่ยนหน้า
  const { data, error, status, loading, reload } = useApi(`/credit-orders/${id}`) // ดึงข้อมูลออเดอร์
  const [file, setFile] = useState(null) // ไฟล์สลิปที่เลือก
  const confirm = useConfirm() // กล่องยืนยัน
  const [changing, setChanging] = useState(false) // เปิดกล่องเปลี่ยนสลิปหลังส่งไปแล้ว
  const [message, setMessage] = useState('') // error
  const [busy, setBusy] = useState(false) // กำลังส่ง
  const [sentAt, setSentAt] = useState(() => slipSentAt(id)) // เวลาที่ส่งสลิป (จำไว้ในแท็บ)
  const order = data?.data // ข้อมูลออเดอร์
  const slip = useBlobUrl(order?.has_slip ? `credit-orders/${id}/slip` : null) // โหลดรูปสลิปที่ส่งแล้ว

  if (loading && !order) return <p className="page-sub">กำลังโหลด…</p> // กำลังโหลด
  // ไม่ใช่ออเดอร์ของเรา หรือไม่มีออเดอร์นี้
  if (status === 403 || status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบออเดอร์นี้</p>
        <Link to="/credits" className="btn btn-primary tu-btn">กลับไปหน้าเครดิต</Link>
      </div>
    )
  }
  if (error || !order) return <p className="notice notice-error" role="alert">{error}</p> // error อื่น

  const pending = order.status === 'pending' // ยังไม่จบ
  const waiting = pending && order.has_slip // ส่งสลิปแล้ว รอแอดมินตรวจ
  // 1 เลือกแพ็ก (เสร็จแล้วเสมอ) → 2 ชำระเงิน → 3 รอตรวจสอบ → 4 อนุมัติแล้ว
  const step = order.status === 'approved' ? 4 : waiting ? 3 : 2

  // ส่งสลิป
  async function upload() {
    if (!file || busy) return // ยังไม่เลือกไฟล์ / กำลังส่ง
    setBusy(true)
    setMessage('')
    try {
      const form = new FormData() // ส่งไฟล์ต้องใช้ FormData
      form.append('slip', file) // แนบสลิป
      await api.post(`/credit-orders/${id}/slip`, form) // อัปโหลดสลิป
      const now = new Date()
      rememberSlipSent(id, now) // จำเวลาส่ง
      setSentAt(now.toISOString())
      setFile(null) // ล้างไฟล์ที่เลือก
      setChanging(false) // ปิดกล่องเปลี่ยนสลิป
      reload() // โหลดสถานะออเดอร์ใหม่
    } catch (err) {
      setMessage(fieldErrors(err).slip || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ยกเลิกออเดอร์
  async function cancel() {
    if (!(await confirm({ title: 'ยกเลิกออเดอร์นี้?', message: 'ถ้าโอนเงินไปแล้ว อย่ายกเลิก ให้แนบสลิปแทน', confirmLabel: 'ยกเลิกออเดอร์', cancelLabel: 'ไม่ยกเลิก', danger: true }))) return // ถามยืนยัน
    setBusy(true)
    try {
      await api.post(`/credit-orders/${id}/cancel`) // ยกเลิก
      navigate('/credits') // กลับหน้าเครดิต
    } catch (err) {
      setMessage(errorMessage(err))
      setBusy(false)
    }
  }

  // ฟอร์มแนบสลิป (ใช้ทั้งตอนส่งครั้งแรกและตอนเปลี่ยนสลิป)
  const slipForm = (
    <>
      {/* กล่องแนบสลิป */}
      <SlipDrop file={file} onFile={setFile} disabled={busy} label={order.has_slip ? 'แนบสลิปใหม่' : 'แนบสลิปการโอนเงิน'} />
      {/* error */}
      {message && <p className="tu-error" role="alert">{message}</p>}
      {/* ปุ่มยืนยันส่งสลิป */}
      <button
        type="button" // ไม่ใช่ submit
        className="btn btn-primary btn-block tu-confirm" // class CSS
        disabled={!file || busy} // ต้องเลือกไฟล์ก่อน
        aria-describedby={!file ? 'tu-confirm-hint' : undefined} // ผูกกับคำแนะนำ
        onClick={upload} // กดแล้วส่ง
      >
        {busy ? 'กำลังส่งสลิป…' : order.has_slip ? 'ส่งสลิปใหม่' : `ยืนยันการชำระเงิน ${baht(order.amount)}`}
      </button>
      {/* คำแนะนำเมื่อยังไม่เลือกไฟล์ */}
      {!file && <p id="tu-confirm-hint" className="tu-hint tu-center">แนบสลิปก่อน จึงกดยืนยันได้</p>}
    </>
  )

  return (
    <div className="tu tu-order">
      {/* ลิงก์กลับ */}
      <Link to="/credits" className="crumb">← เติมเครดิต</Link>
      {/* แถบขั้นตอน */}
      <OrderStepper step={step} outcome={['rejected', 'cancelled'].includes(order.status) ? order.status : null} />

      {/* การ์ดหลัก */}
      <section className="tu-card tu-pay" aria-labelledby="tu-pay">
        {/* หัวข้อเปลี่ยนตามสถานะ */}
        <h1 id="tu-pay" className="tu-title">
          {waiting ? 'รอแอดมินตรวจสอบ' : pending ? '2. ชำระเงินผ่าน PromptPay' : `ออเดอร์ ${order.reference}`}
        </h1>
        {/* สรุปยอด */}
        <PaySummary name={order.package_name} credits={order.credits} amount={order.amount} />
        {/* รหัสอ้างอิง + เวลาสั่งซื้อ */}
        <p className="tu-hint">
          รหัสอ้างอิง <strong>{order.reference}</strong> · สั่งซื้อเมื่อ {dateTimeText(order.created_at)}
        </p>

        {/* อนุมัติแล้ว */}
        {order.status === 'approved' && (
          <p className="tu-status is-ok" role="status">
            เครดิตเข้าบัญชีแล้ว +{order.credits} เครดิต
            {order.reviewed_at && <> · {dateTimeText(order.reviewed_at)}</>} <Link to="/credits">ดูยอดคงเหลือ</Link>
          </p>
        )}
        {/* ไม่ผ่านการตรวจ (แสดงเหตุผลจากแอดมิน) */}
        {order.status === 'rejected' && (
          <div className="tu-status is-err" role="alert">
            <p>ออเดอร์นี้ไม่ผ่านการตรวจสอบ{order.admin_note ? `: ${order.admin_note}` : ''}</p>
            <Link to="/credits" className="btn btn-outline tu-btn">สั่งซื้อใหม่</Link>
          </div>
        )}
        {/* ยกเลิกแล้ว */}
        {order.status === 'cancelled' && <p className="tu-status is-muted">ออเดอร์นี้ถูกยกเลิกแล้ว</p>}

        {/* ส่งสลิปแล้ว รอตรวจ */}
        {waiting && (
          <>
            {/* กล่องสถานะ */}
            <div className="tu-status is-wait" role="status">
              <span className="badge badge-warn">รอตรวจสอบ</span>
              <p>
                {sentAt ? <>ส่งสลิปเมื่อ {dateTimeText(sentAt)}</> : 'ส่งสลิปแล้ว'} แอดมินจะตรวจยอดเงินเข้าบัญชีแล้วเติมเครดิตให้อัตโนมัติ
              </p>
            </div>
            {/* ขั้นตอน (อยู่ขั้น 3) */}
            <PaySteps current={3} />
            {/* รูปสลิปที่ส่งแล้ว */}
            <div className="tu-slip-sent">
              <p className="tu-hint">สลิปที่ส่งแล้ว</p>
              {slip.url ? (
                <a href={slip.url} target="_blank" rel="noreferrer"><img src={slip.url} alt="สลิปที่แนบไว้" /></a>
              ) : (
                <p className="tu-hint">{slip.failed ? 'โหลดรูปไม่สำเร็จ' : 'กำลังโหลดรูป…'}</p>
              )}
            </div>
            {/* เปลี่ยนสลิป: กดแล้วแสดงฟอร์ม */}
            {changing ? (
              slipForm
            ) : (
              <button type="button" className="btn btn-outline btn-block tu-btn" onClick={() => setChanging(true)}>เปลี่ยนสลิป</button>
            )}
          </>
        )}

        {/* ยังไม่ส่งสลิป: แสดง QR + ฟอร์มแนบสลิป */}
        {pending && !waiting && order.payment && (
          <>
            {order.payment.configured ? (
              // ตั้งค่าบัญชีรับเงินแล้ว: แสดง QR
              <div className="tu-qr">
                <PromptPayQR payload={order.payment.payload} size={QR_SIZE} />
                <p className="tu-qr-meta">
                  {order.payment.account_name && <>ชื่อบัญชี {order.payment.account_name} · </>}
                  ถ้ามีช่องบันทึก ใส่รหัส <strong>{order.reference}</strong>
                </p>
              </div>
            ) : (
              // ยังไม่ได้ตั้ง PROMPTPAY_ID ที่หลังบ้าน
              <p className="notice notice-error" role="alert">ยังชำระออนไลน์ไม่ได้ (ผู้ดูแลระบบยังไม่ได้ตั้งค่าบัญชีรับเงิน) กรุณาติดต่อผู้ดูแลระบบ</p>
            )}
            {/* ขั้นตอน */}
            <PaySteps current={file ? 3 : 2} />
            {slipForm}
          </>
        )}

        {/* ลิงก์ยกเลิกออเดอร์ (ระหว่างยังไม่จบ) */}
        {pending && (
          <button type="button" className="link tu-cancel" disabled={busy} onClick={cancel}>ยกเลิกออเดอร์นี้</button>
        )}
      </section>
    </div>
  )
}
