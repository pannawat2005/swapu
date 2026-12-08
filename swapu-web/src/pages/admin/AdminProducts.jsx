// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminProducts.jsx
// หน้าที่: หน้าแอดมิน "ประกาศ" — ตารางประกาศทั้งหมด ค้นหา/กรองตามประเภท สถานะ การลบ,
//         ลบประกาศ (ต้องระบุเหตุผล เจ้าของได้รับแจ้ง) และกู้คืนประกาศที่ถูกลบ
// URL: /admin/products
// API ที่ใช้: GET /api/admin/products, DELETE /api/admin/products/{id}, POST /api/admin/products/{id}/restore
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useSearchParams } from 'react-router-dom' // ลิงก์, อ่าน/เขียน query ใน URL
import api, { errorMessage } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import Badge from '../../components/Badge' // ป้ายสถานะ
import MoreMenu from '../../components/MoreMenu' // เมนู ⋯
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import { STATUS_LABELS, TYPE_LABEL, dateText, priceText, productStatus, shortThaiDate } from '../../utils' // ตัวช่วยต่างๆ

const SOON_DAYS = 5 // เหลือไม่เกิน 5 วัน = ใกล้หมดอายุ (สีเตือน)

// ตัวกรองสถานะ: ชื่อมาจาก STATUS_LABELS ที่เดียว ("ว่าง" = ยังไม่หมดอายุ, "หมดอายุ" = ว่างแต่เลยวันหมดอายุ)
const STATUS_FILTERS = ['available', 'expired', 'pending', 'closed']

// ช่อง "หมดอายุ" ในตาราง
function ExpiryCell({ product }) {
  if (product.deleted_at || product.status === 'closed' || !product.expires_at) return <span className="card-meta">—</span> // ไม่เกี่ยวกับวันหมดอายุ
  // หมดอายุแล้ว
  if (product.is_expired) {
    return <span className="cell-expiry is-expired" title={dateText(product.expires_at)}>หมดเมื่อ {shortThaiDate(product.expires_at)}</span>
  }
  const soon = product.days_left !== null && product.days_left <= SOON_DAYS // ใกล้หมดอายุ
  return (
    // แสดงจำนวนวันที่เหลือ
    <span className={`cell-expiry${soon ? ' is-soon' : ''}`} title={`หมดอายุ ${dateText(product.expires_at)}`}>
      เหลือ {product.days_left} วัน
    </span>
  )
}

