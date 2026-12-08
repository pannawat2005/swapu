// ============================================================================
// ไฟล์: swapu-web/src/components/CreditPay.jsx
// หน้าที่: ชิ้นส่วนของขั้นตอนจ่ายเงินซื้อเครดิต — PaySummary (สรุปยอด), PaySteps (ขั้นตอน 1-2-3),
//         OrderStepper (แถบความคืบหน้าออเดอร์), SlipDrop (กล่องแนบ/ลากวางรูปสลิป)
// ใช้ที่หน้า: /credits (CreditsPage.jsx) และ /credits/orders/:id (CreditOrderPage.jsx)
// ============================================================================
import { useEffect, useId, useRef, useState } from 'react' // hook ของ React
import { SLIP_MAX_BYTES, SLIP_TYPES } from '../creditPay' // ขนาด/ชนิดไฟล์สลิปที่รับ
import { baht } from '../utils' // จัดรูปแบบเงิน

// ชิ้นส่วนที่ใช้ร่วมกันระหว่างหน้าเครดิต (คอลัมน์ขวา) กับหน้าออเดอร์ /credits/orders/:id
// ให้สองหน้าหน้าตาเหมือนกัน: สรุปยอด → QR → ขั้นตอน → แนบสลิป → ปุ่มยืนยัน

// สรุปยอด: แพ็กเกจ, จำนวนเครดิต, ยอดที่ต้องโอน
export function PaySummary({ name, credits, amount }) {
  return (
    <dl className="tu-sum">
      {/* ชื่อแพ็กเกจ */}
      <div className="tu-sum-row">
        <dt>แพ็กเกจ</dt>
        <dd>{name}</dd>
      </div>
      {/* จำนวนเครดิต */}
      <div className="tu-sum-row">
        <dt>จำนวนเครดิต</dt>
        <dd>{Number(credits).toLocaleString('th-TH')} เครดิต</dd>
      </div>
      {/* ยอดเงิน */}
      <div className="tu-sum-total">
        <dt>ยอดที่ต้องโอน</dt>
        <dd aria-live="polite">{baht(amount)}</dd>
      </div>
    </dl>
  )
}

// ขั้นตอนการจ่าย 3 ขั้น (current = ขั้นที่อยู่ตอนนี้)
export function PaySteps({ current = 1 }) {
  const steps = ['สแกน QR ด้วยแอปธนาคาร ยอดเงินถูกกรอกให้แล้ว', 'แนบสลิปการโอนเงิน', 'รอแอดมินตรวจสอบ เครดิตจะเข้าอัตโนมัติ'] // ข้อความแต่ละขั้น
  return (
    <ol className="tu-steps">
      {/* วนแสดงแต่ละขั้น: ผ่านแล้ว = is-done, ขั้นปัจจุบัน = is-current */}
      {steps.map((text, i) => (
        <li key={text} className={i + 1 < current ? 'is-done' : i + 1 === current ? 'is-current' : undefined}>
          {/* เลขขั้น */}
          <span className="tu-steps-n" aria-hidden="true">{i + 1}</span>
          {/* ข้อความ */}
          <span>{text}</span>
        </li>
      ))}
    </ol>
  )
}

