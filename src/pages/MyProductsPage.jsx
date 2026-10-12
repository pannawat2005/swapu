import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api'
import { Thumb } from '../components/ProductCard'
import { useApi } from '../useApi'
import { TYPE_LABEL, priceText } from '../utils'

export default function MyProductsPage() {
  const { data, error, loading, reload } = useApi('/my/products?per_page=50')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)

  async function run(id, action) {
    setBusyId(id)
    setActionError('')
    try {
      await action()
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const changeStatus = (product, status) => run(product.id, () => api.patch(`/products/${product.id}`, { status }))

  const remove = (product) => {
    if (!window.confirm(`ลบประกาศ "${product.title}" ใช่ไหม`)) return
    run(product.id, () => api.delete(`/products/${product.id}`))
  }

  const products = data?.data || []

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1 className="page-title">ประกาศของฉัน</h1>
          <p className="page-sub">จัดการสถานะ แก้ไข หรือลบประกาศของคุณ</p>
        </div>
        <Link to="/products/new" className="btn btn-primary">+ ลงขาย</Link>
      </div>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {data && products.length === 0 && (
        <div className="empty">
          <p className="empty-title">คุณยังไม่มีประกาศ</p>
          <p>ลงขายหรือให้เช่าของที่ไม่ได้ใช้ได้เลย</p>
          <Link to="/products/new" className="btn btn-primary">+ ลงขายสินค้า</Link>
        </div>
      )}

      <ul className="rows">
        {products.map((product) => (
          <li key={product.id} className="row-item">
            <Link to={`/products/${product.id}`} className="row-thumb">
              <Thumb product={product} className="thumb thumb-sm" />
            </Link>
            <div className="row-main">
              <Link to={`/products/${product.id}`} className="row-title">{product.title}</Link>
              <p className="card-meta">
                <span className={`badge badge-${product.type}`}>{TYPE_LABEL[product.type]}</span>{' '}
                {priceText(product)}
              </p>
            </div>
            <div className="row-actions">
              <select
                className="field field-sm"
                aria-label={`สถานะของ ${product.title}`}
                value={product.status}
                disabled={busyId === product.id}
                onChange={(e) => changeStatus(product, e.target.value)}
              >
                <option value="available">ว่าง</option>
                <option value="pending">กำลังทำรายการ</option>
                <option value="closed">{product.type === 'rent' ? 'ปล่อยเช่าแล้ว' : 'ขายแล้ว'}</option>
              </select>
              <Link to={`/products/${product.id}/edit`} className="btn btn-outline">แก้ไข</Link>
              <button type="button" className="btn btn-danger" disabled={busyId === product.id} onClick={() => remove(product)}>
                ลบ
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
