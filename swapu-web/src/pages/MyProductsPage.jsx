// ============================================================================
// ไฟล์: swapu-web/src/pages/MyProductsPage.jsx
// หน้าที่: หน้า "ประกาศของฉัน" — แท็บ ใช้งานอยู่ / หมดอายุ / ขายแล้ว, ต่ออายุประกาศด้วยเครดิต,
//         ทำเครื่องหมายขาย/ปล่อยเช่าแล้ว, เปิดประกาศอีกครั้ง, แก้ไข, ลบ
// URL: /my-products   (แท็บอยู่ใน ?tab=expired หรือ ?tab=closed)
// API ที่ใช้: GET /api/my/products, GET /api/my/summary, GET /api/pricing,
//            PATCH /api/products/{id} (เปลี่ยนสถานะ), POST /api/products/{id}/renew, DELETE /api/products/{id}
// ============================================================================
import { useId, useRef, useState } from 'react' // hook ของ React
import { Link, useSearchParams } from 'react-router-dom' // ลิงก์, query ใน URL
import api, { errorMessage } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import Badge from '../components/Badge' // ป้ายสถานะ
import BuyerPicker from '../components/BuyerPicker' // หน้าต่าง "ขายให้ใคร?"
import MoreMenu from '../components/MoreMenu' // เมนู ⋯
import { Thumb } from '../components/ProductCard' // รูปย่อสินค้า
import { useConfirm, useToast } from '../feedback' // กล่องยืนยัน + toast
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { STATUS_LABELS, TYPE_LABEL, baht, dateText, productStatus, refreshSummary } from '../utils' // ตัวช่วยต่างๆ

const SOON_DAYS = 5 // เหลือไม่เกินกี่วันถึงขึ้นสีส้ม

// แท็บของหน้า
const TABS = [
  { key: 'active', label: 'ใช้งานอยู่' },
  { key: 'expired', label: 'หมดอายุ' },
  { key: 'closed', label: STATUS_LABELS.closed.sale },
]

// แบ่งแท็บฝั่ง client จากรายการ /my/products ทั้งหมด
const tabOf = (p) => (p.status === 'closed' ? 'closed' : p.expired ? 'expired' : 'active')

// ชื่อ/สีสถานะมาจาก productStatus (utils) ที่เดียว ยกเว้น "ว่าง" ที่หน้านี้เรียกให้ชัดว่า "แสดงในตลาด"
function statusBadge(p) {
  const st = productStatus(p)
  return st.key === 'available' ? { ...st, label: 'แสดงในตลาด' } : st
}

const priceLabel = (p) => (p.type === 'rent' ? `${baht(p.rent_price_per_day)} / วัน` : baht(p.price)) // ข้อความราคา
const num = (n) => Number(n).toLocaleString('th-TH') // จัดรูปแบบตัวเลข

