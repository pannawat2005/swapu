// ============================================================================
// ไฟล์: swapu-web/src/auth/authContext.js
// หน้าที่: สร้าง "กล่องข้อมูลกลาง" (Context) ของการล็อกอิน และ hook useAuth() ให้หน้าต่างๆ เรียกใช้
// ใช้ที่หน้า: ทุกหน้าที่ต้องรู้ว่าใครล็อกอิน (ตัวเก็บค่าจริงอยู่ที่ AuthProvider.jsx)
// ============================================================================
import { createContext, useContext } from 'react' // เครื่องมือสร้าง/อ่าน Context ของ React

export const AuthContext = createContext(null) // สร้าง Context เปล่า (ค่าเริ่มต้น null = ยังไม่มี Provider)

// hook ที่ทุกหน้าใช้: const { user, login, logout } = useAuth()
export function useAuth() {
  const value = useContext(AuthContext) // อ่านค่าจาก AuthProvider ที่ครอบอยู่
  if (!value) throw new Error('useAuth ต้องใช้ภายใน AuthProvider') // ถ้าลืมครอบ Provider ให้แจ้ง error ชัดๆ
  return value // คืน { user, loading, login, logout, updateUser }
}
