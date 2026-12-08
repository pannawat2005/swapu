// ============================================================================
// ไฟล์: swapu-web/src/components/OtpInput.jsx
// หน้าที่: ช่องกรอกรหัส OTP 6 หลัก แยกเป็น 6 ช่อง (พิมพ์แล้วเลื่อนช่องอัตโนมัติ, วางรหัสทั้งชุดได้)
// ใช้ที่หน้า: /login (LoginPage.jsx) ขั้นตอนกรอกรหัสที่ส่งไปทางอีเมล
// ============================================================================
import { useEffect, useRef } from 'react' // hook ของ React

const LENGTH = 6 // จำนวนหลักของรหัส

// ช่องกรอกรหัส 6 หลักแยกช่อง: พิมพ์แล้วเลื่อนไปช่องถัดไป, Backspace ถอยกลับ, ลูกศรซ้าย/ขวา, วางรหัสทั้งชุดได้
// value เป็นสตริงตัวเลข 0-6 ตัว (state อยู่ที่หน้าที่เรียกใช้) onChange ส่งสตริงใหม่กลับ
export default function OtpInput({ value, onChange, disabled = false, invalid = false, describedBy, label = 'รหัสยืนยัน 6 หลัก' }) {
  const refs = useRef([]) // อ้างอิงช่อง input ทั้ง 6 ช่อง

  // เริ่มใหม่/ล้างช่อง (เช่น รหัสผิด) แล้วโฟกัสช่องแรกให้พิมพ์ต่อได้เลย
  useEffect(() => {
    if (!disabled && value === '') refs.current[0]?.focus()
  }, [value, disabled])

  const focusAt = (i) => refs.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus() // โฟกัสช่องที่ i (บีบให้อยู่ในช่วง 0-5)

  // ใส่เลข 1 ตัวที่ช่อง i (ช่องว่างที่ข้ามไปจะถูกอัดให้ชิด) แล้วโฟกัสช่องว่างช่องถัดไป
  function setDigit(i, digit) {
    const chars = value.padEnd(LENGTH, ' ').split('') // แปลงเป็น array 6 ตัว (ช่องว่าง = ' ')
    chars[i] = digit // ใส่เลขที่ช่อง i
    const next = chars.join('').replace(/ /g, '') // รวมกลับ ตัดช่องว่างออก
    onChange(next) // ส่งค่าใหม่ให้หน้าที่เรียก
    if (digit !== ' ') focusAt(Math.min(next.length, LENGTH - 1)) // พิมพ์เลขแล้ว: ไปช่องถัดไป
  }

  // พิมพ์ในช่อง i
  function onInput(i, e) {
    const digits = e.target.value.replace(/\D/g, '') // เอาเฉพาะตัวเลข
    // ลบจนว่าง
    if (!digits) {
      setDigit(i, ' ')
      return
    }
    // ช่องว่างที่ได้หลายตัว = autofill/IME ใส่มาทั้งชุด
    if (digits.length > 1 && !value[i]) {
      fill(i, digits)
      return
    }
    setDigit(i, digits.slice(-1)) // พิมพ์ทับช่องที่มีเลขอยู่ = เอาตัวที่เพิ่งพิมพ์
  }

  // เติมหลายหลักเริ่มที่ช่อง start
  function fill(start, digits) {
    const next = (value.slice(0, start) + digits).slice(0, LENGTH) // ต่อท้ายแล้วตัดให้ไม่เกิน 6 หลัก
    onChange(next) // ส่งค่าใหม่
    focusAt(next.length >= LENGTH ? LENGTH - 1 : next.length) // โฟกัสช่องว่างถัดไป หรือช่องสุดท้าย
  }

  // วาง (paste) รหัส
  function onPaste(i, e) {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '') // อ่านข้อความที่วาง เอาเฉพาะตัวเลข
    if (!digits) return // ไม่มีตัวเลข: ปล่อยตามปกติ
    e.preventDefault() // ไม่ให้เบราว์เซอร์วางเอง
    // วางรหัสครบชุด = แทนที่ทั้งหมด ไม่ว่าจะวางที่ช่องไหน
    fill(digits.length >= LENGTH ? 0 : i, digits)
  }

  // กดปุ่มพิเศษในช่อง i
  function onKeyDown(i, e) {
    if (e.key === 'Backspace') {
      // ช่องนี้มีเลข: ลบเลขช่องนี้
      if (value[i]) {
        e.preventDefault()
        onChange(value.slice(0, i) + value.slice(i + 1))
      } else if (i > 0) {
        // ช่องนี้ว่าง: ลบช่องก่อนหน้าแล้วถอยไป
        e.preventDefault()
        onChange(value.slice(0, i - 1))
        focusAt(i - 1)
      }
    } else if (e.key === 'ArrowLeft') {
      // ลูกศรซ้าย: ไปช่องก่อนหน้า
      e.preventDefault()
      focusAt(i - 1)
    } else if (e.key === 'ArrowRight') {
      // ลูกศรขวา: ไปช่องถัดไป
      e.preventDefault()
      focusAt(i + 1)
    }
  }

  return (
    // แถวช่องกรอก
    <div className="otp-row" role="group" aria-label={label}>
      {/* สร้าง input 6 ช่อง */}
      {Array.from({ length: LENGTH }, (_, i) => (
        <input
          key={i} // key ของ React
          ref={(el) => { refs.current[i] = el }} // เก็บอ้างอิงช่อง
          className={`field otp-cell${invalid ? ' is-invalid' : ''}`} // is-invalid = กรอบแดงเมื่อรหัสผิด
          aria-invalid={invalid || undefined} // บอกโปรแกรมอ่านจอว่าผิด
          aria-describedby={describedBy} // ผูกกับข้อความ error
          type="text" // ช่องข้อความ
          inputMode="numeric" // มือถือแสดงแป้นตัวเลข
          autoComplete={i === 0 ? 'one-time-code' : 'off'} // ช่องแรกรับ autofill รหัสจาก SMS/อีเมล
          aria-label={`หลักที่ ${i + 1} จาก ${LENGTH}`} // คำอธิบายช่อง
          value={value[i] || ''} // เลขของช่องนี้
          disabled={disabled} // ปิดใช้งานระหว่างส่ง
          onChange={(e) => onInput(i, e)} // พิมพ์
          onKeyDown={(e) => onKeyDown(i, e)} // กดปุ่มพิเศษ
          onPaste={(e) => onPaste(i, e)} // วาง
          onFocus={(e) => e.target.select()} // โฟกัสแล้วเลือกตัวเลขในช่อง (พิมพ์ทับได้ทันที)
        />
      ))}
    </div>
  )
}
