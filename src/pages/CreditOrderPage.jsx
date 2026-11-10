import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import PromptPayQR from '../components/PromptPayQR'
import { useBlobUrl } from '../chat'
import { useApi } from '../useApi'
import { ORDER_STATUS, baht, dateText } from '../utils'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

export default function CreditOrderPage() {
  const { id } = useParams()
  return <Order key={id} id={id} />
}

function Order({ id }) {
  const navigate = useNavigate()
  const { data, error, status, loading, reload } = useApi(`/credit-orders/${id}`)
  const [file, setFile] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const order = data?.data
  const slip = useBlobUrl(order?.has_slip ? `credit-orders/${id}/slip` : null)

  if (loading) return <p className="page-sub">กำลังโหลด…</p>
  if (status === 403 || status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบออเดอร์นี้</p>
        <Link to="/credits" className="btn btn-primary">กลับไปหน้าเครดิต</Link>
      </div>
    )
  }
  if (error || !order) return <p className="notice notice-error" role="alert">{error}</p>

  const st = ORDER_STATUS[order.status]

  function pick(e) {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    if (!IMAGE_TYPES.includes(picked.type)) return setMessage('ใช้ได้เฉพาะรูป JPG, PNG, WebP')
    if (picked.size > MAX_BYTES) return setMessage('รูปต้องไม่เกิน 5 MB')
    setMessage('')
    setFile(picked)
  }

  async function upload() {
    if (!file || busy) return
    setBusy(true)
    setMessage('')
    try {
      const form = new FormData()
      form.append('slip', file)
      await api.post(`/credit-orders/${id}/slip`, form)
      setFile(null)
      reload()
    } catch (err) {
      setMessage(fieldErrors(err).slip || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!window.confirm('ยกเลิกออเดอร์นี้ใช่ไหม')) return
    setBusy(true)
    try {
      await api.post(`/credit-orders/${id}/cancel`)
      navigate('/credits')
    } catch (err) {
      setMessage(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      <Link to="/credits" className="crumb">← เครดิตของฉัน</Link>
      <h1 className="page-title">ออเดอร์ {order.reference}</h1>
      <p className="page-sub">
        {order.package_name} · {order.credits} เครดิต · {baht(order.amount)} · สั่งเมื่อ {dateText(order.created_at)}{' '}
        <span className={`badge ${st.badge}`}>{st.label}</span>
      </p>

      {order.status === 'approved' && (
        <p className="chat-banner chat-banner-ok order-banner" role="status">
          เครดิตเข้าบัญชีแล้ว +{order.credits} เครดิต <Link to="/credits">ดูยอดคงเหลือ</Link>
        </p>
      )}
      {order.status === 'rejected' && (
        <div className="notice notice-error" role="alert">
          ออเดอร์นี้ไม่ผ่านการตรวจสอบ{order.admin_note ? `: ${order.admin_note}` : ''}
          <div><Link to="/credits" className="btn btn-outline order-again">สั่งซื้อใหม่</Link></div>
        </div>
      )}
      {order.status === 'cancelled' && <p className="page-sub">ออเดอร์นี้ถูกยกเลิกแล้ว</p>}

      {order.status === 'pending' && order.payment && (
        <div className="pay">
          <section className="pay-qr" aria-label="ชำระเงิน">
            <h2 className="stat-title">1. สแกนจ่ายด้วยแอปธนาคาร</h2>
            {order.payment.configured ? (
              <>
                <PromptPayQR payload={order.payment.payload} />
                <p className="pay-amount">{baht(order.payment.amount)}</p>
                <p className="card-meta">ชื่อบัญชี: {order.payment.account_name}</p>
                <p className="card-meta">ยอดถูกกรอกในแอปให้แล้ว ถ้ามีช่องโน้ต ใส่รหัส <strong>{order.reference}</strong></p>
              </>
            ) : (
              <p className="notice notice-error" role="alert">ยังชำระออนไลน์ไม่ได้ (ผู้ดูแลระบบยังไม่ได้ตั้งค่าบัญชีรับเงิน) กรุณาติดต่อผู้ดูแลระบบ</p>
            )}
          </section>

          <section className="pay-slip" aria-label="แนบสลิป">
            <h2 className="stat-title">2. แนบสลิปโอนเงิน</h2>
            {order.has_slip && (
              <div className="slip-current">
                <p className="card-meta">สลิปที่ส่งแล้ว (รอผู้ดูแลระบบตรวจสอบและอนุมัติ)</p>
                {slip.url ? <a href={slip.url} target="_blank" rel="noreferrer"><img className="slip-img" src={slip.url} alt="สลิปที่แนบไว้" /></a> : <p className="card-meta">กำลังโหลดรูป…</p>}
              </div>
            )}
            <label className="btn btn-outline slip-pick">
              {order.has_slip ? 'เปลี่ยนสลิป' : 'เลือกรูปสลิป'}
              <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick} />
            </label>
            {file && <p className="chat-attachment">ไฟล์ที่เลือก: {file.name}</p>}
            {message && <p className="msg error" role="alert">{message}</p>}
            <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} aria-describedby={!file ? 'slip-hint' : undefined} onClick={upload}>
              {busy ? 'กำลังส่ง…' : 'ส่งสลิป'}
            </button>
            {!file && <p id="slip-hint" className="btn-hint">เลือกรูปสลิปก่อน แล้วจึงกดส่ง</p>}
            <p className="card-meta">ผู้ดูแลระบบจะตรวจยอดเงินเข้าบัญชีแล้วอนุมัติ เครดิตจะเข้าอัตโนมัติ</p>
            <button type="button" className="link" disabled={busy} onClick={cancel}>ยกเลิกออเดอร์นี้</button>
          </section>
        </div>
      )}
    </>
  )
}
