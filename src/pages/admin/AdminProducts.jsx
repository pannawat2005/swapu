import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import { useApi } from '../../useApi'
import { TYPE_LABEL, dateText, priceText, shortThaiDate, statusLabel } from '../../utils'

export default function AdminProducts() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const { data, error, loading, reload } = useApi(`/admin/products?${params.toString()}`)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')

  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  async function run(product, request) {
    setBusyId(product.id)
    setActionError('')
    try {
      await request()
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const remove = (product) => {
    if (!window.confirm(`ลบประกาศ "${product.title}" ของ ${product.owner.name} ใช่ไหม\n(กู้คืนได้ภายหลังจากตัวกรอง "ที่ถูกลบ")`)) return
    run(product, () => api.delete(`/products/${product.id}`))
  }
  const restore = (product) => run(product, () => api.post(`/admin/products/${product.id}/restore`))

  const page = Number(params.get('page') || 1)
  const products = data?.data || []

  return (
    <>
      <form className="toolbar toolbar-admin" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() }) }}>
        <input className="field toolbar-search" type="search" placeholder="ค้นหาชื่อประกาศ" aria-label="ค้นหาประกาศ" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field" aria-label="ประเภท" value={params.get('type') || ''} onChange={(e) => update({ type: e.target.value })}>
          <option value="">ขายและให้เช่า</option>
          <option value="sale">ขาย</option>
          <option value="rent">ให้เช่า</option>
        </select>
        <select className="field" aria-label="สถานะ" value={params.get('status') || ''} onChange={(e) => update({ status: e.target.value })}>
          <option value="">ทุกสถานะ</option>
          <option value="available">ว่าง</option>
          <option value="pending">กำลังทำรายการ</option>
          <option value="closed">ปิดแล้ว</option>
        </select>
        <select className="field" aria-label="การลบ" value={params.get('deleted') || ''} onChange={(e) => update({ deleted: e.target.value })}>
          <option value="">ไม่รวมที่ถูกลบ</option>
          <option value="only">เฉพาะที่ถูกลบ</option>
          <option value="with">รวมที่ถูกลบ</option>
        </select>
        <button className="btn btn-primary" type="submit">ค้นหา</button>
        {[...params.keys()].some((k) => k !== 'page') && (
          <button className="btn btn-ghost" type="button" onClick={() => { setQ(''); setParams(new URLSearchParams()) }}>ล้างตัวกรอง</button>
        )}
      </form>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && products.length === 0 && <div className="empty"><p className="empty-title">ไม่พบประกาศ</p><p>ลองเปลี่ยนคำค้นหาหรือตัวกรอง</p></div>}

      {products.length > 0 && (
        <>
          <p className="result-count">ทั้งหมด {data.total.toLocaleString('th-TH')} รายการ</p>
          <div className="table-wrap">
            <table className="table table-admin">
              <thead>
                <tr><th>ประกาศ</th><th className="col-owner">ผู้ลง</th><th>สถานะ</th><th>ลงเมื่อ</th><th><span className="sr-only">จัดการ</span></th></tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className={product.deleted_at ? 'row-deleted' : ''}>
                    <td data-label="ประกาศ">
                      <div className="cell-product">
                        {product.image
                          ? <img className="thumb thumb-xs" src={product.image} alt="" />
                          : <div className="thumb thumb-xs thumb-empty" aria-hidden="true" />}
                        <div className="cell-product-text">
                          {product.deleted_at
                            ? <span className="row-title">{product.title}</span>
                            : <Link to={`/products/${product.id}`} className="row-title" title={product.title}>{product.title}</Link>}
                          <span className="cell-sub">
                            <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>
                            {priceText(product)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td data-label="ผู้ลง" className="col-owner">
                      <div className="cell-stack">
                        <span className="cell-clip" title={product.owner.name}>{product.owner.name}</span>
                        <span className="cell-clip card-meta" title={product.owner.email}>{product.owner.email}</span>
                      </div>
                    </td>
                    <td data-label="สถานะ">
                      {product.deleted_at
                        ? <span className="badge badge-danger">ถูกลบแล้ว</span>
                        : <span className={`badge ${product.status === 'available' ? 'badge-ok' : 'badge-muted'}`}>{statusLabel(product)}</span>}
                    </td>
                    <td data-label="ลงเมื่อ" className="cell-date" title={dateText(product.created_at)}>{shortThaiDate(product.created_at)}</td>
                    <td className="cell-actions">
                      {product.deleted_at ? (
                        <button type="button" className="btn btn-outline" disabled={busyId === product.id} onClick={() => restore(product)}>กู้คืน</button>
                      ) : (
                        <button type="button" className="btn btn-danger" disabled={busyId === product.id} onClick={() => remove(product)}>ลบ</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.last_page > 1 && (
            <nav className="pager" aria-label="เปลี่ยนหน้า">
              <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>ก่อนหน้า</button>
              <span>หน้า {data.current_page} / {data.last_page}</span>
              <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => update({ page: String(page + 1) })}>ถัดไป</button>
            </nav>
          )}
        </>
      )}
    </>
  )
}
