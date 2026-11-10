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

// แพ็กที่ราคาต่อเครดิตถูกสุด (ต้องมีมากกว่า 1 แพ็กและไม่เท่ากัน) กับส่วนต่างเทียบแพ็กที่แพงสุด
function bestValue(packages) {
  if (packages.length < 2) return null
  const rate = (pkg) => pkg.price / pkg.credits
  const sorted = [...packages].sort((a, b) => rate(a) - rate(b))
  const best = sorted[0]
  const worst = sorted[sorted.length - 1]
  if (rate(best) >= rate(worst)) return null
  return { id: best.id, saving: Math.round((1 - rate(best) / rate(worst)) * 100) }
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
  const days = p?.listing_days ?? 30
  const best = p ? bestValue(p.packages) : null

  return (
    <div className="cr">
      <div className="page-head">
        <h1 className="page-title">เครดิตลงประกาศ</h1>
        <p className="page-sub">ใช้เครดิตลงขายหรือให้เช่าสินค้า ประกาศแต่ละชิ้นอยู่ได้ {days} วัน ต่ออายุด้วยเครดิต</p>
      </div>

      {(pricing.error || error) && <p className="notice notice-error" role="alert">{error || pricing.error}</p>}

      <section className="cr-balance" aria-label="เครดิตคงเหลือ">
        <div>
          <p className="cr-balance-label">เครดิตคงเหลือ</p>
          <p className="cr-balance-n">
            {(p?.balance ?? history.data?.balance ?? 0).toLocaleString('th-TH')}
            <span> เครดิต</span>
          </p>
        </div>
        <Link to="/products/new" className="btn cr-balance-btn">ลงประกาศ</Link>
      </section>

      {p && (
        <>
          <section className="cr-section" aria-labelledby="cr-buy">
            <div className="cr-head">
              <h2 id="cr-buy" className="cr-title">ซื้อเครดิตเพิ่ม</h2>
              <p className="cr-hint">ชำระผ่าน PromptPay แล้วแนบสลิป ผู้ดูแลตรวจและเติมเครดิตให้</p>
            </div>
            {!p.payments_ready && (
              <p className="notice notice-error" role="status">ยังไม่เปิดให้ซื้อเครดิต (ผู้ดูแลระบบยังไม่ได้ตั้งค่าบัญชีรับเงิน)</p>
            )}
            <div className="cr-packages">
              {p.packages.map((pkg) => {
                const isBest = best?.id === pkg.id
                return (
                  <article key={pkg.id} className={`cr-pkg${isBest ? ' is-best' : ''}`}>
                    <div className="cr-pkg-top">
                      <h3 className="cr-pkg-name">{pkg.name}</h3>
                      {isBest && <span className="cr-pkg-tag">คุ้มที่สุด · ประหยัด {best.saving}%</span>}
                    </div>
                    <p className="cr-pkg-credits">{pkg.credits.toLocaleString('th-TH')}<span> เครดิต</span></p>
                    <p className="cr-pkg-price">{baht(pkg.price)}</p>
                    <p className="cr-pkg-rate">เฉลี่ย ฿{(pkg.price / pkg.credits).toFixed(2)} ต่อเครดิต</p>
                    <button
                      type="button"
                      className={`btn btn-block ${isBest ? 'btn-primary' : 'btn-outline'}`}
                      disabled={!p.payments_ready || busyId === pkg.id}
                      onClick={() => buy(pkg)}
                    >
                      {busyId === pkg.id ? 'กำลังสร้างออเดอร์…' : 'ซื้อแพ็กนี้'}
                    </button>
                  </article>
                )
              })}
              {p.packages.length === 0 && <p className="page-sub">ตอนนี้ยังไม่มีแพ็กเกจที่เปิดขาย</p>}
            </div>
          </section>

          <section className="cr-section" aria-labelledby="cr-cost">
            <div className="cr-head">
              <h2 id="cr-cost" className="cr-title">ลงประกาศหนึ่งชิ้นใช้กี่เครดิต</h2>
              <p className="cr-hint">คิดตามมูลค่าสินค้า สินค้าให้เช่าใช้เงินมัดจำ ถ้าไม่มีมัดจำใช้ค่าเช่า 10 วัน</p>
            </div>
            <div className="cr-table-wrap">
              <table className="cr-table">
                <thead>
                  <tr>
                    <th scope="col">มูลค่าสินค้า</th>
                    <th scope="col" className="num">เครดิตต่อประกาศ</th>
                  </tr>
                </thead>
                <tbody>
                  {p.tiers.map((tier, i) => {
                    const next = p.tiers[i + 1]
                    return (
                      <tr key={tier.min_value}>
                        <td>{next ? `${baht(tier.min_value)} – ${baht(next.min_value - 1)}` : `${baht(tier.min_value)} ขึ้นไป`}</td>
                        <td className="num">{tier.credits}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="cr-section" aria-labelledby="cr-orders">
        <div className="cr-head">
          <h2 id="cr-orders" className="cr-title">ออเดอร์ของฉัน</h2>
        </div>
        {orders.data && orderList.length === 0 && <p className="cr-empty">ยังไม่มีออเดอร์</p>}
        {orderList.length > 0 && (
          <ul className="cr-list">
            {orderList.map((order) => (
              <li key={order.id} className="cr-item">
                <div className="cr-item-main">
                  <p className="cr-item-title">{order.package_name} · {order.credits} เครดิต · {baht(order.amount)}</p>
                  <p className="cr-item-meta">{order.reference} · {dateText(order.created_at)}</p>
                  {order.status === 'rejected' && order.admin_note && <p className="cr-item-note">เหตุผล: {order.admin_note}</p>}
                </div>
                <span className={`badge ${ORDER_STATUS[order.status].badge}`}>{ORDER_STATUS[order.status].label}</span>
                {order.status === 'pending' && (
                  <Link to={`/credits/orders/${order.id}`} className="btn btn-outline">{order.has_slip ? 'ดูสถานะ' : 'ชำระเงิน'}</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cr-section" aria-labelledby="cr-history">
        <div className="cr-head">
          <h2 id="cr-history" className="cr-title">ประวัติเครดิต</h2>
        </div>
        {history.data && rows.length === 0 && <p className="cr-empty">ยังไม่มีรายการ</p>}
        {rows.length > 0 && (
          <ul className="cr-list">
            {rows.map((t) => (
              <li key={t.id} className="cr-item cr-ledger">
                <div className="cr-item-main">
                  <p className="cr-item-title">{TYPE_LABEL[t.type] || t.type}</p>
                  <p className="cr-item-meta">
                    {t.product ? <Link to={`/products/${t.product.id}`}>{t.product.title}</Link> : t.note} · {dateText(t.created_at)}
                  </p>
                </div>
                <span className={`cr-amount ${t.amount > 0 ? 'is-plus' : 'is-minus'}`}>{t.amount > 0 ? '+' : ''}{t.amount}</span>
                <span className="cr-after">คงเหลือ {t.balance_after}</span>
              </li>
            ))}
          </ul>
        )}
        {history.data && history.data.transactions.last_page > 1 && (
          <nav className="pager" aria-label="เปลี่ยนหน้า">
            <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>ก่อนหน้า</button>
            <span>หน้า {history.data.transactions.current_page} / {history.data.transactions.last_page}</span>
            <button className="btn btn-outline" type="button" disabled={page >= history.data.transactions.last_page} onClick={() => setParams({ page: String(page + 1) })}>ถัดไป</button>
          </nav>
        )}
      </section>
    </div>
  )
}
