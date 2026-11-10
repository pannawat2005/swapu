import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import { useBlobUrl } from '../../chat'
import { useApi } from '../../useApi'
import { ORDER_STATUS, baht, dateText } from '../../utils'

const TABS = [
  ['', 'รอตรวจสอบ'],
  ['approved', 'อนุมัติแล้ว'],
  ['rejected', 'ไม่ผ่าน'],
  ['cancelled', 'ยกเลิก'],
  ['all', 'ทั้งหมด'],
]

export default function AdminOrders() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const page = Number(params.get('page') || 1)
  const { data, error, loading, reload } = useApi(`/admin/credit-orders?${params.toString()}`)
  const orders = data?.data || []

  function go(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  return (
    <>
      <div className="tabs" role="tablist" aria-label="สถานะออเดอร์">
        {TABS.map(([value, label]) => (
          <button key={label} type="button" role="tab" aria-selected={status === value} className={status === value ? 'is-active' : ''} onClick={() => go({ status: value })}>{label}</button>
        ))}
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && orders.length === 0 && <div className="empty empty-orders"><p className="empty-title">{status === '' ? 'ไม่มีออเดอร์ที่รอตรวจสอบ' : 'ไม่พบออเดอร์'}</p>{status === '' && <p>ไม่มีสลิปค้างให้ยืนยัน</p>}</div>}

      <ul className="rows">
        {orders.map((order) => <OrderCard key={order.id} order={order} onChanged={reload} />)}
      </ul>

      {data && data.meta?.last_page > 1 && (
        <nav className="pager" aria-label="เปลี่ยนหน้า">
          <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>ก่อนหน้า</button>
          <span>หน้า {data.meta.current_page} / {data.meta.last_page}</span>
          <button className="btn btn-outline" type="button" disabled={page >= data.meta.last_page} onClick={() => go({ page: String(page + 1) })}>ถัดไป</button>
        </nav>
      )}
    </>
  )
}

function OrderCard({ order, onChanged }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const slip = useBlobUrl(order.has_slip ? `credit-orders/${order.id}/slip` : null)
  const st = ORDER_STATUS[order.status]

  async function act(action) {
    if (action === 'approve' && !window.confirm(`อนุมัติและเพิ่ม ${order.credits} เครดิตให้ ${order.user.name} ใช่ไหม\n(ตรวจยอด ${baht(order.amount)} เข้าบัญชีแล้วหรือยัง)`)) return
    if (action === 'reject' && !note.trim()) return setError('กรุณาระบุเหตุผลที่ปฏิเสธ (ผู้ซื้อจะเห็นข้อความนี้)')
    setBusy(true)
    setError('')
    try {
      await api.post(`/admin/credit-orders/${order.id}/${action}`, { note })
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <li className="report-card order-card">
      <div className="report-top">
        <strong>{order.package_name}</strong>
        <span>{order.credits} เครดิต</span>
        <strong className="order-amount">{baht(order.amount)}</strong>
        <span className={`badge ${st.badge}`}>{st.label}</span>
        <span className="card-meta report-date">{order.reference} · {dateText(order.created_at)}</span>
      </div>
      <p className="card-meta">ผู้ซื้อ: {order.user.name} ({order.user.email})</p>

      <div className="order-slip">
        {order.has_slip
          ? (slip.url
            ? <a href={slip.url} target="_blank" rel="noreferrer"><img className="slip-img" src={slip.url} alt={`สลิปของออเดอร์ ${order.reference}`} /></a>
            : <p className="card-meta">กำลังโหลดสลิป…</p>)
          : <p className="card-meta">ยังไม่ได้แนบสลิป</p>}
      </div>

      {order.status === 'pending' ? (
        <div className="report-handle">
          <label className="field-label" htmlFor={`order-note-${order.id}`}>โน้ต (ถ้าปฏิเสธ ต้องระบุเหตุผล ผู้ซื้อจะเห็น)</label>
          <input id={`order-note-${order.id}`} className="field" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ยอดโอนไม่ตรง / สลิปไม่ชัด" />
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="report-actions">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act('approve')}>อนุมัติ (เพิ่มเครดิต)</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => act('reject')}>ปฏิเสธ</button>
          </div>
        </div>
      ) : (
        <p className="card-meta">{order.reviewed_at ? `จัดการเมื่อ ${dateText(order.reviewed_at)}` : ''}{order.admin_note ? ` · โน้ต: ${order.admin_note}` : ''}</p>
      )}
    </li>
  )
}