// stepper บนหน้าออเดอร์: เลือกแพ็ก ✓ → ชำระเงิน → รอตรวจสอบ (step = 1..3, 4 = เสร็จทั้งหมด)
// outcome = 'rejected' | 'cancelled': ขั้นสุดท้ายเป็นผลลัพธ์ (แดง "ไม่ผ่านการตรวจสอบ" / เทา "ยกเลิกแล้ว") ขั้นอื่นเป็นสีเทา
export function OrderStepper({ step, outcome = null }) {
  const ended = outcome === 'rejected' || outcome === 'cancelled' // ออเดอร์จบแบบไม่สำเร็จ
  const items = ['เลือกแพ็ก', 'ชำระเงิน', ended ? (outcome === 'rejected' ? 'ไม่ผ่านการตรวจสอบ' : 'ยกเลิกแล้ว') : 'รอตรวจสอบ'] // ชื่อขั้น
  return (
    <ol className={`tu-stepper${ended ? ' is-ended' : ''}`} aria-label="ขั้นตอนการซื้อเครดิต">
      {items.map((label, i) => {
        const n = i + 1 // เลขขั้น
        const last = n === items.length // ขั้นสุดท้ายไหม
        const state = ended ? (last ? outcome : 'muted') : n < step ? 'done' : n === step ? 'current' : 'todo' // สถานะของขั้น
        const dot = state === 'done' ? '✓' : state === 'rejected' ? '✕' : state === 'cancelled' ? '–' : n // สัญลักษณ์ในวงกลม
        return (
          <li key={label} className={`is-${state}`} aria-current={state === 'current' || (ended && last) ? 'step' : undefined}>
            {/* วงกลม */}
            <span className="tu-stepper-dot" aria-hidden="true">{dot}</span>
            {/* ชื่อขั้น */}
            <span className="tu-stepper-label">
              {label}
              {state === 'done' && <span className="sr-only"> (เสร็จแล้ว)</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

// กล่องแนบสลิป: กดเลือกหรือลากไฟล์มาวาง รับเฉพาะรูป ≤ 5MB มีพรีวิว + ปุ่มเปลี่ยนรูป
export function SlipDrop({ file, onFile, disabled = false, label = 'แนบสลิปการโอนเงิน' }) {
  const inputRef = useRef(null) // อ้างอิงช่องเลือกไฟล์ (ซ่อนอยู่)
  const [over, setOver] = useState(false) // กำลังลากไฟล์ทับกล่องอยู่
  const [error, setError] = useState('') // error ไฟล์
  const [preview, setPreview] = useState(null) // { file, url } พรีวิวจากไฟล์ในเครื่อง
  const urlRef = useRef(null) // URL พรีวิวปัจจุบัน (ไว้คืนหน่วยความจำ)
  const errId = useId() // id ข้อความ error

  // คืน object URL ตอนออกจากหน้า (ตอนเปลี่ยนรูปคืนใน accept)
  useEffect(() => () => urlRef.current && URL.revokeObjectURL(urlRef.current), [])
  const previewUrl = file && preview?.file === file ? preview.url : null // ใช้พรีวิวเฉพาะเมื่อตรงกับไฟล์ปัจจุบัน

  // ตรวจและรับไฟล์ที่เลือก
  function accept(picked) {
    if (!picked) return // ไม่ได้เลือก
    if (!SLIP_TYPES.includes(picked.type)) return setError('ใช้ได้เฉพาะรูป JPG, PNG หรือ WebP') // ชนิดไม่ถูก
    if (picked.size > SLIP_MAX_BYTES) return setError('รูปต้องไม่เกิน 5 MB') // ใหญ่เกิน
    setError('')
    if (urlRef.current) URL.revokeObjectURL(urlRef.current) // คืน URL พรีวิวเก่า
    urlRef.current = URL.createObjectURL(picked) // สร้าง URL พรีวิวใหม่
    setPreview({ file: picked, url: urlRef.current })
    onFile(picked) // ส่งไฟล์ให้หน้าที่เรียก
  }

  // ช่องเลือกไฟล์ (ซ่อนด้วย sr-only ใช้ร่วมทั้งสองโหมด)
  const input = (
    <input
      ref={inputRef} // อ้างอิง
      type="file" // ช่องเลือกไฟล์
      className="sr-only" // ซ่อนจากตา (โปรแกรมอ่านจอยังเห็น)
      accept={SLIP_TYPES.join(',')} // รับเฉพาะรูป
      disabled={disabled} // ปิดใช้งาน
      aria-describedby={error ? errId : undefined} // ผูกกับ error
      onChange={(e) => {
        accept(e.target.files?.[0]) // รับไฟล์แรก
        e.target.value = '' // ล้างค่า ให้เลือกไฟล์เดิมซ้ำได้
      }}
    />
  )

  return (
    <div className="tu-slip">
      {file ? (
        // เลือกไฟล์แล้ว: แสดงพรีวิว
        <div className="tu-slip-preview">
          {/* รูปพรีวิว */}
          {previewUrl && <img src={previewUrl} alt="ตัวอย่างสลิปที่เลือก" />}
          {/* ข้อมูลไฟล์ */}
          <div className="tu-slip-meta">
            {/* ชื่อไฟล์ */}
            <p className="tu-slip-name">{file.name}</p>
            {/* ขนาดไฟล์ (MB) */}
            <p className="tu-slip-size">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            {/* ปุ่มเปลี่ยนรูป (เปิดช่องเลือกไฟล์) */}
            <button type="button" className="btn btn-outline tu-btn" disabled={disabled} onClick={() => inputRef.current?.click()}>
              เปลี่ยนรูป
            </button>
          </div>
          {input}
        </div>
      ) : (
        // ยังไม่เลือกไฟล์: กล่องกดเลือก/ลากวาง
        <label
          className={`tu-drop${over ? ' is-over' : ''}${disabled ? ' is-disabled' : ''}`} // ไฮไลต์ตอนลากทับ
          onDragOver={(e) => {
            e.preventDefault() // อนุญาตให้วาง
            if (!disabled) setOver(true)
          }}
          onDragLeave={() => setOver(false)} // ลากออก
          onDrop={(e) => {
            e.preventDefault() // ไม่ให้เบราว์เซอร์เปิดไฟล์เอง
            setOver(false)
            if (!disabled) accept(e.dataTransfer.files?.[0]) // รับไฟล์ที่วาง
          }}
        >
          {input}
          {/* ไอคอนอัปโหลด */}
          <svg className="tu-drop-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          {/* หัวข้อ */}
          <span className="tu-drop-title">{label}</span>
          {/* คำแนะนำ */}
          <span className="tu-drop-hint">กดเพื่อเลือก หรือลากรูปมาวาง · JPG, PNG, WebP ไม่เกิน 5 MB</span>
        </label>
      )}
      {/* error */}
      {error && <p id={errId} className="tu-error" role="alert">{error}</p>}
    </div>
  )
}
