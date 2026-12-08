// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminDashboard.jsx
// หน้าที่: หน้าแอดมิน "ภาพรวม" (Dashboard) — งานค้างที่ต้องทำ, การ์ดตัวเลข KPI 4 ใบ,
//         กราฟผู้ใช้ใหม่/ประกาศใหม่ 30 วัน, แถบสัดส่วนสถานะประกาศและการเช่า, ตารางประกาศล่าสุด
// URL: /admin
// API ที่ใช้: GET /api/admin/stats, GET /api/admin/products?per_page=20 (เอารูปย่อ)
// ============================================================================
import { Link, useNavigate } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts' // ไลบรารีวาดกราฟ
import AdminIcon from '../../components/AdminIcon' // ไอคอน
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import Badge from '../../components/Badge' // ป้ายสถานะ
import { STATUS_LABELS, TYPE_LABEL, baht, percentages, priceText, productStatus, shortThaiDate, thaiDate } from '../../utils' // ตัวช่วยต่างๆ

const n = (value) => Number(value || 0).toLocaleString('th-TH') // จัดรูปแบบตัวเลข: 1234 -> '1,234'

// สีของแต่ละสถานะอยู่ใน admin.css (ตัวแปร --seg-*) เพื่อให้เปลี่ยนตามโหมดมืด/สว่าง
// ชื่อสถานะประกาศมาจาก STATUS_LABELS (ที่เดียวกับตัวกรองและ badge) ส่วน "ถูกลบ" แสดงแยกใต้กราฟ ไม่นับในสัดส่วน
const PRODUCT_SEGMENTS = [
  ['available', STATUS_LABELS.available.label, 'green'], // ว่าง
  ['expired', STATUS_LABELS.expired.label, 'red'], // หมดอายุ
  ['pending', STATUS_LABELS.pending.label, 'amber'], // กำลังทำรายการ
  ['closed', STATUS_LABELS.closed.label, 'slate'], // ขาย/ปล่อยเช่าแล้ว
]
// ส่วนของแถบสถานะการเช่า: [key, ชื่อ, สี]
const RENTAL_SEGMENTS = [
  ['pending', 'รอตอบรับ', 'amber'],
  ['approved', 'รับแล้ว', 'violet-soft'],
  ['picked_up', 'กำลังเช่า', 'violet'],
  ['returned', 'คืนแล้ว', 'green'],
  ['rejected', 'ปฏิเสธ', 'red'],
  ['cancelled', 'ยกเลิก', 'slate'],
]

// แถบ "ต้องดำเนินการ": งานค้างที่แอดมินต้องลงมือ ไม่มีงานค้างให้บอกด้วยสีเขียว
function TodoBar({ reports, orders }) {
  // รายการงานค้าง (เอาเฉพาะที่มีจำนวน > 0)
  const items = [
    { key: 'reports', label: 'รายงานรอตรวจ', count: reports, to: '/admin/reports' },
    { key: 'orders', label: 'ออเดอร์เครดิตรอยืนยัน', count: orders, to: '/admin/orders' },
  ].filter((item) => item.count > 0)

  // ไม่มีงานค้าง
  if (items.length === 0) {
    return (
      <p className="todo-clear" role="status">
        <AdminIcon name="check" /> ไม่มีงานค้าง ✓
      </p>
    )
  }
  return (
    // การ์ดงานค้าง
    <section className="todo-bar" aria-label="ต้องดำเนินการ">
      {items.map((item) => (
        <div key={item.key} className="todo-card">
          {/* จำนวน */}
          <span className="todo-n">{n(item.count)}</span>
          {/* ชื่องาน */}
          <span className="todo-label">{item.label}</span>
          {/* ปุ่มไปจัดการ */}
          <Link to={item.to} className="btn btn-outline">ไปจัดการ</Link>
        </div>
      ))}
    </section>
  )
}

