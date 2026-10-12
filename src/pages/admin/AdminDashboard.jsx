import { useApi } from '../../useApi'

const n = (value) => Number(value || 0).toLocaleString('th-TH')

const PRODUCT_STATUS = { available: 'ว่าง', pending: 'กำลังทำรายการ', closed: 'ปิดแล้ว' }
const RENTAL_STATUS = {
  pending: 'รอเจ้าของตอบรับ',
  approved: 'เจ้าของรับแล้ว',
  picked_up: 'กำลังเช่าอยู่',
  returned: 'คืนของแล้ว',
  rejected: 'ถูกปฏิเสธ',
  cancelled: 'ยกเลิกแล้ว',
}

function Stat({ value, label, tone }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-n">{n(value)}</span>
      <span className="stat-l">{label}</span>
    </div>
  )
}

function Group({ title, children }) {
  return (
    <section className="stat-group">
      <h2 className="stat-title">{title}</h2>
      <div className="stats">{children}</div>
    </section>
  )
}

export default function AdminDashboard() {
  const { data, error, loading } = useApi('/admin/stats')

  if (error) return <p className="notice notice-error" role="alert">{error}</p>
  if (loading || !data) return <p className="page-sub">กำลังโหลด…</p>

  const { users, products, rentals } = data

  return (
    <>
      <Group title="ผู้ใช้">
        <Stat value={users.total} label="ผู้ใช้ทั้งหมด" />
        <Stat value={users.new_7d} label="สมัครใหม่ 7 วัน" tone="new" />
        <Stat value={users.suspended} label="ถูกระงับ" tone={users.suspended > 0 ? 'warn' : ''} />
        <Stat value={users.admins} label="แอดมิน" />
      </Group>

      <Group title="ประกาศสินค้า">
        <Stat value={products.total} label="ประกาศทั้งหมด" />
        <Stat value={products.new_7d} label="ลงใหม่ 7 วัน" tone="new" />
        <Stat value={products.by_type.sale} label="ขาย" />
        <Stat value={products.by_type.rent} label="ให้เช่า" />
        {Object.entries(PRODUCT_STATUS).map(([key, label]) => (
          <Stat key={key} value={products.by_status[key]} label={label} />
        ))}
        <Stat value={products.deleted} label="ถูกลบแล้ว" />
      </Group>

      <Group title="การเช่า">
        <Stat value={rentals.total} label="รายการเช่าทั้งหมด" />
        <Stat value={rentals.new_7d} label="ขอเช่าใหม่ 7 วัน" tone="new" />
        {Object.entries(RENTAL_STATUS).map(([key, label]) => (
          <Stat key={key} value={rentals.by_status[key]} label={label} />
        ))}
      </Group>

      <Group title="รายได้จากเครดิต">
        <Stat value={data.revenue.total} label="รายได้รวม (บาท)" tone="new" />
        <Stat value={data.revenue.last_30d} label="รายได้ 30 วัน (บาท)" />
        <Stat value={data.revenue.orders_pending} label="ออเดอร์รอตรวจสลิป" tone={data.revenue.orders_pending > 0 ? 'warn' : ''} />
        <Stat value={data.revenue.orders_approved} label="ออเดอร์ที่อนุมัติแล้ว" />
        <Stat value={data.revenue.credits_sold} label="เครดิตที่ขายได้" />
        <Stat value={data.revenue.credits_used} label="เครดิตที่ถูกใช้ลงประกาศ" />
      </Group>

      <Group title="รายงานและรีวิว">
        <Stat value={data.reports.open} label="รายงานรอตรวจสอบ" tone={data.reports.open > 0 ? 'warn' : ''} />
        <Stat value={data.reports.total} label="รายงานทั้งหมด" />
        <Stat value={data.reviews.total} label="รีวิวทั้งหมด" />
      </Group>

      <Group title="อื่นๆ">
        <Stat value={data.categories} label="หมวดหมู่" />
      </Group>
    </>
  )
}
