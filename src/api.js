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
  return message || 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'
}

export default api