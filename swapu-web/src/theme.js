// ============================================================================
// ไฟล์: swapu-web/src/theme.js
// หน้าที่: ระบบธีมโหมดมืด/สว่าง — จำค่าที่เลือกไว้ใน localStorage ถ้าไม่เคยเลือกจะตามการตั้งค่าของเครื่อง
// ใช้ที่หน้า: ทุกหน้า (ผ่านปุ่ม ThemeToggle.jsx)
// ============================================================================
import { useCallback, useEffect, useState } from 'react' // hook ของ React

const KEY = 'swapu_theme' // 'light' | 'dark' | (ไม่มีค่า = ตามระบบของเครื่อง)

// อ่านธีมของระบบเครื่อง (เครื่องตั้งโหมดมืดไว้ = 'dark')
const systemTheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

// ธีมที่ควรใช้ตอนนี้: ค่าที่ผู้ใช้เคยเลือก หรือธีมของเครื่อง
export function currentTheme() {
  return localStorage.getItem(KEY) || systemTheme()
}

// ใช้ธีมจริงกับหน้าเว็บ
export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme // ตั้ง <html data-theme="..."> ให้ CSS เปลี่ยนสีตาม
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#090d1e' : '#f2f4ff') // สีแถบเบราว์เซอร์บนมือถือ
}

// สลับธีมสว่าง/มืด จำค่าที่เลือกไว้ และตามระบบของเครื่องถ้ายังไม่เคยเลือก
export function useTheme() {
  const [theme, setTheme] = useState(currentTheme) // ธีมปัจจุบัน

  // ทุกครั้งที่ธีมเปลี่ยน ให้ใช้กับหน้าเว็บ
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // ยังไม่เคยเลือกเอง: เปลี่ยนตามเมื่อระบบเครื่องสลับโหมด (เช่น ตั้งเวลากลางคืน)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)') // ตัวเฝ้าดูการตั้งค่าของเครื่อง
    const onChange = () => {
      if (!localStorage.getItem(KEY)) setTheme(systemTheme()) // ยังไม่เคยเลือกเอง จึงเปลี่ยนตาม
    }
    media.addEventListener('change', onChange) // เริ่มเฝ้าดู
    return () => media.removeEventListener('change', onChange) // เลิกเฝ้าดู
  }, [])

  // ฟังก์ชันสลับธีม (ปุ่ม ThemeToggle เรียกใช้)
  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark' // ธีมถัดไป
    localStorage.setItem(KEY, next) // จำค่าที่เลือก
    setTheme(next) // เปลี่ยนธีม
  }, [theme])

  return { theme, toggle } // คืนธีมปัจจุบันและฟังก์ชันสลับ
}