export default function AdminProducts() {
  const [params, setParams] = useSearchParams() // ตัวกรองใน URL
  const [q, setQ] = useState(params.get('q') || '') // ค่าช่องค้นหา
  const { data, error, loading, reload } = useApi(`/admin/products?${params.toString()}`) // ดึงประกาศตามตัวกรอง
  const [busyId, setBusyId] = useState(null) // id ประกาศที่กำลังทำรายการ
  const [actionError, setActionError] = useState('') // error
  const toast = useToast() // toast
  const confirm = useConfirm() // กล่องยืนยัน

  // เปลี่ยนตัวกรองใน URL
  function update(changes) {
    const next = new URLSearchParams(params) // คัดลอกค่าเดิม
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key))) // ใส่/ลบค่า
    if (!('page' in changes)) next.delete('page') // เปลี่ยนตัวกรอง = กลับหน้า 1
    setParams(next)
  }

  // ตัวช่วยรันคำขอกับประกาศหนึ่งชิ้น
  async function run(product, request, done) {
    setBusyId(product.id)
    setActionError('')
    try {
      await request() // ยิง API
      reload() // โหลดตารางใหม่
      toast(done) // แจ้งผล
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  // ลบประกาศ (ต้องใส่เหตุผล)
  async function remove(product) {
    const res = await confirm({
      title: 'ลบประกาศนี้?', // หัวข้อ
      message: `"${product.title}" ของ ${product.owner.name}\nเจ้าของจะได้รับแจ้งเตือนพร้อมเหตุผล กู้คืนได้ภายหลังจากตัวกรอง "เฉพาะที่ถูกลบ"`, // คำอธิบาย
      confirmLabel: 'ลบประกาศ', // ปุ่ม
      danger: true, // สีแดง
      reason: { label: 'เหตุผลที่ลบ', placeholder: 'เช่น ขายสินค้าต้องห้าม / ข้อมูลไม่ตรงกับความจริง', hint: 'เจ้าของประกาศจะเห็นข้อความนี้' }, // ช่องเหตุผล
    })
    if (!res) return // ยกเลิก
    run(product, () => api.delete(`/admin/products/${product.id}`, { data: { reason: res.reason } }), `ลบประกาศ "${product.title}" แล้ว`)
  }
  // กู้คืนประกาศที่ถูกลบ
  const restore = (product) => run(product, () => api.post(`/admin/products/${product.id}/restore`), `กู้คืนประกาศ "${product.title}" แล้ว`)

  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน
  const products = data?.data || [] // รายการประกาศ

  return (
    <>
      {/* แถบค้นหา/กรอง (กด Enter หรือปุ่มค้นหา) */}
      <form className="toolbar toolbar-admin" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() }) }}>
        {/* ช่องค้นหาชื่อ */}
        <input className="field toolbar-search" type="search" placeholder="ค้นหาชื่อประกาศ" aria-label="ค้นหาประกาศ" value={q} onChange={(e) => setQ(e.target.value)} />
        {/* กรองประเภท */}
        <select className="field" aria-label="ประเภท" value={params.get('type') || ''} onChange={(e) => update({ type: e.target.value })}>
          <option value="">ขายและให้เช่า</option>
          <option value="sale">ขาย</option>
          <option value="rent">ให้เช่า</option>
        </select>
        {/* กรองสถานะ */}
        <select className="field" aria-label="สถานะ" value={params.get('status') || ''} onChange={(e) => update({ status: e.target.value })}>
          <option value="">ทุกสถานะ</option>
          {STATUS_FILTERS.map((key) => <option key={key} value={key}>{STATUS_LABELS[key].label}</option>)}
        </select>
        {/* กรองการลบ */}
        <select className="field" aria-label="การลบ" value={params.get('deleted') || ''} onChange={(e) => update({ deleted: e.target.value })}>
          <option value="">ไม่รวมที่ถูกลบ</option>
          <option value="only">เฉพาะที่ถูกลบ</option>
          <option value="with">รวมที่ถูกลบ</option>
        </select>
        {/* ปุ่มค้นหา */}
        <button className="btn btn-primary" type="submit">ค้นหา</button>
        {/* ปุ่มล้างตัวกรอง (แสดงเมื่อมีตัวกรอง) */}
        {[...params.keys()].some((k) => k !== 'page') && (
          <button className="btn btn-ghost" type="button" onClick={() => { setQ(''); setParams(new URLSearchParams()) }}>ล้างตัวกรอง</button>
        )}
      </form>

      {/* error */}
      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {/* ไม่พบ */}
      {data && products.length === 0 && <div className="empty"><p className="empty-title">ไม่พบประกาศ</p><p>ลองเปลี่ยนคำค้นหาหรือตัวกรอง</p></div>}

      {/* มีข้อมูล: ตาราง */}
      {products.length > 0 && (
        <>
          {/* จำนวนทั้งหมด */}
          <p className="result-count">ทั้งหมด {data.total.toLocaleString('th-TH')} รายการ</p>
          <div className="table-wrap">
            <table className="table table-admin">
              {/* หัวตาราง */}
              <thead>
                <tr><th>ประกาศ</th><th className="col-owner">ผู้ลง</th><th>สถานะ</th><th>หมดอายุ</th><th>ลงเมื่อ</th><th><span className="sr-only">จัดการ</span></th></tr>
              </thead>
              <tbody>
                {/* วนแสดงทีละแถว */}
                {products.map((product) => {
                  const st = productStatus(product) // สถานะที่แสดง
                  return (
                    // แถว (ถูกลบ = สีจาง)
                    <tr key={product.id} className={product.deleted_at ? 'row-deleted' : ''}>
                      {/* คอลัมน์ประกาศ: รูป + ชื่อ + ประเภท + ราคา */}
                      <td data-label="ประกาศ">
                        <div className="cell-product">
                          {/* รูปย่อ */}
                          {product.image
                            ? <img className="thumb thumb-xs" src={product.image} alt="" />
                            : <div className="thumb thumb-xs thumb-empty" aria-hidden="true" />}
                          <div className="cell-product-text">
                            {/* ชื่อ (ยังไม่ลบ = ลิงก์ไปหน้าสินค้า) */}
                            {product.deleted_at
                              ? <span className="row-title">{product.title}</span>
                              : <Link to={`/products/${product.id}`} className="row-title" title={product.title}>{product.title}</Link>}
                            {/* ประเภท + ราคา */}
                            <span className="cell-sub">
                              <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>
                              {priceText(product)}
                            </span>
                          </div>
                        </div>
                      </td>
                      {/* คอลัมน์ผู้ลง: ชื่อ + อีเมล */}
                      <td data-label="ผู้ลง" className="col-owner">
                        <div className="cell-stack">
                          <span className="cell-clip" title={product.owner.name}>{product.owner.name}</span>
                          <span className="cell-clip card-meta" title={product.owner.email}>{product.owner.email}</span>
                        </div>
                      </td>
                      {/* คอลัมน์สถานะ (+เหตุผลที่ลบ) */}
                      <td data-label="สถานะ">
                        <Badge tone={st.tone}>{st.label}</Badge>
                        {product.deleted_at && product.removed_reason && (
                          <span className="cell-reason" title={product.removed_reason}>เหตุผล: {product.removed_reason}</span>
                        )}
                      </td>
                      {/* คอลัมน์หมดอายุ */}
                      <td data-label="หมดอายุ"><ExpiryCell product={product} /></td>
                      {/* คอลัมน์วันที่ลง */}
                      <td data-label="ลงเมื่อ" className="cell-date" title={dateText(product.created_at)}>{shortThaiDate(product.created_at)}</td>
                      {/* คอลัมน์จัดการ: ถูกลบ = ปุ่มกู้คืน, ปกติ = เมนูลบ */}
                      <td className="cell-actions">
                        {product.deleted_at ? (
                          <button type="button" className="btn btn-outline" disabled={busyId === product.id} onClick={() => restore(product)}>กู้คืน</button>
                        ) : (
                          <MoreMenu
                            label={`ตัวเลือกของประกาศ ${product.title}`} // คำอธิบาย
                            disabled={busyId === product.id} // กำลังทำรายการ
                            items={[{ label: 'ลบประกาศ…', danger: true, onSelect: () => remove(product) }]} // ตัวเลือก
                          />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* ตัวเปลี่ยนหน้า */}
          {data.last_page > 1 && (
            <nav className="pager" aria-label="เปลี่ยนหน้า">
              <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>ก่อนหน้า</button>
              <span>หน้า {data.current_page} / {data.last_page}</span>
              <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => update({ page: String(page + 1) })}>ถัดไป</button>
            </nav>
          )}
        </>
      )}
    </>
  )
}
