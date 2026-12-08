// ============================================================================
// ไฟล์: swapu-web/src/components/PromptPayQR.jsx
// หน้าที่: วาดรูป QR Code พร้อมเพย์ สำหรับสแกนจ่ายเงินซื้อเครดิต
// ใช้ที่หน้า: /credits (ซื้อเครดิต) และ /credits/orders/:id (หน้าออเดอร์) ผ่าน CreditPay.jsx
// ============================================================================
import { useEffect, useState } from 'react' // hook ของ React
import QRCode from 'qrcode' // ไลบรารีสร้างรูป QR

// วาด QR พร้อมเพย์จากข้อความที่เซิร์ฟเวอร์สร้างให้ (ใส่ยอดเงินมาในนั้นแล้ว) พื้นขาวตัวดำเสมอ เพื่อให้แอปธนาคารสแกนติดทั้งธีมมืด/สว่าง
export default function PromptPayQR({ payload, size = 260 }) {
  const [state, setState] = useState({ payload: null, url: '' }) // เก็บรูป QR ที่สร้างแล้ว (url) คู่กับข้อความที่ใช้สร้าง

  useEffect(() => {
    let cancelled = false // ธงกันอัปเดต state หลังคอมโพเนนต์ถูกถอด/ข้อความเปลี่ยน
    QRCode.toDataURL(payload, { width: size * 2, margin: 2, errorCorrectionLevel: 'M' }) // สร้างรูป QR ความละเอียด 2 เท่า (คมบนจอ retina)
      .then((url) => {
        if (!cancelled) setState({ payload, url }) // สร้างสำเร็จ: เก็บรูป
      })
      .catch(() => {
        if (!cancelled) setState({ payload, url: '' }) // สร้างไม่สำเร็จ: เก็บค่าว่าง
      })
    return () => {
      cancelled = true // ทำความสะอาด: ยกเลิกผลของรอบเก่า
    }
  }, [payload, size]) // สร้างใหม่เมื่อข้อความหรือขนาดเปลี่ยน

  const ready = state.payload === payload && state.url // พร้อมแสดงเมื่อรูปตรงกับข้อความปัจจุบัน

  return ready ? (
    // แสดงรูป QR
    <img className="qr" src={state.url} width={size} height={size} alt="QR พร้อมเพย์สำหรับชำระเงิน" />
  ) : (
    // ยังไม่พร้อม: แสดงกล่องรอขนาดเท่ากัน
    <div className="qr qr-loading" style={{ width: size, height: size }}>กำลังสร้าง QR…</div>
  )
}
