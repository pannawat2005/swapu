import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

// วาด QR พร้อมเพย์จากข้อความที่เซิร์ฟเวอร์สร้างให้ (ใส่ยอดเงินมาในนั้นแล้ว) พื้นขาวตัวดำเสมอ เพื่อให้แอปธนาคารสแกนติดทั้งธีมมืด/สว่าง
export default function PromptPayQR({ payload, size = 260 }) {
  const [state, setState] = useState({ payload: null, url: '' })

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(payload, { width: size * 2, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setState({ payload, url })
      })
      .catch(() => {
        if (!cancelled) setState({ payload, url: '' })
      })
    return () => {
      cancelled = true
    }
  }, [payload, size])

  const ready = state.payload === payload && state.url

  return ready ? (
    <img className="qr" src={state.url} width={size} height={size} alt="QR พร้อมเพย์สำหรับชำระเงิน" />
  ) : (
    <div className="qr qr-loading" style={{ width: size, height: size }}>กำลังสร้าง QR…</div>
  )
}
