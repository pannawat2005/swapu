// ============================================================================
// ไฟล์: swapu-web/src/pages/WishlistPage.jsx
// หน้าที่: หน้า "ที่บันทึกไว้" — รายการสินค้าที่ผู้ใช้กดหัวใจไว้
// URL: /wishlist
// API ที่ใช้: GET /api/my/wishlist
// ============================================================================
import { Link } from 'react-router-dom' // ลิงก์เปลี่ยนหน้า
import ProductCard from '../components/ProductCard' // การ์ดสินค้า
import { useApi } from '../useApi' // hook ดึงข้อมูล

export default function WishlistPage() {
  const { data, error, loading, reload } = useApi('/my/wishlist') // ดึงรายการที่บันทึกไว้
  const products = data?.data || [] // รายการสินค้า (ยังไม่มีข้อมูลใช้ array ว่าง)

  return (
    <>
      {/* หัวหน้า */}
      <div className="page-head">
        {/* ชื่อหน้า */}
        <h1 className="page-title">ที่บันทึกไว้</h1>
        {/* คำอธิบายใต้ชื่อหน้า */}
        <p className="page-sub">สินค้าที่คุณสนใจ กดหัวใจอีกครั้งเพื่อเอาออก</p>
      </div>

      {/* แสดง error ถ้าโหลดไม่สำเร็จ */}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {/* กำลังโหลดครั้งแรก */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* โหลดเสร็จแต่ยังไม่มีสินค้าที่บันทึก */}
      {data && products.length === 0 && (
        <div className="empty empty-heart">
          {/* หัวข้อ */}
          <p className="empty-title">ยังไม่มีสินค้าที่บันทึกไว้</p>
          {/* คำแนะนำ */}
          <p>กดรูปหัวใจที่สินค้าเพื่อเก็บไว้ดูทีหลัง</p>
          {/* ปุ่มกลับหน้าแรก */}
          <Link to="/" className="btn btn-primary">ไปเลือกสินค้า</Link>
        </div>
      )}

      {/* มีสินค้า: แสดงเป็นกริดการ์ด */}
      {products.length > 0 && (
        <div className="shop-grid">
          {/* วนสร้างการ์ดทีละสินค้า กดหัวใจออกแล้วโหลดรายการใหม่ */}
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onWishlistChange={reload} />
          ))}
        </div>
      )}
    </>
  )
}
