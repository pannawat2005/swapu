// ============================================================================
// ไฟล์: swapu-web/src/auth/AuthProvider.jsx
// หน้าที่: เก็บสถานะ "ใครล็อกอินอยู่" ของทั้งเว็บ, ตรวจ token เดิมตอนเปิดเว็บ, มีฟังก์ชัน login/logout
// ใช้ที่หน้า: ครอบทั้งแอป (ใน main.jsx)
// ============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react' // hook พื้นฐานของ React
import api, { TOKEN_KEY } from '../api' // api = ตัวยิง HTTP ไปหลังบ้าน, TOKEN_KEY = ชื่อช่องเก็บ token ใน localStorage
import { AuthContext } from './authContext' // Context ที่จะใส่ค่าลงไป

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null) // ข้อมูลผู้ใช้ที่ล็อกอิน (null = ยังไม่ล็อกอิน)
  // มี token เดิม ต้องรอเช็คกับเซิร์ฟเวอร์ก่อนว่ายังใช้ได้ไหม
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY))) // true = กำลังตรวจ token

  // ทำงานครั้งเดียวตอนเปิดเว็บ: ถ้ามี token ให้ถามเซิร์ฟเวอร์ว่าเป็นใคร
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return // ไม่มี token ก็ไม่ต้องทำอะไร
    api
      .get('/me') // เรียก GET /api/me เพื่อดึงข้อมูลผู้ใช้จาก token
      .then((res) => setUser(res.data)) // สำเร็จ: เก็บข้อมูลผู้ใช้
      .catch((err) => {
        if (err.response?.status === 401) localStorage.removeItem(TOKEN_KEY) // token ใช้ไม่ได้แล้ว: ลบทิ้ง
      })
      .finally(() => setLoading(false)) // ไม่ว่าผลเป็นอย่างไร เลิกสถานะกำลังโหลด
  }, [])

  // เรียกหลังล็อกอินสำเร็จ: เก็บ token และผู้ใช้
  const login = useCallback((token, nextUser) => {
    localStorage.setItem(TOKEN_KEY, token) // จำ token ไว้ในเบราว์เซอร์ (เปิดเว็บใหม่ก็ยังล็อกอินอยู่)
    setUser(nextUser) // ตั้งผู้ใช้ปัจจุบัน
  }, [])

  // ออกจากระบบ
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout') // แจ้งเซิร์ฟเวอร์ให้ยกเลิก token นี้
    } catch {
      // token หมดอายุหรือถูกลบแล้ว ถือว่าออกจากระบบอยู่ดี
    }
    localStorage.removeItem(TOKEN_KEY) // ลบ token ออกจากเบราว์เซอร์
    setUser(null) // ล้างผู้ใช้
  }, [])

  // แก้โปรไฟล์แล้วอัปเดตชื่อบนเมนูทันที
  const updateUser = useCallback((nextUser) => setUser(nextUser), [])

  // รวมค่าทั้งหมดเป็น object เดียว (useMemo กันไม่ให้หน้าอื่น re-render โดยไม่จำเป็น)
  const value = useMemo(
    () => ({ user, loading, login, logout, updateUser }),
    [user, loading, login, logout, updateUser],
  )

  // ส่งค่าให้ทุกหน้าที่อยู่ข้างใน
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
