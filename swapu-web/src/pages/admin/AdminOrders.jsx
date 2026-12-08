// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminOrders.jsx
// หน้าที่: หน้าแอดมิน "ออเดอร์เครดิต" — ดูสลิปโอนเงินที่ผู้ใช้ส่งมาซื้อเครดิต แล้วกด อนุมัติ (เพิ่มเครดิต) หรือ ปฏิเสธ
//         แบ่งแท็บตามสถานะ: รอตรวจสอบ / อนุมัติแล้ว / ไม่ผ่าน / ยกเลิก / ทั้งหมด
// URL: /admin/orders
// API ที่ใช้: GET /api/admin/credit-orders, POST /api/admin/credit-orders/{id}/approve|reject,
//            GET /api/credit-orders/{id}/slip (รูปสลิป)
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { useSearchParams } from 'react-router-dom' // อ่าน/เขียน query ใน URL (?status=&page=)
import api, { errorMessage } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import { useBlobUrl } from '../../chat' // โหลดรูปส่วนตัว (สลิป) ที่ต้องแนบ token
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import { ORDER_STATUS, baht, dateText } from '../../utils' // ชื่อ/สีสถานะออเดอร์, จัดรูปแบบเงินและวันที่

// แท็บสถานะ: [ค่า status ใน URL, ชื่อแท็บ]
const TABS = [
  ['', 'รอตรวจสอบ'], // ค่าเริ่มต้น
  ['approved', 'อนุมัติแล้ว'],
  ['rejected', 'ไม่ผ่าน'],
  ['cancelled', 'ยกเลิก'],
  ['all', 'ทั้งหมด'],
]

export default function AdminOrders() {
  const [params, setParams] = useSearchParams() // query string
  const status = params.get('status') || '' // แท็บที่เลือก
  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน
  const { data, error, loading, reload } = useApi(`/admin/credit-orders?${params.toString()}`) // ดึงออเดอร์ตามตัวกรอง
  const orders = data?.data || [] // รายการออเดอร์

  // เปลี่ยนตัวกรองใน URL (เปลี่ยนแท็บแล้วกลับหน้า 1)
  function go(changes) {
    const next = new URLSearchParams(params) // คัดลอก query เดิม
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k))) // ใส่/ลบค่าที่เปลี่ยน
    if (!('page' in changes)) next.delete('page') // ไม่ได้เปลี่ยนหน้า = เริ่มหน้า 1
    setParams(next) // อัปเดต URL (useApi จะโหลดใหม่เอง)
  }

  return (
    <>
      {/* แถบแท็บสถานะ */}
      <div className="tabs" role="tablist" aria-label="สถานะออเดอร์">
        {/* วนสร้างปุ่มแท็บ */}
        {TABS.map(([value, label]) => (
          <button key={label} type="button" role="tab" aria-selected={status === value} className={status === value ? 'is-active' : ''} onClick={() => go({ status: value })}>{label}</button>
        ))}
      </div>

      {/* error */}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {/* ไม่มีออเดอร์ */}
      {data && orders.length === 0 && <div className="empty empty-orders"><p className="empty-title">{status === '' ? 'ไม่มีออเดอร์ที่รอตรวจสอบ' : 'ไม่พบออเดอร์'}</p>{status === '' && <p>ไม่มีสลิปค้างให้ยืนยัน</p>}</div>}

      {/* รายการออเดอร์ */}
      <ul className="rows">
        {/* การ์ดออเดอร์ทีละใบ (ทำรายการแล้วโหลดใหม่) */}
        {orders.map((order) => <OrderCard key={order.id} order={order} onChanged={reload} />)}
      </ul>

      {/* ตัวเปลี่ยนหน้า */}
      {data && data.meta?.last_page > 1 && (
        <nav className="pager" aria-label="เปลี่ยนหน้า">
          {/* หน้าก่อน */}
          <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>ก่อนหน้า</button>
          {/* หน้าปัจจุบัน */}
          <span>หน้า {data.meta.current_page} / {data.meta.last_page}</span>
          {/* หน้าถัดไป */}
          <button className="btn btn-outline" type="button" disabled={page >= data.meta.last_page} onClick={() => go({ page: String(page + 1) })}>ถัดไป</button>
        </nav>
      )}
    </>
  )
}

