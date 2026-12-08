// ============================================================================
// ไฟล์: swapu-web/src/components/Badge.jsx
// หน้าที่: ป้ายสถานะเล็กๆ (สีเขียว/เหลือง/แดง/เทา/ม่วง) ใช้ซ้ำหลายหน้า
// ใช้ที่หน้า: หน้าประกาศของฉัน, การเช่า, เครดิต, หน้าแอดมิน ฯลฯ
// ============================================================================
import { BADGE_CLASS } from '../utils' // ตารางจับคู่ tone -> ชื่อ class CSS

// ป้ายสถานะกลาง: tone = success (เขียว) | warning (เหลือง) | danger (แดง) | neutral (เทา) | info (ม่วง)
export default function Badge({ tone = 'neutral', children, className = '' }) {
  // สร้าง <span> พร้อม class ตาม tone (ไม่รู้จัก tone ใช้สีเทา) และ class เพิ่มเติมถ้าส่งมา
  return <span className={`badge ${BADGE_CLASS[tone] || BADGE_CLASS.neutral}${className ? ` ${className}` : ''}`}>{children}</span>
}
