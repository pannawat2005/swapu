// ============================================================================
// ไฟล์: swapu-web/src/pages/OrdersPage.jsx
// หน้าที่: หน้า "ประวัติการซื้อขาย" มี 2 แท็บ
//         - ที่ฉันซื้อ: สินค้า, ราคา, วันที่ซื้อ, ผู้ขาย, ไปที่แชท, ให้คะแนนผู้ขาย
//         - ที่ฉันขาย: สินค้า, ราคา, วันที่ขาย, ผู้ซื้อ (หรือ "ไม่ได้ระบุผู้ซื้อ"), ไปที่แชท, ให้คะแนนผู้ซื้อ + ยอดรวม
//         (ของให้เช่าดูที่หน้า /rentals)
// URL: /orders  และ  /orders?tab=sales   (เข้าจากเมนูผู้ใช้มุมขวาบน)
// API ที่ใช้: GET /api/my/purchases, GET /api/my/sales, POST /api/products/{id}/review
// ============================================================================
import { Link, useSearchParams } from 'react-router-dom' // ลิงก์, query ใน URL
import ReviewForm from '../components/ReviewForm' // ฟอร์มให้คะแนน
import { Stars } from '../components/Stars' // แสดงดาว
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { baht, dateText } from '../utils' // จัดรูปแบบเงินและวันที่

export default function OrdersPage() {
  const [params, setParams] = useSearchParams() // query string
  const tab = params.get('tab') === 'sales' ? 'sales' : 'purchases' // แท็บที่เลือก
  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน
  const { data, error, loading, reload } = useApi(`/my/${tab}?page=${page}`) // ดึงประวัติตามแท็บ
  const rows = data?.data || [] // รายการ
  const selling = tab === 'sales' // แท็บที่ฉันขายไหม

  // เปลี่ยนแท็บ / หน้า
  const go = (next) => setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)))

  return (
    <>
      {/* หัวหน้า */}
      <div className="page-head">
        <h1 className="page-title">ประวัติการซื้อขาย</h1>
        <p className="page-sub">ของที่ซื้อและขายผ่าน SwapU ของให้เช่าดูได้ที่ <Link to="/rentals">หน้าการเช่า</Link></p>
      </div>

      {/* แท็บ */}
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!selling} className={!selling ? 'is-active' : ''} onClick={() => go({})}>ที่ฉันซื้อ</button>
        <button type="button" role="tab" aria-selected={selling} className={selling ? 'is-active' : ''} onClick={() => go({ tab: 'sales' })}>ที่ฉันขาย</button>
      </div>

      {/* สรุปยอดขาย */}
      {selling && data?.summary && data.summary.count > 0 && (
        <p className="result-count">ขายแล้ว {data.summary.count.toLocaleString('th-TH')} ชิ้น · รวม {baht(data.summary.total)}</p>
      )}

      {/* error */}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* ยังไม่มีรายการ */}
      {data && rows.length === 0 && (
        <div className="empty">
          <p className="empty-title">{selling ? 'ยังไม่มีของที่ขายแล้ว' : 'ยังไม่มีของที่ซื้อ'}</p>
          <p>{selling ? 'เมื่อกด "ขายให้คนนี้" ในแชท หรือทำเครื่องหมายว่าขายแล้ว รายการจะมาอยู่ที่นี่' : 'กด "ขอซื้อ" ที่หน้าสินค้า เมื่อผู้ขายยืนยันขายให้คุณ รายการจะมาอยู่ที่นี่'}</p>
          {!selling && <Link to="/?type=sale" className="btn btn-primary">ไปเลือกสินค้า</Link>}
        </div>
      )}

      {/* รายการ */}
      <ul className="rows">
        {rows.map((r) => (
          <li key={r.id} className="rental">
            {/* แถวบน: รูป + ชื่อ + อีกฝ่าย + ราคา */}
            <div className="rental-top">
              {r.image ? <img className="thumb thumb-sm" src={r.image} alt="" /> : <div className="thumb thumb-sm thumb-empty">ไม่มีรูป</div>}
              <div className="row-main">
                {/* ชื่อสินค้า (ถูกลบแล้วไม่เป็นลิงก์) */}
                {r.deleted
                  ? <span className="row-title">{r.title} (ประกาศถูกลบแล้ว)</span>
                  : <Link to={`/products/${r.id}`} className="row-title">{r.title}</Link>}
                {/* อีกฝ่าย */}
                <p className="card-meta">
                  {selling ? 'ผู้ซื้อ' : 'ผู้ขาย'}:{' '}
                  {r.counterpart ? <Link to={`/users/${r.counterpart.id}`}>{r.counterpart.name}</Link> : 'ไม่ได้ระบุผู้ซื้อ (ปิดการขายนอกแชท)'}
                </p>
                {/* วันที่ */}
                <p className="card-meta">{selling ? 'ขายเมื่อ' : 'ซื้อเมื่อ'} {dateText(r.sold_at)}</p>
              </div>
              {/* ราคา */}
              <strong className="order-amount">{baht(r.price)}</strong>
            </div>

            {/* รีวิวที่ให้แล้ว */}
            {r.my_review && (
              <p className="card-meta my-review">
                คุณให้ <Stars value={r.my_review.rating} />
                {r.my_review.comment ? ` “${r.my_review.comment}”` : ''}
              </p>
            )}
            {/* ให้คะแนนอีกฝ่าย */}
            {r.can_review && r.counterpart && (
              <ReviewForm endpoint={`/products/${r.id}/review`} formId={`trade-${r.id}`} name={r.counterpart.name} onDone={reload} />
            )}
            {/* ไปที่แชท */}
            {r.conversation_id && (
              <div className="rental-actions">
                <Link to={`/chats/${r.conversation_id}`} className="btn btn-outline">ไปที่แชทกับ{selling ? 'ผู้ซื้อ' : 'ผู้ขาย'}</Link>
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* ตัวเปลี่ยนหน้า */}
      {data && data.last_page > 1 && (
        <nav className="pager" aria-label="เปลี่ยนหน้า">
          <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => go({ tab: selling ? 'sales' : '', page: String(page - 1) })}>ก่อนหน้า</button>
          <span>หน้า {data.current_page} / {data.last_page}</span>
          <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => go({ tab: selling ? 'sales' : '', page: String(page + 1) })}>ถัดไป</button>
        </nav>
      )}
    </>
  )
}