// การ์ดตัวเลข KPI 1 ใบ (ค่าปัจจุบัน + เพิ่มขึ้นใน 7 วัน)
function Kpi({ icon, label, value, delta, money = false }) {
  const up = delta > 0 // เพิ่มขึ้นไหม
  const gain = money ? baht(delta) : n(delta) // ข้อความส่วนที่เพิ่ม
  return (
    <div className="kpi">
      {/* ไอคอน */}
      <span className="kpi-icon"><AdminIcon name={icon} /></span>
      {/* ชื่อ */}
      <p className="kpi-label">{label}</p>
      {/* ค่า */}
      <p className="kpi-n">{money ? baht(value) : n(value)}</p>
      {/* ส่วนเพิ่มใน 7 วัน (มีลูกศรขึ้นถ้าเพิ่ม) */}
      <p className={`kpi-delta${up ? ' is-up' : ''}`}>
        {up && <svg className="kpi-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>}
        {up ? `+${gain}` : '+0'} ใน 7 วัน
      </p>
    </div>
  )
}

// แถบซ้อนแสดงสัดส่วน + คำอธิบายสีพร้อมตัวเลข (แทนการ์ดตัวเลขย่อยของแต่ละสถานะ)
function StackedCard({ title, segments, counts, emptyText, extra }) {
  const rows = segments.map(([key, label, color]) => ({ key, label, color, value: Number(counts[key] || 0) })) // จับคู่จำนวนกับแต่ละสถานะ
  const total = rows.reduce((sum, r) => sum + r.value, 0) // รวมทั้งหมด
  const pct = percentages(rows.map((r) => r.value)) // เปอร์เซ็นต์ (รวมได้ 100)

  return (
    <section className="panel" aria-label={title}>
      {/* หัวข้อ */}
      <h2 className="panel-title">{title}</h2>
      {total === 0 ? (
        // ไม่มีข้อมูล
        <p className="card-meta">{emptyText}</p>
      ) : (
        <>
          {/* แถบสีซ้อนกัน (ยาวตามสัดส่วน) */}
          <div className="stack-bar" role="img" aria-label={rows.map((r) => `${r.label} ${r.value}`).join(', ')}>
            {rows.filter((r) => r.value > 0).map((r) => (
              <span key={r.key} className={`sg sg-${r.color}`} style={{ flexGrow: r.value }} title={`${r.label} ${n(r.value)}`} />
            ))}
          </div>
          {/* คำอธิบายสี + จำนวน + เปอร์เซ็นต์ */}
          <ul className="legend">
            {rows.map((r, i) => (
              <li key={r.key}>
                <span className={`dot sg-${r.color}`} aria-hidden="true" />
                <span className="legend-label">{r.label}</span>
                <strong>{n(r.value)}</strong>
                <span className="legend-pct">{pct[i]}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* ส่วนเสริมใต้การ์ด (ถ้าส่งมา) */}
      {extra}
    </section>
  )
}

// '2026-11-28' -> '28/11' (ใช้บนแกน X ของกราฟ)
const shortDate = (ymd) => {
  const [, m, d] = ymd.split('-')
  return `${Number(d)}/${Number(m)}`
}

// กราฟเส้นผู้ใช้ใหม่ + ประกาศใหม่ 30 วัน
function GrowthChart({ series }) {
  const newUsers = series.reduce((sum, d) => sum + d.users, 0) // รวมผู้ใช้ใหม่
  const newProducts = series.reduce((sum, d) => sum + d.products, 0) // รวมประกาศใหม่
  return (
    <section className="panel panel-chart" aria-label="ผู้ใช้ใหม่และประกาศใหม่ 30 วัน">
      {/* หัวข้อ */}
      <h2 className="panel-title">ผู้ใช้ใหม่และประกาศใหม่ 30 วันล่าสุด</h2>
      {/* สรุปเป็นข้อความสำหรับโปรแกรมอ่านจอ */}
      <p className="sr-only">ผู้ใช้ใหม่ {newUsers} คน ประกาศใหม่ {newProducts} ชิ้น ใน 30 วันที่ผ่านมา</p>
      <div className="chart" aria-hidden="true">
        {/* สูงเต็มการ์ด (ยืดตามคอลัมน์สถานะด้านขวา) ขั้นต่ำ 260px กำหนดใน admin-ux.css */}
        <ResponsiveContainer width="100%" height="100%">
          {/* กราฟเส้น */}
          <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            {/* เส้นตารางแนวนอน */}
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 4" vertical={false} />
            {/* แกน X: วันที่ (แสดงทุก 5 วัน) */}
            <XAxis dataKey="date" tickFormatter={shortDate} interval={4} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--line)" />
            {/* แกน Y: จำนวน (เริ่มที่ 0 ไม่มีทศนิยม) */}
            <YAxis domain={[0, 'auto']} allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--line)" width={40} />
            {/* กล่องตัวเลขตอนชี้เมาส์ */}
            <Tooltip
              labelFormatter={(ymd) => thaiDate(ymd)} // หัวกล่องเป็นวันที่ไทย
              contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' }} // สไตล์กล่อง
              labelStyle={{ color: 'var(--ink)', fontWeight: 700 }} // สไตล์หัว
              itemStyle={{ fontWeight: 600 }} // สไตล์รายการ
            />
            {/* คำอธิบายเส้น */}
            <Legend wrapperStyle={{ fontSize: 13, color: 'var(--ink)' }} />
            {/* monotone ไม่พุ่งเกินจุดข้อมูล (ไม่ต่ำกว่า 0) สีสองเส้นแยกกันด้วยตัวแปร --chart-* ใน admin.css */}
            <Line type="monotone" dataKey="users" name="ผู้ใช้ใหม่" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="products" name="ประกาศใหม่" stroke="var(--chart-2)" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

// ตารางประกาศล่าสุด
function RecentProducts({ products, images }) {
  const navigate = useNavigate() // เปลี่ยนหน้า (คลิกทั้งแถว)
  return (
    <section className="panel" aria-label="ประกาศล่าสุด">
      {/* หัว: ชื่อ + ลิงก์ดูทั้งหมด */}
      <div className="panel-head">
        <h2 className="panel-title">ประกาศล่าสุด</h2>
        <Link to="/admin/products" className="link">ดูทั้งหมด</Link>
      </div>
      {products.length === 0 ? (
        // ไม่มีประกาศ
        <p className="card-meta">ยังไม่มีประกาศ</p>
      ) : (
        // ตาราง
        <div className="table-wrap">
          <table className="table">
            {/* หัวตาราง */}
            <thead>
              <tr><th>ประกาศ</th><th>ประเภท</th><th>ราคา</th><th>สถานะ</th><th>ลงเมื่อ</th></tr>
            </thead>
            <tbody>
              {/* วนแสดงทีละแถว (คลิกแถว = เปิดหน้าสินค้า) */}
              {products.map((p) => (
                <tr key={p.id} className="row-link" onClick={() => navigate(`/products/${p.id}`)}>
                  {/* รูป + ชื่อ + ผู้ลง */}
                  <td data-label="ประกาศ">
                    <div className="cell-product">
                      {images[p.id]
                        ? <img className="thumb thumb-xs" src={images[p.id]} alt="" />
                        : <div className="thumb thumb-xs thumb-empty" aria-hidden="true" />}
                      <div className="cell-product-text">
                        {/* ลิงก์จริงไว้ให้คีย์บอร์ด/โปรแกรมอ่านจอ ส่วนการคลิกทั้งแถวเป็นทางลัดของเมาส์ */}
                        <Link to={`/products/${p.id}`} className="row-title" onClick={(e) => e.stopPropagation()}>{p.title}</Link>
                        <span className="card-meta">{p.owner}</span>
                      </div>
                    </div>
                  </td>
                  {/* ประเภท */}
                  <td data-label="ประเภท"><span className={`badge badge-${p.type}`}>{TYPE_LABEL[p.type]}</span></td>
                  {/* ราคา */}
                  <td data-label="ราคา">{priceText(p)}</td>
                  {/* สถานะ */}
                  <td data-label="สถานะ">
                    <Badge tone={productStatus(p).tone}>{productStatus(p).label}</Badge>
                  </td>
                  {/* วันที่ลง */}
                  <td data-label="ลงเมื่อ" className="cell-date">{shortThaiDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// หน้าหลัก Dashboard
export default function AdminDashboard() {
  const { data, error, loading } = useApi('/admin/stats') // ดึงสถิติทั้งหมด
  // overview.recent_products ไม่มีรูป: ใช้รูปจากรายการประกาศของแอดมิน (endpoint เดิม ไม่แก้ API)
  const listing = useApi('/admin/products?per_page=20')
  const images = Object.fromEntries((listing.data?.data || []).map((p) => [p.id, p.image])) // { id: รูป }

  if (error) return <p className="notice notice-error" role="alert">{error}</p> // error
  if (loading || !data) return <p className="page-sub">กำลังโหลด…</p> // กำลังโหลด

  const { kpi, series, recent_products: recent } = data.overview // แยกข้อมูลภาพรวม

  return (
    <div className="dash">
      {/* งานค้าง */}
      <TodoBar reports={data.reports.open} orders={data.revenue.orders_pending} />

      {/* การ์ด KPI 4 ใบ */}
      <div className="kpis">
        <Kpi icon="users" label="ผู้ใช้ทั้งหมด" value={kpi.users.value} delta={kpi.users.new_7d} />
        <Kpi icon="products" label="ประกาศที่เปิดอยู่" value={kpi.products.value} delta={kpi.products.new_7d} />
        <Kpi icon="rentals" label="การเช่าที่กำลังดำเนิน" value={kpi.rentals.value} delta={kpi.rentals.new_7d} />
        <Kpi icon="revenue" label="รายได้เครดิตเดือนนี้" value={kpi.revenue.value} delta={kpi.revenue.new_7d} money />
      </div>

      {/* แถวกราฟ + แถบสถานะ */}
      <div className="dash-row">
        {/* กราฟ 30 วัน */}
        <GrowthChart series={series} />
        <div className="dash-side">
          {/* สถานะประกาศ */}
          <StackedCard
            title="สถานะประกาศ" // หัวข้อ
            segments={PRODUCT_SEGMENTS} // ส่วนของแถบ
            counts={data.products.by_status} // จำนวนแต่ละสถานะ
            emptyText="ยังไม่มีประกาศ" // ข้อความเมื่อว่าง
            extra={
              <p className="legend-extra">
                ถูกลบ <strong>{n(data.products.deleted)}</strong> ประกาศ (ไม่นับรวมในสัดส่วน) ·{' '}
                <Link to="/admin/products?deleted=only" className="link">ดู</Link>
              </p>
            } // บรรทัดเสริม: จำนวนที่ถูกลบ
          />
          {/* สถานะการเช่า */}
          <StackedCard title="สถานะการเช่า" segments={RENTAL_SEGMENTS} counts={data.rentals.by_status} emptyText="ยังไม่มีรายการเช่า" />
        </div>
      </div>

      {/* ตารางประกาศล่าสุด */}
      <RecentProducts products={recent} images={images} />
    </div>
  )
}
