import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { useApi } from '../useApi'

export default function WishlistPage() {
  const { data, error, loading, reload } = useApi('/my/wishlist')
  const products = data?.data || []

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">ที่บันทึกไว้</h1>
        <p className="page-sub">สินค้าที่คุณสนใจ กดหัวใจอีกครั้งเพื่อเอาออก</p>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {data && products.length === 0 && (
        <div className="empty empty-heart">
          <p className="empty-title">ยังไม่มีสินค้าที่บันทึกไว้</p>
          <p>กดรูปหัวใจที่สินค้าเพื่อเก็บไว้ดูทีหลัง</p>
          <Link to="/" className="btn btn-primary">ไปเลือกสินค้า</Link>
        </div>
      )}

      {products.length > 0 && (
        <div className="shop-grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onWishlistChange={reload} />
          ))}
        </div>
      )}
    </>
  )
}