// การ์ดออเดอร์ 1 ใบ (ข้อมูลผู้ซื้อ, ยอดเงิน, รูปสลิป, ปุ่มอนุมัติ/ปฏิเสธ)
function OrderCard({ order, onChanged }) {
  const [note, setNote] = useState('') // โน้ต/เหตุผลที่ปฏิเสธ
  const [busy, setBusy] = useState(false) // กำลังส่ง
  const [error, setError] = useState('') // error
  const slip = useBlobUrl(order.has_slip ? `credit-orders/${order.id}/slip` : null) // โหลดรูปสลิป (ถ้ามี)
  const st = ORDER_STATUS[order.status] // ชื่อ/สีของสถานะ
  const toast = useToast() // toast
  const confirm = useConfirm() // กล่องยืนยัน

  // กดอนุมัติ หรือ ปฏิเสธ
  async function act(action) {
    // อนุมัติ: ถามยืนยันก่อน
    if (action === 'approve') {
      const ok = await confirm({
        title: 'อนุมัติออเดอร์นี้?', // หัวข้อ
        message: `เพิ่ม ${order.credits} เครดิตให้ ${order.user.name}\nตรวจแล้วว่ายอด ${baht(order.amount)} เข้าบัญชีจริง`, // ข้อความ
        confirmLabel: 'อนุมัติ (เพิ่มเครดิต)', // ปุ่ม
      })
      if (!ok) return // ยกเลิก
    }
    if (action === 'reject' && !note.trim()) return setError('กรุณาระบุเหตุผลที่ปฏิเสธ (ผู้ซื้อจะเห็นข้อความนี้)') // ปฏิเสธต้องมีเหตุผล
    setBusy(true)
    setError('')
    try {
      await api.post(`/admin/credit-orders/${order.id}/${action}`, { note }) // ส่งคำสั่งไปหลังบ้าน
      onChanged() // โหลดรายการใหม่
      toast(action === 'approve' ? `อนุมัติ ${order.reference} แล้ว เพิ่ม ${order.credits} เครดิต` : `ปฏิเสธ ${order.reference} แล้ว`) // แจ้งผล
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    // การ์ด
    <li className="report-card order-card">
      {/* แถวบน: แพ็กเกจ, เครดิต, ยอดเงิน, สถานะ, เลขอ้างอิง/วันที่ */}
      <div className="report-top">
        <strong>{order.package_name}</strong>
        <span>{order.credits} เครดิต</span>
        <strong className="order-amount">{baht(order.amount)}</strong>
        <span className={`badge ${st.badge}`}>{st.label}</span>
        <span className="card-meta report-date">{order.reference} · {dateText(order.created_at)}</span>
      </div>
      {/* ข้อมูลผู้ซื้อ */}
      <p className="card-meta">ผู้ซื้อ: {order.user.name} ({order.user.email})</p>

      {/* รูปสลิป (กดแล้วเปิดเต็มในแท็บใหม่) */}
      <div className="order-slip">
        {order.has_slip
          ? (slip.url
            ? <a href={slip.url} target="_blank" rel="noreferrer"><img className="slip-img" src={slip.url} alt={`สลิปของออเดอร์ ${order.reference}`} /></a>
            : <p className="card-meta">กำลังโหลดสลิป…</p>)
          : <p className="card-meta">ยังไม่ได้แนบสลิป</p>}
      </div>

      {order.status === 'pending' ? (
        // ยังรอตรวจ: แสดงช่องโน้ต + ปุ่ม
        <div className="report-handle">
          {/* ป้ายช่องโน้ต */}
          <label className="field-label" htmlFor={`order-note-${order.id}`}>โน้ต (ถ้าปฏิเสธ ต้องระบุเหตุผล ผู้ซื้อจะเห็น)</label>
          {/* ช่องโน้ต */}
          <input id={`order-note-${order.id}`} className="field" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ยอดโอนไม่ตรง / สลิปไม่ชัด" />
          {/* error */}
          {error && <p className="msg error" role="alert">{error}</p>}
          {/* ปุ่ม */}
          <div className="report-actions">
            {/* อนุมัติ */}
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act('approve')}>อนุมัติ (เพิ่มเครดิต)</button>
            {/* ปฏิเสธ */}
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => act('reject')}>ปฏิเสธ</button>
          </div>
        </div>
      ) : (
        // จัดการแล้ว: แสดงวันที่จัดการและโน้ต
        <p className="card-meta">{order.reviewed_at ? `จัดการเมื่อ ${dateText(order.reviewed_at)}` : ''}{order.admin_note ? ` · โน้ต: ${order.admin_note}` : ''}</p>
      )}
    </li>
  )
}
