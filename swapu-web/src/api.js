// ============================================================================
// ไฟล์: swapu-web/src/api.js
// หน้าที่: ตัวเชื่อมต่อหลังบ้าน (axios) — ตั้งที่อยู่ API, แนบ token ทุกคำขอ, จัดการ token หมดอายุ/บัญชีถูกระงับ
//         และมีฟังก์ชันแปลง error เป็นข้อความภาษาไทย (errorMessage, fieldErrors)
// ใช้ที่หน้า: ทุกหน้าที่คุยกับหลังบ้าน
// ============================================================================
import axios from 'axios' // ไลบรารียิง HTTP

export const TOKEN_KEY = 'swapu_token' // ชื่อช่องเก็บ token ใน localStorage

// สร้างตัวยิง HTTP ที่ตั้งค่าไว้แล้ว
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api', // ที่อยู่ API (ตั้งใน .env: VITE_API_URL)
  headers: { Accept: 'application/json' }, // ขอผลลัพธ์เป็น JSON เสมอ
})

// แนบ token ทุก request ถ้ามี
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY) // อ่าน token ที่เก็บไว้
  if (token) config.headers.Authorization = `Bearer ${token}` // แนบเป็น header Authorization
  return config // ส่งคำขอต่อ
})

// token หมดอายุหรือถูกเพิกถอน: ล้างแล้วพากลับหน้าล็อกอิน (ไม่นับ endpoint ล็อกอินเอง)
api.interceptors.response.use(
  (res) => res, // สำเร็จ: ส่งผลต่อตามปกติ
  (err) => {
    const url = err.config?.url || '' // path ของคำขอที่ผิดพลาด
    // บัญชีถูกระงับระหว่างใช้งาน: ออกจากระบบแล้วบอกเหตุผลที่หน้าล็อกอิน
    if (err.response?.status === 403 && err.response.data?.code === 'suspended' && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY) // ลบ token
      window.location.assign('/login?suspended=1') // ไปหน้า login พร้อมแจ้งว่าถูกระงับ
    }
    // 401 = token ใช้ไม่ได้ (ยกเว้นคำขอ /auth/* เช่นกรอก OTP ผิด)
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !url.startsWith('/auth/')) {
      localStorage.removeItem(TOKEN_KEY) // ลบ token
      window.location.assign('/login') // ไปหน้า login
    }
    return Promise.reject(err) // ส่ง error ต่อให้หน้าที่เรียกจัดการ
  },
)

// แปลง error จาก axios เป็นข้อความที่ผู้ใช้อ่านรู้เรื่อง
export function errorMessage(err) {
  // ไม่มี response = ติดต่อเซิร์ฟเวอร์ไม่ได้เลย
  if (!err.response) {
    return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจว่า php artisan serve ยังรันอยู่'
  }
  const { status, data } = err.response // รหัส HTTP และเนื้อหาที่เซิร์ฟเวอร์ตอบ
  let message = data?.errors ? Object.values(data.errors)[0][0] : data?.message // เอาข้อความ error ช่องแรก หรือ message
  // 429 = ส่งถี่เกินไป (ถ้าข้อความไม่ใช่ภาษาไทย แทนด้วยข้อความไทย)
  if (status === 429 && !/[ก-๙]/.test(message || '')) {
    message = 'ส่งคำขอบ่อยเกินไป รอสักครู่แล้วลองใหม่'
  }
  // 403 = ไม่มีสิทธิ์
  if (status === 403 && !/[ก-๙]/.test(message || '')) {
    message = 'คุณไม่มีสิทธิ์ทำรายการนี้'
  }
  // ข้อความมาตรฐานของ Laravel ที่ยังเป็นภาษาอังกฤษ (เช่น "No query results for model")
  if (status === 404 && !/[ก-๙]/.test(message || '')) {
    message = 'ไม่พบข้อมูลนี้ อาจถูกลบไปแล้ว'
  }
  // 500 ขึ้นไป = เซิร์ฟเวอร์พัง
  if (status >= 500 && !/[ก-๙]/.test(message || '')) {
    message = 'เซิร์ฟเวอร์ขัดข้อง ลองใหม่อีกครั้ง'
  }
  return message || 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง' // ไม่มีข้อความเลย ใช้ข้อความกลาง
}

// ข้อความ error รายช่อง (เฉพาะ 422) เช่น { title: 'กรุณากรอก...' }
export function fieldErrors(err) {
  if (err.response?.status !== 422) return {} // ไม่ใช่ error ตรวจข้อมูล: คืน object ว่าง
  // แปลง { ชื่อช่อง: [ข้อความ1, ข้อความ2] } เป็น { ชื่อช่อง: ข้อความ1 }
  return Object.fromEntries(
    Object.entries(err.response.data?.errors || {}).map(([key, list]) => [key, list[0]]),
  )
}

export default api // ส่งออกตัวยิง HTTP ให้ไฟล์อื่น import ใช้
