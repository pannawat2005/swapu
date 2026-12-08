// ============================================================================
// ไฟล์: swapu-web/src/components/RangeCalendar.jsx
// หน้าที่: ปฏิทินเลือกช่วงวันเช่า (กดวันรับ แล้วกดวันคืน) วันที่ผ่านไปแล้ว/ถูกจองแล้วกดไม่ได้
// ใช้ที่หน้า: /products/:id ของสินค้าให้เช่า (ผ่าน RentalBooking.jsx)
// ============================================================================
import { useMemo, useState } from 'react' // hook ของ React

// ชื่อเดือนภาษาไทย
const MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
]
const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] // หัวคอลัมน์วันในสัปดาห์ (เริ่มวันอาทิตย์)
const MAX_MONTHS_AHEAD = 12 // เลื่อนดูล่วงหน้าได้ไม่เกิน 12 เดือน

const pad = (n) => String(n).padStart(2, '0') // เติม 0 ข้างหน้า: 5 -> '05'
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}` // สร้างข้อความวันที่ 'YYYY-MM-DD' (m เริ่มที่ 0)
// แปลง 'YYYY-MM-DD' เป็น Date (เวลาท้องถิ่น ไม่ให้ timezone ทำวันเลื่อน)
const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const toIso = (date) => iso(date.getFullYear(), date.getMonth(), date.getDate()) // แปลง Date กลับเป็น 'YYYY-MM-DD'
// บวกวัน: addDays('2026-01-31', 1) -> '2026-02-01'
const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return toIso(d)
}
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000) // จำนวนวันระหว่าง a ถึง b

// ปฏิทินเลือกช่วงวันเช่า: กดวันเริ่ม แล้วกดวันคืน วันที่ผ่านไปแล้วหรือถูกจองแล้วกดไม่ได้
// today / booked มาจากเซิร์ฟเวอร์ (เวลาไทย) เพื่อให้ตรงกับที่เซิร์ฟเวอร์ตรวจ
export default function RangeCalendar({ today, booked, maxDays, value, onChange }) {
  const todayDate = parse(today) // วันนี้ (Date)
  const [view, setView] = useState({ y: todayDate.getFullYear(), m: todayDate.getMonth() }) // เดือนที่กำลังดู
  const [hint, setHint] = useState('') // ข้อความเตือน (เช่น เลือกเกินกำหนด)
  const { start, end } = value // ช่วงที่เลือกอยู่

  // รวมทุกวันที่ถูกจองไว้ใน Set (ค้นหาเร็ว)
  const blocked = useMemo(() => {
    const set = new Set()
    booked.forEach((range) => {
      for (let d = range.start_date; d <= range.end_date; d = addDays(d, 1)) set.add(d) // ใส่ทุกวันในช่วงที่ถูกจอง
    })
    return set
  }, [booked])

  // กดเลือกวัน
  function pick(day) {
    setHint('') // ล้างข้อความเตือน
    // เริ่มใหม่: ยังไม่เลือกอะไร / เลือกครบแล้ว / กดวันก่อนวันเริ่ม
    if (!start || end || day < start) {
      onChange({ start: day, end: null })
      return
    }
    // ช่วงยาวเกินที่อนุญาต: เริ่มใหม่ที่วันนี้
    if (diffDays(start, day) + 1 > maxDays) {
      setHint(`เช่าได้ไม่เกิน ${maxDays} วันต่อครั้ง`)
      onChange({ start: day, end: null })
      return
    }
    // เช็กว่าในช่วงมีวันที่ถูกจองไหม
    for (let d = start; d <= day; d = addDays(d, 1)) {
      if (blocked.has(d)) {
        setHint('ช่วงที่เลือกมีวันที่ถูกจองแล้ว')
        onChange({ start: day, end: null })
        return
      }
    }
    onChange({ start, end: day }) // ผ่าน: ตั้งวันคืน
  }

  const monthIndex = view.y * 12 + view.m // ลำดับเดือนที่ดูอยู่ (ไว้เทียบ)
  const nowIndex = todayDate.getFullYear() * 12 + todayDate.getMonth() // ลำดับเดือนปัจจุบัน
  // เลื่อนเดือน (+1 / -1)
  const go = (delta) => {
    const next = monthIndex + delta
    setView({ y: Math.floor(next / 12), m: next % 12 })
  }

  const firstWeekday = new Date(view.y, view.m, 1).getDay() // วันที่ 1 ตรงกับวันอะไร (0 = อาทิตย์)
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate() // เดือนนี้มีกี่วัน
  // ช่องในตาราง: ช่องว่างก่อนวันที่ 1 + วันที่ 1..สิ้นเดือน
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => iso(view.y, view.m, i + 1)),
  ]

  return (
    // กล่องปฏิทิน
    <div className="cal">
      {/* หัวปฏิทิน: ปุ่มเดือนก่อน, ชื่อเดือน, ปุ่มเดือนถัดไป */}
      <div className="cal-head">
        {/* เดือนก่อน (ย้อนไปก่อนเดือนนี้ไม่ได้) */}
        <button type="button" className="cal-nav" aria-label="เดือนก่อนหน้า" disabled={monthIndex <= nowIndex} onClick={() => go(-1)}>‹</button>
        {/* ชื่อเดือน + ปี พ.ศ. */}
        <strong aria-live="polite">{MONTHS[view.m]} {view.y + 543}</strong>
        {/* เดือนถัดไป (ไม่เกิน 12 เดือน) */}
        <button type="button" className="cal-nav" aria-label="เดือนถัดไป" disabled={monthIndex >= nowIndex + MAX_MONTHS_AHEAD} onClick={() => go(1)}>›</button>
      </div>

      {/* ตารางวัน */}
      <div className="cal-grid" role="grid">
        {/* หัวคอลัมน์วันในสัปดาห์ */}
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-weekday" aria-hidden="true">{w}</span>
        ))}
        {/* ช่องวันที่ */}
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} /> // ช่องว่าง
          const past = day < today // วันที่ผ่านไปแล้ว
          const isBooked = blocked.has(day) // ถูกจองแล้ว
          const selected = start && day >= start && day <= (end || start) // อยู่ในช่วงที่เลือก
          // รวม class ตามสถานะของวัน
          const classes = [
            'cal-day',
            past && 'is-past',
            isBooked && 'is-booked',
            selected && 'is-selected',
            day === start && 'is-start',
            day === (end || start) && 'is-end',
            day === today && 'is-today',
          ].filter(Boolean).join(' ')
          return (
            // ปุ่มวัน
            <button
              key={day} // key ของ React
              data-date={day} // เก็บวันที่ไว้ (ใช้ทดสอบ)
              type="button" // ไม่ใช่ submit
              className={classes} // class ตามสถานะ
              disabled={past || isBooked} // ผ่านไปแล้ว/ถูกจอง กดไม่ได้
              aria-pressed={Boolean(selected)} // ถูกเลือกอยู่หรือไม่
              aria-label={`${Number(day.slice(8))} ${MONTHS[view.m]} ${view.y + 543}${isBooked ? ' (ถูกจองแล้ว)' : ''}`} // คำอธิบายเต็ม
              onClick={() => pick(day)} // กดเลือก
            >
              {/* เลขวันที่ */}
              {Number(day.slice(8))}
            </button>
          )
        })}
      </div>

      {/* คำอธิบายสี */}
      <div className="cal-legend" aria-hidden="true">
        <span><i className="dot dot-free" /> ว่าง</span>
        <span><i className="dot dot-booked" /> ถูกจองแล้ว</span>
        <span><i className="dot dot-sel" /> ที่เลือก</span>
      </div>
      {/* ข้อความเตือน */}
      {hint && <p className="msg error" role="alert">{hint}</p>}
    </div>
  )
}
