import { Link } from 'react-router-dom'
import { Mark } from './Brand'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <Link to="/" className="brand" aria-label="SwapU หน้าแรก">
          <Mark className="brand-mark" />
          <span>SwapU</span>
        </Link>
        <p className="footer-tag">ตลาดซื้อ ขาย เช่า สำหรับนักศึกษา มจพ.</p>
        <nav className="footer-links" aria-label="ลิงก์ท้ายเว็บ">
          <Link to="/info/help">ช่วยเหลือ</Link>
          <Link to="/info/terms">กฎการใช้งาน</Link>
          <Link to="/info/contact">ติดต่อเรา</Link>
        </nav>
      </div>
      <p className="footer-copy">© {new Date().getFullYear()} SwapU · เว็บนี้เป็นตัวกลางให้นักศึกษาติดต่อกัน ไม่ได้รับชำระเงินแทนผู้ขายหรือผู้ให้เช่า</p>
    </footer>
  )
}
