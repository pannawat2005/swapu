import axios from 'axios'

export const TOKEN_KEY = 'swapu_token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: { Accept: 'application/json' },
})

// แนบ token ทุก request ถ้ามี
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// token หมดอายุหรือถูกเพิกถอน: ล้างแล้วพากลับหน้าล็อกอิน (ไม่นับ endpoint ล็อกอินเอง)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || ''
    // บัญชีถูกระงับระหว่างใช้งาน: ออกจากระบบแล้วบอกเหตุผลที่หน้าล็อกอิน
    if (err.response?.status === 403 && err.response.data?.code === 'suspended' && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY)
      window.location.assign('/login?suspended=1')
    }
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !url.startsWith('/auth/')) {
      localStorage.removeItem(TOKEN_KEY)
      window.location.assign('/login')
    }
    return Promise.reject(err)
  },
)

// แปลง error จาก axios เป็นข้อความที่ผู้ใช้อ่านรู้เรื่อง
export function errorMessage(err) {
  if (!err.response) {
    return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจว่า php artisan serve ยังรันอยู่'
  }
  const { status, data } = err.response
  let message = data?.errors ? Object.values(data.errors)[0][0] : data?.message
  if (status === 429 && !/[ก-๙]/.test(message || '')) {
    message = 'ส่งคำขอบ่อยเกินไป รอสักครู่แล้วลองใหม่'
  }
  if (status === 403 && !/[ก-๙]/.test(message || '')) {
    message = 'คุณไม่มีสิทธิ์ทำรายการนี้'
  }
  return message || 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'
}

// ข้อความ error รายช่อง (เฉพาะ 422) เช่น { title: 'กรุณากรอก...' }
export function fieldErrors(err) {
  if (err.response?.status !== 422) return {}
  return Object.fromEntries(
    Object.entries(err.response.data?.errors || {}).map(([key, list]) => [key, list[0]]),
  )
}

export default api
