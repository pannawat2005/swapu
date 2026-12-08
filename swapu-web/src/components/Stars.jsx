// ============================================================================
// ไฟล์: swapu-web/src/components/Stars.jsx
// หน้าที่: Stars = แสดงคะแนนรีวิวเป็นดาว, StarInput = ช่องให้กดเลือกคะแนน 1-5 ดาว
// ใช้ที่หน้า: หน้าโปรไฟล์ผู้ใช้ /users/:id, หน้าสินค้า, ฟอร์มรีวิว (ReviewForm.jsx)
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ

// แสดงคะแนนเฉลี่ยเป็นดาว (ไม่มีรีวิว = แสดงข้อความแทน)
export function Stars({ value, count }) {
  if (value === null || value === undefined) return <span className="stars-none">ยังไม่มีรีวิว</span> // ยังไม่มีคะแนน

  const filled = Math.round(value) // จำนวนดาวเต็ม (ปัดเศษ)
  return (
    // กล่องดาว พร้อมคำอธิบายสำหรับโปรแกรมอ่านจอ เช่น "คะแนน 4.5 จาก 5 (3 รีวิว)"
    <span className="stars" role="img" aria-label={`คะแนน ${value} จาก 5${count != null ? ` (${count} รีวิว)` : ''}`}>
      {/* ตัวดาว */}
      <span aria-hidden="true">
        {/* ดาวสีเต็ม */}
        {'★'.repeat(filled)}
        {/* ดาวสีจาง (ส่วนที่เหลือให้ครบ 5) */}
        <span className="stars-off">{'★'.repeat(5 - filled)}</span>
      </span>
      {/* ตัวเลขคะแนน ทศนิยม 1 ตำแหน่ง */}
      <b aria-hidden="true">{Number(value).toFixed(1)}</b>
      {/* จำนวนรีวิว (ถ้าส่งมา) */}
      {count != null && <span className="stars-count" aria-hidden="true">({count})</span>}
    </span>
  )
}

// ช่องเลือกคะแนน 1-5 ดาว (ใช้เมาส์หรือคีย์บอร์ดก็ได้)
export function StarInput({ value, onChange, label = 'คะแนน' }) {
  const [hover, setHover] = useState(0) // ดาวที่เมาส์ชี้อยู่ (0 = ไม่ได้ชี้)
  const shown = hover || value // จำนวนดาวที่ไฮไลต์: ดาวที่ชี้ หรือค่าที่เลือก

  return (
    // กลุ่มปุ่มดาว (เอาเมาส์ออกแล้วเลิกไฮไลต์)
    <div className="star-input" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
      {/* สร้างปุ่มดาว 5 ปุ่ม */}
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} // key ของ React
          type="button" // ไม่ใช่ปุ่ม submit
          role="radio" // ทำตัวเหมือนปุ่มเลือกแบบ radio
          aria-checked={value === n} // ถูกเลือกอยู่หรือไม่
          aria-label={`${n} ดาว`} // คำอธิบาย
          className={n <= shown ? 'is-on' : ''} // ดาวที่ไฮไลต์
          onMouseEnter={() => setHover(n)} // เมาส์ชี้
          onFocus={() => setHover(n)} // โฟกัสด้วยคีย์บอร์ด
          onBlur={() => setHover(0)} // ออกจากโฟกัส
          onClick={() => onChange(n)} // กดเลือกคะแนน n
        >
          ★
        </button>
      ))}
    </div>
  )
}
