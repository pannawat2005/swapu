import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useApi } from '../useApi'
import { ORDER_STATUS, baht, dateText } from '../utils'

const TYPE_LABEL = {
  welcome: 'เครดิตต้อนรับ',
  purchase: 'ซื้อแพ็กเกจ',
  listing: 'ลงประกาศ',
  upgrade: 'ปรับราคาประกาศ',
  renewal: 'ต่ออายุประกาศ',
  admin: 'ผู้ดูแลปรับให้',
}

export default function CreditsPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') || 1)
  const pricing = useApi('/pricing')
  const history = useApi(`/my/credits?page=${page}`)
  const orders = useApi('/credit-orders')
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  async function buy(pkg) {
    setBusyId(pkg.id)
    setError('')
    try {
      const { data } = await api.post('/credit-orders', { package_id: pkg.id })
      navigate(`/credits/orders/${data.data.id}`)
    } catch (err) {
      setError(fieldErrors(err).package_id || errorMessage(err))
      setBusyId(null)
    }
  }

  const p = pricing.data
  const rows = history.data?.transactions?.data || []
  const orderList = orders.data?.data || []

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">เครดิตลงประกาศ</h1>
        <p className="page-sub">ลงขายหรือให้เช่า 1 ประกาศใช้เครดิตตามมูลค่าสินค้า ประกาศมีอายุ {p?.listing_days ?? 30} วัน ต่ออายุด้วยเครดิต</p>
      </div>

      {(pricing.error || error) && <p className="notice notice-error" role="alert">{error || pricing.error}</p>}

      <section className="balance-card" aria-label="เครดิตคงเหลือ">
        <div>
          <p className="balance-label">เครดิตคงเหลือ</p>
          <p className="balance-n">{(p?.balance ?? history.data?.balance ?? 0).toLocaleString('th-TH')}</p>
        </div>
        <Link to="/products/new" className="btn btn-primary">+ ลงประกาศ</Link>
      </section>

      {p && (
        <>
          <section className="credit-section">
            <h2 className="stat-title">ซื้อเครดิตเพิ่ม</h2>
            {!p.payments_ready && (
              <p className="notice notice-error" role="status">ยังไม่เปิดให้ซื้อเครดิต (ผู้ดูแลระบบยังไม่ได้ตั้งค่าบัญชีรับเงิน)</p>
            )}
            <div className="packages">
              {p.packages.map((pkg) => (
                <div key={pkg.id} className="package">
                  <p className="package-name">{pkg.name}</p>
                  <p className="package-credits">{pkg.credits.toLocaleString('th-TH')} <span>เครดิต</span></p>
                  <p className="package-price">{baht(pkg.price)}</p>
                  <p className="card-meta">เฉลี่ย ฿{(pkg.price / pkg.credits).toFixed(2)} ต่อเครดิต</p>
                  <button type="button" className="btn btn-primary btn-block" disabled={!p.payments_ready || busyId === pkg.id} onClick={() => buy(pkg)}>
                    {busyId === pkg.id ? 'กำลังสร้างออเดอร์…' : 'ซื้อแพ็กนี้'}
                  </button>
                </div>
              ))}
              {p.packages.length === 0 && <p className="page-sub">ตอนนี้ยังไม่มีแพ็กเกจที่เปิดขาย</p>}
            </div>
          </section>

          <section className="credit-section">
            <h2 className="stat-title">ลงประกาศหนึ่งชิ้นใช้กี่เครดิต</h2>
            <p className="card-meta">
              คิดตามมูลค่าสินค้า: ราคาขาย (สินค้าให้เช่าใช้เงินมัดจำ ถ้าไม่มีมัดจำใช้ค่าเช่า 10 วัน) ชิ้นยิ่งใหญ่ยิ่งใช้เครดิตมากขึ้น
            </p>
            <ul className="tiers">
              {p.tiers.map((tier, i) => {
                const next = p.tiers[i + 1]
                return (
                  <li key={tier.min_value}>
                    <span>{next ? `${baht(tier.min_value)} – ${baht(next.min_value - 1)}` : `${baht(tier.min_value)} ขึ้นไป`}</span>
                    <strong>{tier.credits} เครดิต</strong>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}

      <section className="credit-section">
        <h2 className="stat-title">ออเดอร์ของฉัน</h2>
        {orders.data && orderList.length === 0 && <p className="page-sub">ยังไม่มีออเดอร์</p>}
        <ul className="rows">
          {orderList.map((order) => (
            <li key={order.id} className="row-item">
              <div className="row-main">
                <strong>{order.package_name}</strong> · {order.credits} เครดิต · {baht(order.amount)}
                <p className="card-meta">{order.reference} · {dateText(order.created_at)}</p>
                {order.status === 'rejected' && order.admin_note && <p className="msg error">เหตุผล: {order.admin_note}</p>}
              </div>
              <span className={`badge ${ORDER_STATUS[order.status].badge}`}>{ORDER_STATUS[order.status].label}</span>
              {order.status === 'pending' && (
                <Link to={`/credits/orders/${order.id}`} className="btn btn-outline">{order.has_slip ? 'ดูสถานะ' : 'ชำระเงิน'}</Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="credit-section">
        <h2 className="stat-title">ประวัติเครดิต</h2>
        {history.data && rows.length === 0 && <p className="page-sub">ยังไม่มีรายการ</p>}
        <ul className="rows">
          {rows.map((t) => (
            <li key={t.id} className="row-item">
              <div className="row-main">
                <strong>{TYPE_LABEL[t.type] || t.type}</strong>
                <p className="card-meta">
                  {t.product ? <Link to={`/products/${t.product.id}`}>{t.product.title}</Link> : t.note} · {dateText(t.created_at)}
                </p>
              </div>
              <span className={`ledger ${t.amount > 0 ? 'ledger-plus' : 'ledger-minus'}`}>{t.amount > 0 ? '+' : ''}{t.amount}</span>
              <span className="card-meta ledger-balance">คงเหลือ {t.balance_after}</span>
            </li>
          ))}
        </ul>
        {history.data && history.data.transactions.last_page > 1 && (
          <nav className="pager" aria-label="เปลี่ยนหน้า">
            <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>ก่อนหน้า</button>
            <span>หน้า {history.data.transactions.current_page} / {history.data.transactions.last_page}</span>
            <button className="btn btn-outline" type="button" disabled={page >= history.data.transactions.last_page} onClick={() => setParams({ page: String(page + 1) })}>ถัดไป</button>
          </nav>
        )}
      </section>
    </>
  )
}
