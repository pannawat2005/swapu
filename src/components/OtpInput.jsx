import { useEffect, useRef } from 'react'

const LENGTH = 6

// ช่องกรอกรหัส 6 หลักแยกช่อง: พิมพ์แล้วเลื่อนไปช่องถัดไป, Backspace ถอยกลับ, ลูกศรซ้าย/ขวา, วางรหัสทั้งชุดได้
// value เป็นสตริงตัวเลข 0-6 ตัว (state อยู่ที่หน้าที่เรียกใช้) onChange ส่งสตริงใหม่กลับ
export default function OtpInput({ value, onChange, disabled = false, label = 'รหัสยืนยัน 6 หลัก' }) {
  const refs = useRef([])

  // เริ่มใหม่/ล้างช่อง (เช่น รหัสผิด) แล้วโฟกัสช่องแรกให้พิมพ์ต่อได้เลย
  useEffect(() => {
    if (!disabled && value === '') refs.current[0]?.focus()
  }, [value, disabled])

  const focusAt = (i) => refs.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus()

  // ใส่เลข 1 ตัวที่ช่อง i (ช่องว่างที่ข้ามไปจะถูกอัดให้ชิด) แล้วโฟกัสช่องว่างช่องถัดไป
  function setDigit(i, digit) {
    const chars = value.padEnd(LENGTH, ' ').split('')
    chars[i] = digit
    const next = chars.join('').replace(/ /g, '')
    onChange(next)
    if (digit !== ' ') focusAt(Math.min(next.length, LENGTH - 1))
  }

  function onInput(i, e) {
    const digits = e.target.value.replace(/\D/g, '')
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

  function fill(start, digits) {
    const next = (value.slice(0, start) + digits).slice(0, LENGTH)
    onChange(next)
    focusAt(next.length >= LENGTH ? LENGTH - 1 : next.length)
  }

  function onPaste(i, e) {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '')
    if (!digits) return
    e.preventDefault()
    // วางรหัสครบชุด = แทนที่ทั้งหมด ไม่ว่าจะวางที่ช่องไหน
    fill(digits.length >= LENGTH ? 0 : i, digits)
  }

  function onKeyDown(i, e) {
    if (e.key === 'Backspace') {
      if (value[i]) {
        e.preventDefault()
        onChange(value.slice(0, i) + value.slice(i + 1))
      } else if (i > 0) {
        e.preventDefault()
        onChange(value.slice(0, i - 1))
        focusAt(i - 1)
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focusAt(i - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focusAt(i + 1)
    }
  }

  return (
    <div className="otp-row" role="group" aria-label={label}>
      {Array.from({ length: LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el }}
          className="field otp-cell"
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`หลักที่ ${i + 1} จาก ${LENGTH}`}
          value={value[i] || ''}
          disabled={disabled}
          onChange={(e) => onInput(i, e)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={(e) => onPaste(i, e)}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  )
}
