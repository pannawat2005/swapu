import { Link, useNavigate } from 'react-router-dom'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import AdminIcon from '../../components/AdminIcon'
import { useApi } from '../../useApi'
import { TYPE_LABEL, baht, priceText, shortThaiDate, statusLabel, thaiDate } from '../../utils'

const n = (value) => Number(value || 0).toLocaleString('th-TH')

// สีของแต่ละสถานะอยู่ใน admin.css (ตัวแปร --seg-*) เพื่อให้เปลี่ยนตามโหมดมืด/สว่าง
const PRODUCT_SEGMENTS = [
  ['available', 'ว่าง', 'green'],
  ['pending', 'กำลังทำรายการ', 'amber'],
  ['closed', 'ปิดแล้ว', 'slate'],
  ['deleted', 'ถูกลบ', 'red'],
]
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
  const items = [
    { key: 'reports', label: 'รายงานรอตรวจ', count: reports, to: '/admin/reports' },
    { key: 'orders', label: 'ออเดอร์เครดิตรอยืนยัน', count: orders, to: '/admin/orders' },
  ].filter((item) => item.count > 0)

  if (items.length === 0) {
    return (
      <p className="todo-clear" role="status">
        <AdminIcon name="check" /> ไม่มีงานค้าง ✓
      </p>
    )
  }
  return (
    <section className="todo-bar" aria-label="ต้องดำเนินการ">
      {items.map((item) => (
        <div key={item.key} className="todo-card">
          <span className="todo-n">{n(item.count)}</span>
          <span className="todo-label">{item.label}</span>
          <Link to={item.to} className="btn btn-outline">ไปจัดการ</Link>
        </div>
      ))}
    </section>
  )
}

