// ============================================================================
// ไฟล์: swapu-web/src/pages/ProductsPage.jsx
// หน้าที่: หน้าแรก "ตลาด" — ช่องค้นหา, ปุ่มหมวดหมู่, แถว "ลงใหม่วันนี้", ตัวกรองประเภท (ขาย/ให้เช่า),
//         เรียงลำดับราคา, ชิปตัวกรองที่เลือก, กริดสินค้า, แบ่งหน้า
// URL: /   (ตัวกรองอยู่ใน query เช่น /?q=หนังสือ&type=rent&category_id=2&sort=price_asc&page=2)
// API ที่ใช้: GET /api/categories, GET /api/products, GET /api/products?new_today=1
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useLocation, useSearchParams } from 'react-router-dom' // ลิงก์, ข้อมูลหน้าก่อน, query ใน URL
import CategoryIcon from '../components/CategoryIcon' // ไอคอนหมวดหมู่
import ProductCard from '../components/ProductCard' // การ์ดสินค้า
import { useApi } from '../useApi' // hook ดึงข้อมูล

// ตัวเลือกประเภท: [ค่า type, ชื่อปุ่ม]
const TYPES = [
  ['', 'ทั้งหมด'],
  ['sale', 'ขาย'],
  ['rent', 'ให้เช่า'],
]

