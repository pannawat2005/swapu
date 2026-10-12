import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { useApi } from '../useApi'

export default function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const categories = useApi('/categories')
  const { data, error, loading } = useApi(`/products?${params.toString()}`)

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

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">ตลาดนักศึกษา</h1>
        <p className="page-sub">ของมือสอง ของให้เช่า จากเพื่อนๆ ใน มจพ.</p>
      </div>

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault()
          update({ q: q.trim() })
        }}
        role="search"
      >
        <input
          className="field toolbar-search"
          type="search"
          placeholder="ค้นหาสินค้า เช่น หนังสือ แคลคูลัส"
          aria-label="ค้นหาสินค้า"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="field"
          aria-label="หมวดหมู่"
          value={params.get('category_id') || ''}
          onChange={(e) => update({ category_id: e.target.value })}
        >
          <option value="">ทุกหมวดหมู่</option>
          {(categories.data || []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          className="field"
          aria-label="ประเภท"
          value={params.get('type') || ''}
          onChange={(e) => update({ type: e.target.value })}
        >
          <option value="">ขายและให้เช่า</option>
          <option value="sale">ขาย</option>
          <option value="rent">ให้เช่า</option>
        </select>
        <select
          className="field"
          aria-label="เรียงลำดับ"
          value={params.get('sort') || ''}
          onChange={(e) => update({ sort: e.target.value })}
        >
          <option value="">ใหม่ล่าสุด</option>
          <option value="price_asc">ราคาต่ำ → สูง</option>
          <option value="price_desc">ราคาสูง → ต่ำ</option>
        </select>
        <button className="btn btn-primary" type="submit">ค้นหา</button>
      </form>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {loading && !data && <p className="page-sub">กำลังโหลดสินค้า…</p>}

      {data && products.length === 0 && (
        <div className="empty">
          <p className="empty-title">ยังไม่พบสินค้า</p>
          <p>ลองเปลี่ยนคำค้นหา หรือเป็นคนแรกที่ลงขายเลย</p>
          <Link to="/products/new" className="btn btn-primary">+ ลงขายสินค้า</Link>
        </div>
      )}

      {products.length > 0 && (
        <>
          <p className="result-count">พบ {meta.total.toLocaleString('th-TH')} รายการ</p>
          <div className="grid">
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
    </>
  )
}