function Kpi({ icon, label, value, delta, money = false }) {
  const up = delta > 0
  const gain = money ? baht(delta) : n(delta)
  return (
    <div className="kpi">
      <span className="kpi-icon"><AdminIcon name={icon} /></span>
      <p className="kpi-label">{label}</p>
      <p className="kpi-n">{money ? baht(value) : n(value)}</p>
      <p className={`kpi-delta${up ? ' is-up' : ''}`}>
        {up && <svg className="kpi-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>}
        {up ? `+${gain}` : '+0'} ใน 7 วัน
      </p>
    </div>
  )
}

// แถบซ้อนแสดงสัดส่วน + คำอธิบายสีพร้อมตัวเลข (แทนการ์ดตัวเลขย่อยของแต่ละสถานะ)
function StackedCard({ title, segments, counts, emptyText }) {
  const rows = segments.map(([key, label, color]) => ({ key, label, color, value: Number(counts[key] || 0) }))
  const total = rows.reduce((sum, r) => sum + r.value, 0)

  return (
    <section className="panel" aria-label={title}>
      <h2 className="panel-title">{title}</h2>
      {total === 0 ? (
        <p className="card-meta">{emptyText}</p>
      ) : (
        <>
          <div className="stack-bar" role="img" aria-label={rows.map((r) => `${r.label} ${r.value}`).join(', ')}>
            {rows.filter((r) => r.value > 0).map((r) => (
              <span key={r.key} className={`sg sg-${r.color}`} style={{ flexGrow: r.value }} title={`${r.label} ${n(r.value)}`} />
            ))}
          </div>
          <ul className="legend">
            {rows.map((r) => (
              <li key={r.key}>
                <span className={`dot sg-${r.color}`} aria-hidden="true" />
                <span className="legend-label">{r.label}</span>
                <strong>{n(r.value)}</strong>
                <span className="legend-pct">{total ? Math.round((r.value / total) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

const shortDate = (ymd) => {
  const [, m, d] = ymd.split('-')
  return `${Number(d)}/${Number(m)}`
}

function GrowthChart({ series }) {
  const newUsers = series.reduce((sum, d) => sum + d.users, 0)
  const newProducts = series.reduce((sum, d) => sum + d.products, 0)
  return (
    <section className="panel panel-chart" aria-label="ผู้ใช้ใหม่และประกาศใหม่ 30 วัน">
      <h2 className="panel-title">ผู้ใช้ใหม่และประกาศใหม่ 30 วันล่าสุด</h2>
      <p className="sr-only">ผู้ใช้ใหม่ {newUsers} คน ประกาศใหม่ {newProducts} ชิ้น ใน 30 วันที่ผ่านมา</p>
      <div className="chart" aria-hidden="true">
        {/* สูงเต็มการ์ด (ยืดตามคอลัมน์สถานะด้านขวา) ขั้นต่ำ 260px กำหนดใน admin-ux.css */}
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} interval={4} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--line)" />
            <YAxis domain={[0, 'auto']} allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--line)" width={40} />
            <Tooltip
              labelFormatter={(ymd) => thaiDate(ymd)}
              contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' }}
              labelStyle={{ color: 'var(--ink)', fontWeight: 700 }}
              itemStyle={{ fontWeight: 600 }}
            />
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

function RecentProducts({ products, images }) {
  const navigate = useNavigate()
  return (
    <section className="panel" aria-label="ประกาศล่าสุด">
      <div className="panel-head">
        <h2 className="panel-title">ประกาศล่าสุด</h2>
        <Link to="/admin/products" className="link">ดูทั้งหมด</Link>
      </div>
      {products.length === 0 ? (
        <p className="card-meta">ยังไม่มีประกาศ</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>ประกาศ</th><th>ประเภท</th><th>ราคา</th><th>สถานะ</th><th>ลงเมื่อ</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="row-link" onClick={() => navigate(`/products/${p.id}`)}>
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
                  <td data-label="ประเภท"><span className={`badge badge-${p.type}`}>{TYPE_LABEL[p.type]}</span></td>
                  <td data-label="ราคา">{priceText(p)}</td>
                  <td data-label="สถานะ">
                    <span className={`badge ${p.status === 'available' ? 'badge-ok' : 'badge-muted'}`}>{statusLabel(p)}</span>
                  </td>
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

export default function AdminDashboard() {
  const { data, error, loading } = useApi('/admin/stats')
  // overview.recent_products ไม่มีรูป: ใช้รูปจากรายการประกาศของแอดมิน (endpoint เดิม ไม่แก้ API)
  const listing = useApi('/admin/products?per_page=20')
  const images = Object.fromEntries((listing.data?.data || []).map((p) => [p.id, p.image]))

  if (error) return <p className="notice notice-error" role="alert">{error}</p>
  if (loading || !data) return <p className="page-sub">กำลังโหลด…</p>

  const { kpi, series, recent_products: recent } = data.overview

  return (
    <div className="dash">
      <TodoBar reports={data.reports.open} orders={data.revenue.orders_pending} />

      <div className="kpis">
        <Kpi icon="users" label="ผู้ใช้ทั้งหมด" value={kpi.users.value} delta={kpi.users.new_7d} />
        <Kpi icon="products" label="ประกาศที่เปิดอยู่" value={kpi.products.value} delta={kpi.products.new_7d} />
        <Kpi icon="rentals" label="การเช่าที่กำลังดำเนิน" value={kpi.rentals.value} delta={kpi.rentals.new_7d} />
        <Kpi icon="revenue" label="รายได้เครดิตเดือนนี้" value={kpi.revenue.value} delta={kpi.revenue.new_7d} money />
      </div>

      <div className="dash-row">
        <GrowthChart series={series} />
        <div className="dash-side">
          <StackedCard
            title="สถานะประกาศ"
            segments={PRODUCT_SEGMENTS}
            counts={{ ...data.products.by_status, deleted: data.products.deleted }}
            emptyText="ยังไม่มีประกาศ"
          />
          <StackedCard title="สถานะการเช่า" segments={RENTAL_SEGMENTS} counts={data.rentals.by_status} emptyText="ยังไม่มีรายการเช่า" />
        </div>
      </div>

      <RecentProducts products={recent} images={images} />
    </div>
  )
}