export default function MyProductsPage() {
  const [params, setParams] = useSearchParams() // query string
  const { data, error, loading, reload } = useApi('/my/products?per_page=50') // ดึงประกาศของเรา (ทุกสถานะ)
  const summary = useApi('/my/summary') // ดึงเครดิตคงเหลือ
  const pricing = useApi('/pricing') // ดึงอัตราเครดิต/จำนวนวันของประกาศ
  const [actionError, setActionError] = useState('') // error
  const [busyId, setBusyId] = useState(null) // id ที่กำลังทำรายการ
  const tabRefs = useRef([]) // อ้างอิงปุ่มแท็บ (เลื่อนด้วยลูกศร)
  const [picking, setPicking] = useState(null) // ของขายที่กำลังเลือกว่าขายให้ใคร
  const confirm = useConfirm() // กล่องยืนยัน
  const toast = useToast() // toast

  const products = data?.data || [] // ประกาศทั้งหมด
  const counts = { active: 0, expired: 0, closed: 0 } // จำนวนในแต่ละแท็บ
  products.forEach((p) => counts[tabOf(p)]++) // นับ
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'active' // แท็บที่เลือก
  const shown = products.filter((p) => tabOf(p) === tab) // ประกาศในแท็บนี้
  const credits = summary.data?.credits // เครดิตคงเหลือ
  const days = pricing.data?.listing_days ?? 30 // ประกาศอยู่ได้กี่วัน
  const minCost = pricing.data?.tiers?.length ? Math.min(...pricing.data.tiers.map((t) => t.credits)) : 1 // เครดิตต่ำสุดต่อประกาศ

  const setTab = (key) => setParams(key === 'active' ? {} : { tab: key }, { replace: true }) // เปลี่ยนแท็บ

  // ลูกศรซ้าย/ขวาเลื่อนแท็บ (รูปแบบ tablist มาตรฐาน)
  function onTabKey(e, i) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key] // ทิศทาง
    if (!step) return // ไม่ใช่ลูกศร
    e.preventDefault()
    const next = (i + step + TABS.length) % TABS.length // แท็บถัดไป (วนรอบ)
    setTab(TABS[next].key)
    tabRefs.current[next]?.focus()
  }

  // ตัวช่วยรันคำขอ แล้วโหลดใหม่ + แจ้งผล
  async function run(id, action, done) {
    setBusyId(id)
    setActionError('')
    try {
      await action() // ยิง API
      reload() // โหลดรายการใหม่
      summary.reload() // โหลดเครดิตใหม่
      refreshSummary() // อัปเดตตัวเลขบนเมนู
      if (done) toast(done) // แจ้งผล
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const setStatus = (p, status, done) => run(p.id, () => api.patch(`/products/${p.id}`, { status }), done) // เปลี่ยนสถานะประกาศ

  // ทำเครื่องหมายว่าขายแล้ว/ปล่อยเช่าแล้ว
  async function markClosed(p) {
    // ของขาย: ถามว่าขายให้ใคร (ให้ขึ้นในประวัติการซื้อขายของผู้ซื้อด้วย)
    if (p.type === 'sale') {
      setPicking(p)
      return
    }
    const what = p.type === 'rent' ? STATUS_LABELS.closed.rent : STATUS_LABELS.closed.sale // 'ปล่อยเช่าแล้ว' หรือ 'ขายแล้ว'
    const ok = await confirm({ title: `ทำเครื่องหมายว่า${what}?`, message: `"${p.title}" จะไม่แสดงในตลาดอีก`, confirmLabel: `ยืนยัน${what}` })
    if (ok) setStatus(p, 'closed', `"${p.title}" ${what}`)
  }

  // เลือกผู้ซื้อแล้ว: มีผู้ซื้อ = "ขายให้คนนี้" ผ่านห้องแชท, null = ขายนอกระบบ
  function onPickBuyer(conversationId) {
    const p = picking
    setPicking(null)
    if (conversationId) run(p.id, () => api.post(`/conversations/${conversationId}/sell`), `"${p.title}" ขายแล้ว`)
    else setStatus(p, 'closed', `"${p.title}" ขายแล้ว`)
  }

  // ต่ออายุประกาศ
  async function renew(p) {
    const cost = p.renew_cost ? `${p.renew_cost} เครดิต` : 'ฟรี' // ค่าต่ออายุ
    const ok = await confirm({ title: 'ต่ออายุประกาศ?', message: `"${p.title}" อีก ${days} วัน ใช้ ${cost}`, confirmLabel: 'ต่ออายุ' })
    if (ok) run(p.id, () => api.post(`/products/${p.id}/renew`), `ต่ออายุ "${p.title}" แล้ว`)
  }

  // ลบประกาศ
  async function remove(p) {
    const ok = await confirm({ title: 'ลบประกาศนี้?', message: `"${p.title}" ลบแล้วกู้คืนเองไม่ได้`, confirmLabel: 'ลบประกาศ', danger: true })
    if (ok) run(p.id, () => api.delete(`/products/${p.id}`), `ลบ "${p.title}" แล้ว`)
  }

  return (
    <div className="mp">
      {/* หน้าต่าง "ขายให้ใคร?" */}
      {picking && <BuyerPicker product={picking} onPick={onPickBuyer} onCancel={() => setPicking(null)} />}
      {/* หัวหน้า */}
      <header className="mp-head">
        <div>
          {/* ชื่อหน้า */}
          <h1 className="page-title">ประกาศของฉัน</h1>
          {/* คำอธิบายอายุประกาศ */}
          <p className="page-sub">
            ประกาศแต่ละชิ้นอยู่ในตลาดได้ {days} วัน ต่ออายุได้ครั้งละ {minCost} เครดิตขึ้นไป (ตามมูลค่าสินค้า)
          </p>
        </div>
        {/* ปุ่มลงประกาศใหม่ */}
        <Link to="/products/new" className="btn btn-primary mp-btn">+ ลงประกาศใหม่</Link>
      </header>

      {/* แถบเตือนว่ามีประกาศหมดอายุ */}
      {counts.expired > 0 && (
        <div className="mp-alert" role="status">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5m0 3.5v.01M10.3 3.9 2.5 17.5A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
          <p>{num(counts.expired)} ประกาศหมดอายุแล้ว และไม่แสดงในตลาด</p>
          {tab !== 'expired' && (
            <button type="button" className="btn btn-outline mp-btn" onClick={() => setTab('expired')}>ดูประกาศที่หมดอายุ</button>
          )}
        </div>
      )}

      {/* error (ถ้าเกี่ยวกับเครดิต มีลิงก์ไปเติมเครดิต) */}
      {(error || actionError) && (
        <p className="notice notice-error" role="alert">
          {actionError || error}
          {actionError.includes('เครดิต') && <> <Link to="/credits">เติมเครดิต</Link></>}
        </p>
      )}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {data && products.length === 0 ? (
        // ยังไม่มีประกาศเลย
        <div className="empty">
          <p className="empty-title">คุณยังไม่มีประกาศ</p>
          <p>ลงขายหรือให้เช่าของที่ไม่ได้ใช้ได้เลย</p>
          <Link to="/products/new" className="btn btn-primary mp-btn">+ ลงประกาศใหม่</Link>
        </div>
      ) : data && (
        <>
          {/* แท็บ */}
          <div className="mp-tabs" role="tablist" aria-label="สถานะประกาศ">
            {TABS.map((t, i) => (
              <button
                key={t.key} // key
                ref={(el) => (tabRefs.current[i] = el)} // เก็บอ้างอิง
                type="button" // ไม่ใช่ submit
                role="tab" // เป็นแท็บ
                id={`mp-tab-${t.key}`} // id
                aria-selected={tab === t.key} // เลือกอยู่ไหม
                aria-controls="mp-panel" // ควบคุมแผงเนื้อหา
                tabIndex={tab === t.key ? 0 : -1} // Tab เข้าได้เฉพาะแท็บที่เลือก
                className={tab === t.key ? 'is-on' : undefined} // ไฮไลต์
                onClick={() => setTab(t.key)} // กดเลือก
                onKeyDown={(e) => onTabKey(e, i)} // ลูกศรเลื่อน
              >
                {t.label}
                <span className="mp-count">{num(counts[t.key])}</span>
              </button>
            ))}
          </div>

          {/* แผงเนื้อหาของแท็บ */}
          <div id="mp-panel" role="tabpanel" aria-labelledby={`mp-tab-${tab}`}>
            {shown.length === 0 ? (
              // แท็บนี้ว่าง
              <p className="mp-empty">
                {tab === 'active' ? 'ไม่มีประกาศที่แสดงในตลาดตอนนี้' : tab === 'expired' ? 'ไม่มีประกาศที่หมดอายุ' : 'ยังไม่มีประกาศที่ขายแล้ว'}
              </p>
            ) : (
              // รายการประกาศ
              <ul className="mp-list">
                {shown.map((p) => (
                  <ProductRow
                    key={p.id} // key
                    product={p} // ข้อมูลประกาศ
                    busy={busyId === p.id} // กำลังทำรายการ
                    credits={credits} // เครดิตคงเหลือ
                    onRenew={() => renew(p)} // ต่ออายุ
                    onClose={() => markClosed(p)} // ขาย/ปล่อยเช่าแล้ว
                    onReopen={() => setStatus(p, 'available', `เปิด "${p.title}" อีกครั้งแล้ว`)} // เปิดอีกครั้ง
                    onDelete={() => remove(p)} // ลบ
                  />
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// แถวประกาศ 1 ชิ้น
function ProductRow({ product: p, busy, credits, onRenew, onClose, onReopen, onDelete }) {
  const badge = statusBadge(p) // ป้ายสถานะ
  const closed = p.status === 'closed' // ปิดแล้ว
  const soon = !p.expired && p.days_left !== null && p.days_left <= SOON_DAYS // ใกล้หมดอายุ
  const cost = p.renew_cost ?? 0 // ค่าต่ออายุ
  const short = credits !== undefined && credits < cost // เครดิตไม่พอต่ออายุ
  const hintId = useId() // id ข้อความเครดิตไม่พอ

  return (
    <li className="mp-card">
      {/* รูปย่อ (ลิงก์ไปหน้าสินค้า) */}
      <Link to={`/products/${p.id}`} className="mp-thumb" tabIndex={-1} aria-hidden="true">
        <Thumb product={p} className="mp-img" />
      </Link>

      {/* ข้อมูล */}
      <div className="mp-info">
        {/* ป้ายประเภท + สถานะ */}
        <div className="mp-badges">
          <span className={`badge badge-${p.type}`}>{TYPE_LABEL[p.type]}</span>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
        {/* ชื่อ */}
        <Link to={`/products/${p.id}`} className="mp-title">{p.title}</Link>
        {/* ราคา */}
        <p className="mp-price">{priceLabel(p)}</p>
      </div>

      {/* สถิติ: ตัวเลขจริงจาก API เท่านั้น ถ้าไม่มี field ไม่แสดงช่องนั้น */}
      <dl className="mp-stats">
        {/* ยอดเข้าชม */}
        {p.view_count !== undefined && (
          <div>
            <dt>เข้าชม</dt>
            <dd>{num(p.view_count)}</dd>
          </div>
        )}
        {/* จำนวนแชท */}
        {p.chat_count !== undefined && (
          <div>
            <dt>แชท</dt>
            <dd>{num(p.chat_count)}</dd>
          </div>
        )}
        {/* เวลาที่เหลือ / วันหมดอายุ */}
        {!closed && p.expires_at && (
          <div className={soon ? 'is-soon' : p.expired ? 'is-expired' : undefined}>
            <dt>{p.expired ? 'หมดอายุเมื่อ' : 'เหลือเวลา'}</dt>
            <dd>{p.expired ? dateText(p.expires_at) : `${num(p.days_left)} วัน`}</dd>
          </div>
        )}
      </dl>

      {/* ปุ่มจัดการ */}
      <div className="mp-actions">
        {/* หมดอายุ: ปุ่มต่ออายุ */}
        {!closed && p.expired && (
          <>
            <button
              type="button" // ไม่ใช่ submit
              className="btn btn-primary mp-btn" // class
              disabled={busy || short} // เครดิตไม่พอกดไม่ได้
              aria-describedby={short ? hintId : undefined} // ผูกกับข้อความเครดิตไม่พอ
              onClick={onRenew} // ต่ออายุ
            >
              ต่ออายุ · {cost ? `${num(cost)} เครดิต` : 'ฟรี'}
            </button>
            {/* เครดิตไม่พอ */}
            {short && (
              <p id={hintId} className="mp-short">
                เครดิตไม่พอ (มี {num(credits)}) <Link to="/credits">เติมเครดิต</Link>
              </p>
            )}
          </>
        )}
        {/* ยังใช้งานอยู่: ปุ่มทำเครื่องหมายขาย/ปล่อยเช่าแล้ว */}
        {!closed && !p.expired && (
          <button type="button" className="btn btn-outline mp-btn" disabled={busy} onClick={onClose}>
            {p.type === 'rent' ? 'ทำเครื่องหมายว่าปล่อยเช่าแล้ว' : 'ทำเครื่องหมายว่าขายแล้ว'}
          </button>
        )}
        {/* ปุ่มแก้ไข */}
        <Link to={`/products/${p.id}/edit`} className="btn btn-outline mp-btn">แก้ไข</Link>
        {/* เมนู ⋯ ตัวเลือกเพิ่มเติม */}
        <MoreMenu
          label={`ตัวเลือกเพิ่มเติมของ ${p.title}`} // คำอธิบาย
          disabled={busy} // กำลังทำรายการ
          items={[
            // ต่ออายุล่วงหน้า (ยังไม่หมดอายุ เครดิตพอ)
            ...(!closed && !p.expired && cost > 0 && !short
              ? [{ label: `ต่ออายุล่วงหน้า · ${num(cost)} เครดิต`, onSelect: onRenew }]
              : []),
            // ตั้งเป็นว่าง (จากสถานะกำลังทำรายการ)
            ...(p.status === 'pending' && !p.expired ? [{ label: 'ตั้งเป็นว่าง (แสดงในตลาด)', onSelect: onReopen }] : []),
            // เปิดประกาศที่ปิดไปแล้วอีกครั้ง
            ...(closed ? [{ label: 'เปิดประกาศอีกครั้ง', onSelect: onReopen }] : []),
            // ลบ
            { label: 'ลบประกาศ', onSelect: onDelete, danger: true },
          ]}
        />
      </div>
    </li>
  )
}
