// ============================================================================
// ไฟล์: swapu-web/src/pages/CreditsPage.jsx
// หน้าที่: หน้า "เติมเครดิต" — เครดิตคงเหลือ, เลือกแพ็กเกจ (มีป้ายคุ้มที่สุด), ตารางเครดิตต่อประกาศ,
//         แสดง QR พร้อมเพย์, แนบสลิป แล้วส่ง, ประวัติเครดิต (ได้/ใช้/รอตรวจ/ไม่ผ่าน) แบ่งหน้า
// URL: /credits   (กดเลขเครดิตบนแถบเมนู)  — หลังส่งสลิปจะไปหน้า /credits/orders/:id (CreditOrderPage.jsx)
// API ที่ใช้: GET /api/pricing, GET /api/my/credits, GET/POST /api/credit-orders, POST /api/credit-orders/{id}/slip
// ============================================================================
import { useRef, useState } from 'react' // hook ของ React
import { Link, useNavigate, useSearchParams } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า, query ใน URL
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { PaySteps, PaySummary, SlipDrop } from '../components/CreditPay' // ชิ้นส่วนหน้าจ่ายเงิน
import { QR_SIZE, dateTimeText, rememberSlipSent } from '../creditPay' // ขนาด QR, จัดรูปแบบวันเวลา, จำเวลาส่งสลิป
import PromptPayQR from '../components/PromptPayQR' // รูป QR พร้อมเพย์
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { baht } from '../utils' // จัดรูปแบบเงิน

// ชื่อชนิดรายการเครดิต (ตรงกับ credit_transactions.type ฝั่งหลังบ้าน)
const TYPE_LABEL = {
  welcome: 'เครดิตต้อนรับ', // สมัครใหม่ได้ฟรี
  purchase: 'ซื้อแพ็กเกจ', // ซื้อเครดิต
  listing: 'ลงประกาศ', // ใช้ลงประกาศ
  upgrade: 'ปรับราคาประกาศ', // แก้ราคาขึ้นแล้วใช้เครดิตเพิ่ม
  renewal: 'ต่ออายุประกาศ', // ต่ออายุ
  admin: 'ผู้ดูแลปรับให้', // แอดมินเพิ่ม/หักให้
}

const rate = (pkg) => pkg.price / pkg.credits // ราคาต่อ 1 เครดิต

// แพ็กที่ราคาต่อเครดิตถูกที่สุด เทียบกับราคาต่อเครดิตของแพ็กเล็กสุด (เครดิตน้อยสุด)
function bestValue(packages) {
  if (packages.length < 2) return null // มีแพ็กเดียว ไม่ต้องเทียบ
  const smallest = packages.reduce((a, b) => (b.credits < a.credits ? b : a)) // แพ็กที่เครดิตน้อยสุด
  const best = packages.reduce((a, b) => (rate(b) < rate(a) ? b : a)) // แพ็กที่ถูกสุดต่อเครดิต
  if (rate(best) >= rate(smallest)) return null // ไม่ได้ถูกกว่า
  return { id: best.id, saving: Math.round((1 - rate(best) / rate(smallest)) * 100) } // ประหยัดกี่ %
}

// ออเดอร์ที่ยังไม่ได้แนบสลิปของแพ็กนี้ (ใช้ QR เดิมได้เลย ไม่ต้องสร้างออเดอร์ใหม่ซ้ำ)
// ออเดอร์เก็บ snapshot ชื่อ/เครดิต/ราคา ไม่มี package_id จึงเทียบจากสามค่านี้
const unpaidOrderFor = (orders, pkg) =>
  pkg &&
  orders.find(
    (o) => o.status === 'pending' && !o.has_slip && o.payment && o.package_name === pkg.name && o.credits === pkg.credits && o.amount === pkg.price,
  )

// คำอธิบายรายการเครดิต: ลงประกาศ "ชื่อสินค้า" / เติมแพ็กกลาง · อนุมัติแล้ว
function describe(t) {
  // ซื้อแพ็กเกจ: แยกชื่อแพ็กและเลขออเดอร์จากโน้ต
  if (t.type === 'purchase') {
    const m = /^ซื้อ (.+) \((\S+)\)$/.exec(t.note || '')
    return { title: m ? `เติม${m[1]} · อนุมัติแล้ว` : 'เติมเครดิต · อนุมัติแล้ว', meta: m ? `ออเดอร์ ${m[2]}` : null }
  }
  // เกี่ยวกับสินค้า: แสดงชื่อสินค้าเป็นลิงก์
  if (t.product) {
    return { title: <>{TYPE_LABEL[t.type] || t.type} <Link to={`/products/${t.product.id}`}>“{t.product.title}”</Link></>, meta: null }
  }
  // อื่นๆ
  const label = TYPE_LABEL[t.type] || t.type
  return { title: label, meta: t.note && t.note !== label ? t.note : null }
}