export default function ProductsPage() {
  const [params, setParams] = useSearchParams() // ตัวกรองใน URL
  const [q, setQ] = useState(params.get('q') || '') // ค่าในช่องค้นหา
  // ข้อความที่หน้าอื่นส่งมา (เช่น ถูกพากลับจากหน้าแอดมิน) ปิดได้
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice || '')
  const categories = useApi('/categories') // ดึงหมวดหมู่
  const { data, error, loading } = useApi(`/products?${params.toString()}`) // ดึงสินค้าตามตัวกรอง

  // แถว "ลงใหม่วันนี้" แสดงเฉพาะหน้าแรกที่ยังไม่ได้ค้นหา/กรอง
  const isHome = ![...params.keys()].length
  const fresh = useApi(isHome ? '/products?new_today=1&per_page=12' : null) // ดึงสินค้าที่ลงวันนี้ (เฉพาะหน้าแรก)
  const freshProducts = fresh.data?.data || []

  // เปลี่ยนตัวกรองแล้วกลับไปหน้า 1 เสมอ
  function update(changes) {
    const next = new URLSearchParams(params) // คัดลอกค่าเดิม
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value) // มีค่า: ตั้ง
      else next.delete(key) // ว่าง: ลบ
    })
    if (!('page' in changes)) next.delete('page') // ไม่ได้เปลี่ยนหน้า: กลับหน้า 1
    setParams(next)
  }

  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน
  const products = data?.data || [] // รายการสินค้า
  const meta = data?.meta // ข้อมูลการแบ่งหน้า (total, last_page ฯลฯ)
  const type = params.get('type') || '' // ประเภทที่กรอง
  const categoryId = params.get('category_id') || '' // หมวดที่กรอง
  const activeCategory = (categories.data || []).find((c) => String(c.id) === categoryId) // ข้อมูลหมวดที่เลือก
  const searchTerm = params.get('q') // คำค้นหาที่ใช้อยู่

  return (
    <div className="shop">
      {/* ข้อความแจ้งจากหน้าอื่น (กด × ปิดได้) */}
      {notice && (
        <p className="notice notice-warn shop-notice" role="status">
          {notice}
          <button type="button" aria-label="ปิดข้อความ" onClick={() => { setNotice(''); window.history.replaceState({}, '') }}>×</button>
        </p>
      )}
      {/* ส่วนหัว (hero): หัวข้อ + ช่องค้นหา + ปุ่มชวนลงขาย */}
      <section className={`shop-hero${isHome ? '' : ' is-compact'}`} aria-labelledby="shop-hero-title">
        <div className="shop-hero-text">
          {/* ข้อความเล็กด้านบน */}
          <p className="shop-eyebrow">ตลาดนักศึกษา มจพ.</p>
          {/* หัวข้อใหญ่ */}
          <h1 id="shop-hero-title" className="shop-hero-title">
            ของที่เพื่อนไม่ใช้แล้ว<br className="shop-br" /> อาจเป็นของที่คุณกำลังหา
          </h1>

          {/* ฟอร์มค้นหา */}
          <form
            className="shop-search" // class CSS
            role="search" // บอกว่าเป็นฟอร์มค้นหา
            onSubmit={(e) => {
              e.preventDefault() // ไม่โหลดหน้าใหม่
              update({ q: q.trim() }) // ใส่คำค้นหาลง URL
            }}
          >
            {/* ไอคอนแว่นขยาย */}
            <svg className="shop-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
            {/* ช่องพิมพ์คำค้นหา */}
            <input
              type="search" // ช่องค้นหา
              placeholder="ค้นหา เช่น หนังสือแคลคูลัส, เครื่องคิดเลข" // ตัวอย่าง
              aria-label="ค้นหาสินค้า" // คำอธิบาย
              value={q} // ค่าปัจจุบัน
              onChange={(e) => {
                setQ(e.target.value) // เก็บค่า
                // กด × ของช่องค้นหา (หรือลบจนว่าง): ล้าง q ออกจาก URL ด้วย เหมือนกดลบชิป ผลค้นหารีเฟรชทันที
                if (!e.target.value && searchTerm) update({ q: '' })
              }}
            />
            {/* ปุ่มค้นหา */}
            <button type="submit">ค้นหา</button>
          </form>
        </div>

        {/* ปุ่มชวนลงขาย (เฉพาะหน้าแรก) */}
        {isHome && (
          <Link to="/products/new" className="shop-hero-cta">
            <span className="shop-hero-cta-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
            </span>
            <span>
              <strong>มีของไม่ได้ใช้?</strong>
              <span>ลงขายหรือปล่อยเช่าได้ในไม่กี่นาที</span>
            </span>
          </Link>
        )}
      </section>

      {/* แถบหมวดหมู่ */}
      <nav className="shop-cats" aria-label="หมวดหมู่">
        {/* ปุ่ม "ทั้งหมด" */}
        <button
          type="button" // ไม่ใช่ submit
          className={`shop-cat${categoryId ? '' : ' is-active'}`} // ไฮไลต์เมื่อไม่ได้เลือกหมวด
          aria-pressed={!categoryId} // กดอยู่ไหม
          onClick={() => update({ category_id: '' })} // ล้างหมวด
        >
          <span className="shop-cat-icon" aria-hidden="true">
            <svg className="chip-icon" viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>
          </span>
          <span className="shop-cat-name">ทั้งหมด</span>
        </button>
        {/* ปุ่มแต่ละหมวด (กดซ้ำ = ยกเลิก) */}
        {(categories.data || []).map((c) => {
          const active = categoryId === String(c.id) // หมวดนี้ถูกเลือกอยู่
          return (
            <button
              key={c.id} // key
              type="button" // ไม่ใช่ submit
              className={`shop-cat${active ? ' is-active' : ''}`} // ไฮไลต์
              aria-pressed={active} // กดอยู่ไหม
              onClick={() => update({ category_id: active ? '' : String(c.id) })} // เลือก/ยกเลิก
            >
              <span className="shop-cat-icon" aria-hidden="true"><CategoryIcon slug={c.slug} /></span>
              <span className="shop-cat-name">{c.name}</span>
            </button>
          )
        })}
      </nav>

      {/* แถว "ลงใหม่วันนี้" (เลื่อนแนวนอน) */}
      {freshProducts.length > 0 && (
        <section className="shop-section" aria-labelledby="fresh-title">
          <div className="shop-section-head">
            <h2 id="fresh-title" className="shop-section-title">
              <span className="shop-dot" aria-hidden="true" />ลงใหม่วันนี้
            </h2>
          </div>
          <div className="shop-rail">
            {freshProducts.map((p) => (
              <div key={p.id} className="shop-rail-item">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ส่วนสินค้าทั้งหมด */}
      <section className="shop-section" aria-labelledby="all-title">
        {/* หัวส่วน + ตัวกรอง */}
        <div className="shop-section-head shop-filterbar">
          {/* หัวข้อเปลี่ยนตามการค้นหา/หมวด + จำนวน */}
          <h2 id="all-title" className="shop-section-title">
            {searchTerm ? `ผลการค้นหา “${searchTerm}”` : activeCategory ? activeCategory.name : 'สินค้าทั้งหมด'}
            {meta && <span className="shop-count">{meta.total.toLocaleString('th-TH')} รายการ</span>}
          </h2>

          <div className="shop-filters">
            {/* ปุ่มเลือกประเภท */}
            <div className="shop-seg" role="group" aria-label="ประเภท">
              {TYPES.map(([value, label]) => (
                <button
                  key={value || 'all'} // key
                  type="button" // ไม่ใช่ submit
                  className={type === value ? 'is-active' : ''} // ไฮไลต์
                  aria-pressed={type === value} // กดอยู่ไหม
                  onClick={() => update({ type: value })} // เลือกประเภท
                >
                  {label}
                </button>
              ))}
            </div>
            {/* ตัวเลือกการเรียง */}
            <select
              className="shop-sort" // class CSS
              aria-label="เรียงลำดับ" // คำอธิบาย
              value={params.get('sort') || ''} // ค่าปัจจุบัน
              onChange={(e) => update({ sort: e.target.value })} // เปลี่ยนการเรียง
            >
              <option value="">ใหม่ล่าสุด</option>
              <option value="price_asc">ราคาต่ำ → สูง</option>
              <option value="price_desc">ราคาสูง → ต่ำ</option>
            </select>
          </div>
        </div>

        {/* ชิปตัวกรองที่ใช้อยู่ (กด × เพื่อล้างทีละตัว) */}
        {(searchTerm || categoryId || type) && (
          <div className="shop-active">
            {/* ชิปคำค้นหา */}
            {searchTerm && (
              <button type="button" onClick={() => { setQ(''); update({ q: '' }) }}>
                “{searchTerm}” <span aria-hidden="true">×</span><span className="sr-only">ล้างคำค้นหา</span>
              </button>
            )}
            {/* ชิปหมวดหมู่ */}
            {activeCategory && (
              <button type="button" onClick={() => update({ category_id: '' })}>
                {activeCategory.name} <span aria-hidden="true">×</span><span className="sr-only">ล้างหมวดหมู่</span>
              </button>
            )}
            {/* ชิปประเภท */}
            {type && (
              <button type="button" onClick={() => update({ type: '' })}>
                {type === 'sale' ? 'ขาย' : 'ให้เช่า'} <span aria-hidden="true">×</span><span className="sr-only">ล้างประเภท</span>
              </button>
            )}
            {/* ล้างทั้งหมด */}
            <button type="button" className="shop-clear" onClick={() => { setQ(''); setParams(new URLSearchParams()) }}>
              ล้างทั้งหมด
            </button>
          </div>
        )}

        {/* error */}
        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {/* กำลังโหลด: กล่องเทาแทนการ์ด 8 ใบ */}
        {loading && !data && (
          <div className="shop-grid" aria-busy="true" aria-label="กำลังโหลดสินค้า">
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="shop-skel" />)}
          </div>
        )}

        {/* ไม่พบสินค้า */}
        {data && products.length === 0 && (
          <div className="shop-empty">
            <span className="shop-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5M8.5 11h5" /></svg>
            </span>
            <p className="shop-empty-title">ยังไม่พบสินค้า</p>
            <p>ลองเปลี่ยนคำค้นหาหรือหมวดหมู่ หรือเป็นคนแรกที่ลงขายเลย</p>
            <Link to="/products/new" className="btn btn-primary">+ ลงขายสินค้า</Link>
          </div>
        )}

        {/* มีสินค้า */}
        {products.length > 0 && (
          <>
            {/* กริดสินค้า */}
            <div className="shop-grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>

            {/* ตัวเปลี่ยนหน้า */}
            {meta.last_page > 1 && (
              <nav className="pager" aria-label="เปลี่ยนหน้า">
                {/* หน้าก่อน */}
                <button
                  className="btn btn-outline" // class
                  type="button" // ไม่ใช่ submit
                  disabled={page <= 1} // หน้าแรกกดไม่ได้
                  onClick={() => update({ page: String(page - 1) })} // ไปหน้าก่อน
                >
                  ก่อนหน้า
                </button>
                {/* หน้าปัจจุบัน */}
                <span>หน้า {meta.current_page} / {meta.last_page}</span>
                {/* หน้าถัดไป */}
                <button
                  className="btn btn-outline" // class
                  type="button" // ไม่ใช่ submit
                  disabled={page >= meta.last_page} // หน้าสุดท้ายกดไม่ได้
                  onClick={() => update({ page: String(page + 1) })} // ไปหน้าถัดไป
                >
                  ถัดไป
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  )
}
