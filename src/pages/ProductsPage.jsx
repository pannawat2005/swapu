import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import CategoryIcon from '../components/CategoryIcon'
import ProductCard from '../components/ProductCard'
import { useApi } from '../useApi'

const TYPES = [
  ['', 'ทั้งหมด'],
  ['sale', 'ขาย'],
  ['rent', 'ให้เช่า'],
]

export default function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  // ข้อความที่หน้าอื่นส่งมา (เช่น ถูกพากลับจากหน้าแอดมิน) ปิดได้
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice || '')
  const categories = useApi('/categories')
  const { data, error, loading } = useApi(`/products?${params.toString()}`)

  // แถว "ลงใหม่วันนี้" แสดงเฉพาะหน้าแรกที่ยังไม่ได้ค้นหา/กรอง
  const isHome = ![...params.keys()].length
  const fresh = useApi(isHome ? '/products?new_today=1&per_page=12' : null)
  const freshProducts = fresh.data?.data || []

  // เปลี่ยนตัวกรองแล้วกลับไปหน้า 1 เสมอ
  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const page = Number(params.get('page') || 1)
  const products = data?.data || []
  const meta = data?.meta
  const type = params.get('type') || ''
  const categoryId = params.get('category_id') || ''
  const activeCategory = (categories.data || []).find((c) => String(c.id) === categoryId)
  const searchTerm = params.get('q')

  return (
    <div className="shop">
      {notice && (
        <p className="notice notice-warn shop-notice" role="status">
          {notice}
          <button type="button" aria-label="ปิดข้อความ" onClick={() => { setNotice(''); window.history.replaceState({}, '') }}>×</button>
        </p>
      )}
      <section className={`shop-hero${isHome ? '' : ' is-compact'}`} aria-labelledby="shop-hero-title">
        <div className="shop-hero-text">
          <p className="shop-eyebrow">ตลาดนักศึกษา มจพ.</p>
          <h1 id="shop-hero-title" className="shop-hero-title">
            ของที่เพื่อนไม่ใช้แล้ว<br className="shop-br" /> อาจเป็นของที่คุณกำลังหา
          </h1>

          <form
            className="shop-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              update({ q: q.trim() })
            }}
          >
            <svg className="shop-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
            <input
              type="search"
              placeholder="ค้นหา เช่น หนังสือแคลคูลัส, เครื่องคิดเลข"
              aria-label="ค้นหาสินค้า"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit">ค้นหา</button>
          </form>
        </div>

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

      <nav className="shop-cats" aria-label="หมวดหมู่">
        <button
          type="button"
          className={`shop-cat${categoryId ? '' : ' is-active'}`}
          aria-pressed={!categoryId}
          onClick={() => update({ category_id: '' })}
        >
          <span className="shop-cat-icon" aria-hidden="true">
            <svg className="chip-icon" viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>
          </span>
          <span className="shop-cat-name">ทั้งหมด</span>
        </button>
        {(categories.data || []).map((c) => {
          const active = categoryId === String(c.id)
          return (
            <button
              key={c.id}
              type="button"
              className={`shop-cat${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => update({ category_id: active ? '' : String(c.id) })}
            >
              <span className="shop-cat-icon" aria-hidden="true"><CategoryIcon slug={c.slug} /></span>
              <span className="shop-cat-name">{c.name}</span>
            </button>
          )
        })}
      </nav>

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

      <section className="shop-section" aria-labelledby="all-title">
        <div className="shop-section-head shop-filterbar">
          <h2 id="all-title" className="shop-section-title">
            {searchTerm ? `ผลการค้นหา “${searchTerm}”` : activeCategory ? activeCategory.name : 'สินค้าทั้งหมด'}
            {meta && <span className="shop-count">{meta.total.toLocaleString('th-TH')} รายการ</span>}
          </h2>

          <div className="shop-filters">
            <div className="shop-seg" role="group" aria-label="ประเภท">
              {TYPES.map(([value, label]) => (
                <button
                  key={value || 'all'}
                  type="button"
                  className={type === value ? 'is-active' : ''}
                  aria-pressed={type === value}
                  onClick={() => update({ type: value })}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              className="shop-sort"
              aria-label="เรียงลำดับ"
              value={params.get('sort') || ''}
              onChange={(e) => update({ sort: e.target.value })}
            >
              <option value="">ใหม่ล่าสุด</option>
              <option value="price_asc">ราคาต่ำ → สูง</option>
              <option value="price_desc">ราคาสูง → ต่ำ</option>
            </select>
          </div>
        </div>

        {(searchTerm || categoryId || type) && (
          <div className="shop-active">
            {searchTerm && (
              <button type="button" onClick={() => { setQ(''); update({ q: '' }) }}>
                “{searchTerm}” <span aria-hidden="true">×</span><span className="sr-only">ล้างคำค้นหา</span>
              </button>
            )}
            {activeCategory && (
              <button type="button" onClick={() => update({ category_id: '' })}>
                {activeCategory.name} <span aria-hidden="true">×</span><span className="sr-only">ล้างหมวดหมู่</span>
              </button>
            )}
            {type && (
              <button type="button" onClick={() => update({ type: '' })}>
                {type === 'sale' ? 'ขาย' : 'ให้เช่า'} <span aria-hidden="true">×</span><span className="sr-only">ล้างประเภท</span>
              </button>
            )}
            <button type="button" className="shop-clear" onClick={() => { setQ(''); setParams(new URLSearchParams()) }}>
              ล้างทั้งหมด
            </button>
          </div>
        )}

        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {loading && !data && (
          <div className="shop-grid" aria-busy="true" aria-label="กำลังโหลดสินค้า">
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="shop-skel" />)}
          </div>
        )}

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

        {products.length > 0 && (
          <>
            <div className="shop-grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>

            {meta.last_page > 1 && (
              <nav className="pager" aria-label="เปลี่ยนหน้า">
                <button
                  className="btn btn-outline"
                  type="button"
                  disabled={page <= 1}
                  onClick={() => update({ page: String(page - 1) })}
                >
                  ก่อนหน้า
                </button>
                <span>หน้า {meta.current_page} / {meta.last_page}</span>
                <button
                  className="btn btn-outline"
                  type="button"
                  disabled={page >= meta.last_page}
                  onClick={() => update({ page: String(page + 1) })}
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
