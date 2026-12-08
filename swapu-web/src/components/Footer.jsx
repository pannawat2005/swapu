// ============================================================================
// ไฟล์: swapu-web/src/components/Footer.jsx
// หน้าที่: แถบท้ายเว็บ (โลโก้, ลิงก์ช่วยเหลือ/กฎ/ติดต่อ, ลิขสิทธิ์)
// ใช้ที่หน้า: ทุกหน้าในตลาด (ผ่าน Layout.jsx) และหน้า /info/* (ผ่าน InfoShell.jsx)
// ============================================================================
import { Link } from 'react-router-dom' // ลิงก์เปลี่ยนหน้าโดยไม่โหลดเว็บใหม่
import { Mark } from './Brand' // โลโก้ SwapU

export default function Footer() {
  return (
    // แท็ก footer ของทั้งเว็บ
    <footer className="site-footer">
      {/* กล่องเนื้อหาท้ายเว็บ */}
      <div className="site-footer-inner">
        {/* โลโก้ + ชื่อเว็บ กดแล้วไปหน้าแรก */}
        <Link to="/" className="brand" aria-label="SwapU หน้าแรก">
          {/* รูปโลโก้ */}
          <Mark className="brand-mark" />
          {/* ชื่อเว็บ */}
          <span>SwapU</span>
        </Link>
        {/* คำอธิบายเว็บสั้นๆ */}
        <p className="footer-tag">ตลาดซื้อ ขาย เช่า สำหรับนักศึกษา มจพ.</p>
        {/* กลุ่มลิงก์ท้ายเว็บ */}
        <nav className="footer-links" aria-label="ลิงก์ท้ายเว็บ">
          {/* ไปหน้า /info/help */}
          <Link to="/info/help">ช่วยเหลือ</Link>
          {/* ไปหน้า /info/terms */}
          <Link to="/info/terms">กฎการใช้งาน</Link>
          {/* ไปหน้า /info/contact */}
          <Link to="/info/contact">ติดต่อเรา</Link>
        </nav>
      </div>
      {/* ลิขสิทธิ์ + ปีปัจจุบัน (คำนวณอัตโนมัติ) */}
      <p className="footer-copy">© {new Date().getFullYear()} SwapU · เว็บนี้เป็นตัวกลางให้นักศึกษาติดต่อกัน ไม่ได้รับชำระเงินแทนผู้ขายหรือผู้ให้เช่า</p>
    </footer>
  )
}