export default function CreditsPage() {
  const navigate = useNavigate() // เปลี่ยนหน้า
  const [params, setParams] = useSearchParams() // query string
  const page = Number(params.get('page') || 1) // หน้าของประวัติ
  const pricing = useApi('/pricing') // แพ็กเกจ, อัตรา, ยอดคงเหลือ
  const history = useApi(`/my/credits?page=${page}`) // ประวัติเครดิต
  const orders = useApi('/credit-orders') // ออเดอร์ของเรา
  const [picked, setPicked] = useState(null) // id แพ็กที่ผู้ใช้เลือก (null = ใช้ค่าเริ่มต้น: แพ็กที่คุ้มที่สุด)
  const [created, setCreated] = useState([]) // ออเดอร์ที่เพิ่งสร้างในหน้านี้ (ก่อน /credit-orders โหลดใหม่เสร็จ)
  const [file, setFile] = useState(null) // สลิปที่เลือก
  const [busy, setBusy] = useState('') // '' | 'qr' | 'submit'
  const [error, setError] = useState('') // error
  const radios = useRef([]) // อ้างอิงปุ่มแพ็กเกจ

  const p = pricing.data // ข้อมูลราคา
  const packages = p?.packages || [] // แพ็กเกจที่เปิดขาย
  const best = bestValue(packages) // แพ็กที่คุ้มที่สุด
  const selected = packages.find((x) => x.id === picked) || packages.find((x) => x.id === best?.id) || packages[0] || null // แพ็กที่เลือก
  const orderList = orders.data?.data || [] // ออเดอร์จากเซิร์ฟเวอร์
  const allOrders = [...created.filter((c) => !orderList.some((o) => o.id === c.id)), ...orderList] // รวมออเดอร์ที่เพิ่งสร้าง
  const order = unpaidOrderFor(allOrders, selected) // ออเดอร์ค้างจ่ายของแพ็กที่เลือก
  const rows = history.data?.transactions?.data || [] // รายการประวัติ
  const balance = p?.balance ?? history.data?.balance ?? 0 // เครดิตคงเหลือ
  const minCost = p?.tiers?.length ? Math.min(...p.tiers.map((t) => t.credits)) : 1 // เครดิตต่ำสุดต่อประกาศ
  const days = p?.listing_days ?? 30 // อายุประกาศ
  const ready = Boolean(p?.payments_ready) // ตั้งค่าบัญชีรับเงินแล้วไหม
  // ออเดอร์ที่ยังรอ: บนสุดของประวัติ (เฉพาะหน้าแรก)
  const openOrders = page === 1 ? orderList.filter((o) => o.status === 'pending') : []
  // ออเดอร์ที่ไม่ผ่าน: แทรกตามเวลาในหน้าที่ช่วงเวลาตรงกัน (ไม่ได้เครดิต จึงแสดงเป็นสีเทาขีดฆ่า)
  const time = (x) => new Date(x.created_at).getTime() // เวลาเป็นตัวเลข
  const lastPage = history.data?.transactions?.last_page ?? 1 // หน้าสุดท้าย
  const newest = page === 1 ? Infinity : rows.length ? time(rows[0]) : -Infinity // ขอบเวลาใหม่สุดของหน้านี้
  const oldest = page >= lastPage ? -Infinity : rows.length ? time(rows[rows.length - 1]) : Infinity // ขอบเวลาเก่าสุดของหน้านี้
  // รวมรายการเครดิต + ออเดอร์ที่ไม่ผ่าน เรียงใหม่ไปเก่า
  const timeline = [
    ...rows.map((t) => ({ kind: 'tx', at: time(t), t })),
    ...orderList
      .filter((o) => o.status === 'rejected' && time(o) <= newest && time(o) >= oldest)
      .map((o) => ({ kind: 'rejected', at: time(o), o })),
  ].sort((a, b) => b.at - a.at)

  // เลือกแพ็กเกจ
  function choose(pkg) {
    setPicked(pkg.id)
    setError('')
  }

  // ลูกศรเลื่อนตัวเลือกใน radiogroup (roving tabindex)
  function onRadioKey(e, i) {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } // ทิศทาง
    if (!(e.key in keys)) return
    e.preventDefault()
    const next = (i + keys[e.key] + packages.length) % packages.length // แพ็กถัดไป (วนรอบ)
    choose(packages[next])
    radios.current[next]?.focus()
  }

  // สร้างออเดอร์ใหม่ของแพ็กที่เลือก
  async function createOrder() {
    const { data } = await api.post('/credit-orders', { package_id: selected.id }) // สร้างออเดอร์
    setCreated((list) => [data.data, ...list]) // เก็บไว้ใช้ทันที
    orders.reload() // โหลดรายการออเดอร์ใหม่
    return data.data
  }

  // กด "แสดง QR" (สร้างออเดอร์เพื่อให้ได้ QR ที่มียอดเงิน)
  async function showQr() {
    if (busy || !selected) return
    setBusy('qr')
    setError('')
    try {
      await createOrder()
    } catch (err) {
      setError(fieldErrors(err).package_id || errorMessage(err))
    } finally {
      setBusy('')
    }
  }

  // กดยืนยันการชำระเงิน (ส่งสลิป)
  async function submit() {
    if (busy || !file || !selected) return
    setBusy('submit')
    setError('')
    try {
      const target = order || (await createOrder()) // ใช้ออเดอร์ค้างจ่าย หรือสร้างใหม่
      const form = new FormData()
      form.append('slip', file) // แนบสลิป
      await api.post(`/credit-orders/${target.id}/slip`, form) // อัปโหลดสลิป
      rememberSlipSent(target.id) // จำเวลาส่ง
      navigate(`/credits/orders/${target.id}`) // ไปหน้าออเดอร์
    } catch (err) {
      setError(fieldErrors(err).slip || fieldErrors(err).package_id || errorMessage(err))
      setBusy('')
    }
  }

  return (
    <div className="tu">
      {/* หัวหน้า */}
      <div className="page-head">
        <h1 className="page-title">เติมเครดิต</h1>
        <p className="page-sub">ใช้เครดิตลงขายหรือให้เช่าสินค้า ประกาศแต่ละชิ้นอยู่ได้ {days} วัน ต่ออายุด้วยเครดิต</p>
      </div>

      {/* error */}
      {pricing.error && <p className="notice notice-error" role="alert">{pricing.error}</p>}

      {/* โครง 2 คอลัมน์ */}
      <div className="tu-grid">
        {/* คอลัมน์ซ้าย */}
        <div className="tu-main">
          {/* การ์ดเครดิตคงเหลือ */}
          <section className="tu-card tu-balance" aria-label="เครดิตคงเหลือ">
            <div>
              <p className="tu-balance-label">เครดิตคงเหลือ</p>
              <p className="tu-balance-n">
                {balance.toLocaleString('th-TH')}
                <span> เครดิต</span>
              </p>
              {/* ลงประกาศได้อีกกี่ชิ้น */}
              <p className="tu-balance-sub">
                ลงประกาศได้อีก {Math.floor(balance / minCost).toLocaleString('th-TH')} ประกาศ
                {p?.tiers?.length > 1 && <span className="tu-balance-note"> (สินค้ามูลค่าต่ำกว่า {baht(p.tiers[1].min_value)} ใช้ {minCost} เครดิต)</span>}
              </p>
            </div>
            {/* ปุ่มลงประกาศ */}
            <Link to="/products/new" className="btn btn-outline tu-btn">ลงประกาศ</Link>
          </section>

          {/* ขั้นที่ 1: เลือกแพ็กเกจ */}
          {p && (
            <section className="tu-section tu-sec-pick" aria-labelledby="tu-pick">
              <h2 id="tu-pick" className="tu-title">1. เลือกแพ็กเกจ</h2>
              {packages.length === 0 ? (
                // ไม่มีแพ็กเกจ
                <p className="tu-empty">ตอนนี้ยังไม่มีแพ็กเกจที่เปิดขาย</p>
              ) : (
                // ปุ่มแพ็กเกจแบบ radio
                <div className="tu-packages" role="radiogroup" aria-labelledby="tu-pick">
                  {packages.map((pkg, i) => {
                    const on = selected?.id === pkg.id // เลือกอยู่
                    const isBest = best?.id === pkg.id // คุ้มที่สุด
                    return (
                      <button
                        key={pkg.id} // key
                        ref={(el) => (radios.current[i] = el)} // เก็บอ้างอิง
                        type="button" // ไม่ใช่ submit
                        role="radio" // ทำตัวเหมือน radio
                        aria-checked={on} // เลือกอยู่ไหม
                        tabIndex={on ? 0 : -1} // Tab เข้าได้เฉพาะตัวที่เลือก
                        className={`tu-pkg${on ? ' is-on' : ''}`} // ไฮไลต์
                        onClick={() => choose(pkg)} // กดเลือก
                        onKeyDown={(e) => onRadioKey(e, i)} // ลูกศรเลื่อน
                      >
                        <span className="tu-radio" aria-hidden="true" />
                        <span className="tu-pkg-name">{pkg.name}</span>
                        <span className="tu-pkg-credits">
                          {pkg.credits.toLocaleString('th-TH')}
                          <span> เครดิต</span>
                        </span>
                        <span className="tu-pkg-price">{baht(pkg.price)}</span>
                        <span className="tu-pkg-rate">เฉลี่ย ฿{rate(pkg).toFixed(2)} / เครดิต</span>
                        {isBest && <span className="tu-best">คุ้มที่สุด · ประหยัด {best.saving}%</span>}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* ตารางอัตราเครดิตต่อประกาศ (กดเปิด/ปิดได้) */}
              <details className="tu-tiers">
                <summary>ลงประกาศหนึ่งชิ้นใช้กี่เครดิต</summary>
                <p className="tu-hint">คิดตามมูลค่าสินค้า: ของขายใช้ราคาขาย ของให้เช่าใช้มูลค่าสินค้าที่กรอกไว้</p>
                <table className="tu-table">
                  <thead>
                    <tr>
                      <th scope="col">มูลค่าสินค้า</th>
                      <th scope="col" className="num">เครดิตต่อประกาศ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* แต่ละช่วงราคา */}
                    {p.tiers.map((tier, i) => {
                      const next = p.tiers[i + 1] // ช่วงถัดไป (ไว้บอกขอบบน)
                      return (
                        <tr key={tier.min_value}>
                          <td>{next ? `${baht(tier.min_value)} – ${baht(next.min_value - 1)}` : `${baht(tier.min_value)} ขึ้นไป`}</td>
                          <td className="num">{tier.credits}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </details>
            </section>
          )}

          {/* ประวัติเครดิต */}
          <section className="tu-section tu-sec-history" aria-labelledby="tu-history">
            <h2 id="tu-history" className="tu-title">ประวัติเครดิต</h2>
            {/* ยังไม่มีรายการ */}
            {history.data && orders.data && timeline.length === 0 && openOrders.length === 0 && <p className="tu-empty">ยังไม่มีรายการ</p>}
            {(timeline.length > 0 || openOrders.length > 0) && (
              <ul className="tu-list">
                {/* ออเดอร์ที่ยังรอ (รอชำระ/รอตรวจ) */}
                {openOrders.map((o) => (
                  <li key={`o${o.id}`} className="tu-row">
                    <span className="tu-icon is-wait" aria-hidden="true">+</span>
                    <div className="tu-row-main">
                      <p className="tu-row-title">
                        เติม{o.package_name} <span className="badge badge-warn">{o.has_slip ? 'รอตรวจสอบ' : 'รอชำระเงิน'}</span>
                      </p>
                      <p className="tu-row-meta">
                        {dateTimeText(o.created_at)} · {o.reference} · {baht(o.amount)}{' '}
                        <Link to={`/credits/orders/${o.id}`}>{o.has_slip ? 'ดูสถานะ' : 'ชำระเงิน'}</Link>
                      </p>
                    </div>
                    <span className="tu-amount is-wait">+{o.credits.toLocaleString('th-TH')}</span>
                  </li>
                ))}
                {/* รายการเครดิต + ออเดอร์ที่ไม่ผ่าน */}
                {timeline.map((item) => {
                  // ออเดอร์ที่ไม่ผ่าน (ขีดฆ่า)
                  if (item.kind === 'rejected') {
                    const o = item.o
                    return (
                      <li key={`r${o.id}`} className="tu-row is-void">
                        <span className="tu-icon is-minus" aria-hidden="true">+</span>
                        <div className="tu-row-main">
                          <p className="tu-row-title">
                            เติม{o.package_name} <span className="badge badge-danger">ไม่ผ่าน</span>
                          </p>
                          <p className="tu-row-meta">
                            {dateTimeText(o.created_at)} · {o.reference} · {baht(o.amount)}{' '}
                            <Link to={`/credits/orders/${o.id}`}>ดูรายละเอียด</Link>
                          </p>
                          {/* เหตุผลจากแอดมิน */}
                          {o.admin_note && <p className="tu-row-note">เหตุผล: {o.admin_note}</p>}
                        </div>
                        <span className="tu-amount is-void">
                          <span className="sr-only">ไม่ได้รับเครดิต </span>
                          <del>+{o.credits.toLocaleString('th-TH')}</del>
                        </span>
                      </li>
                    )
                  }
                  // รายการเครดิตปกติ (+ ได้ / − ใช้)
                  const t = item.t
                  const plus = t.amount > 0 // ได้เครดิตไหม
                  const d = describe(t) // คำอธิบาย
                  return (
                    <li key={t.id} className="tu-row">
                      <span className={`tu-icon ${plus ? 'is-plus' : 'is-minus'}`} aria-hidden="true">{plus ? '+' : '−'}</span>
                      <div className="tu-row-main">
                        <p className="tu-row-title">{d.title}</p>
                        <p className="tu-row-meta">
                          {dateTimeText(t.created_at)}
                          {d.meta && <> · {d.meta}</>} · คงเหลือ {t.balance_after}
                        </p>
                      </div>
                      <span className={`tu-amount ${plus ? 'is-plus' : 'is-minus'}`}>
                        <span className="sr-only">{plus ? 'ได้' : 'ใช้'} </span>
                        {plus ? '+' : '−'}
                        {Math.abs(t.amount).toLocaleString('th-TH')}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            {/* ตัวเปลี่ยนหน้าประวัติ */}
            {history.data && history.data.transactions.last_page > 1 && (
              <nav className="pager" aria-label="เปลี่ยนหน้า">
                <button className="btn btn-outline tu-btn" type="button" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>ก่อนหน้า</button>
                <span>หน้า {history.data.transactions.current_page} / {history.data.transactions.last_page}</span>
                <button className="btn btn-outline tu-btn" type="button" disabled={page >= history.data.transactions.last_page} onClick={() => setParams({ page: String(page + 1) })}>ถัดไป</button>
              </nav>
            )}
          </section>
        </div>

        {/* คอลัมน์ขวา: ขั้นที่ 2 ชำระเงิน */}
        {p && selected && (
          <aside className="tu-side" aria-labelledby="tu-pay">
            <section className="tu-card tu-pay">
              <h2 id="tu-pay" className="tu-title">2. ชำระเงินผ่าน PromptPay</h2>
              {/* สรุปยอด */}
              <PaySummary name={selected.name} credits={selected.credits} amount={selected.price} />

              {!ready ? (
                // ยังไม่ได้ตั้ง PROMPTPAY_ID
                <p className="notice notice-error" role="status">ยังไม่เปิดให้ซื้อเครดิต (ผู้ดูแลระบบยังไม่ได้ตั้งค่าบัญชีรับเงิน)</p>
              ) : (
                <>
                  {/* กล่อง QR */}
                  <div className="tu-qr">
                    {order?.payment?.configured ? (
                      // มีออเดอร์แล้ว: แสดง QR
                      <>
                        <PromptPayQR payload={order.payment.payload} size={QR_SIZE} />
                        <p className="tu-qr-meta">
                          {order.payment.account_name && <>ชื่อบัญชี {order.payment.account_name} · </>}
                          รหัสอ้างอิง <strong>{order.reference}</strong>
                        </p>
                      </>
                    ) : (
                      // QR สร้างจากออเดอร์ที่หลังบ้านออกให้ (มียอดเงิน + รหัสอ้างอิง) จึงต้องสร้างออเดอร์ก่อน
                      <div className="tu-qr-empty" style={{ width: QR_SIZE, height: QR_SIZE }}>
                        <button type="button" className="btn btn-primary tu-btn" disabled={Boolean(busy)} onClick={showQr}>
                          {busy === 'qr' ? 'กำลังสร้าง QR…' : `แสดง QR ยอด ${baht(selected.price)}`}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ขั้นตอน */}
                  <PaySteps current={file ? 3 : order ? 2 : 1} />

                  {/* แนบสลิป */}
                  <SlipDrop file={file} onFile={setFile} disabled={busy === 'submit'} />

                  {/* error */}
                  {error && <p className="tu-error" role="alert">{error}</p>}

                  {/* ปุ่มยืนยันการชำระเงิน */}
                  <button
                    type="button" // ไม่ใช่ submit
                    className="btn btn-primary btn-block tu-confirm" // class
                    disabled={!file || Boolean(busy)} // ต้องแนบสลิปก่อน
                    aria-describedby={!file ? 'tu-confirm-hint' : undefined} // ผูกกับคำแนะนำ
                    onClick={submit} // ส่ง
                  >
                    {busy === 'submit' ? 'กำลังส่งสลิป…' : `ยืนยันการชำระเงิน ${baht(selected.price)}`}
                  </button>
                  {/* คำแนะนำ */}
                  {!file && <p id="tu-confirm-hint" className="tu-hint tu-center">แนบสลิปก่อน จึงกดยืนยันได้</p>}
                </>
              )}
            </section>
          </aside>
        )}
      </div>
    </div>
  )
}
