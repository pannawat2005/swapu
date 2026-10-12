import { useCallback, useEffect, useState } from 'react'

const KEY = 'swapu_theme' // 'light' | 'dark' | (ไม่มีค่า = ตามระบบของเครื่อง)

const systemTheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

export function currentTheme() {
  return localStorage.getItem(KEY) || systemTheme()
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#090d1e' : '#f2f4ff')
}

// สลับธีมสว่าง/มืด จำค่าที่เลือกไว้ และตามระบบของเครื่องถ้ายังไม่เคยเลือก
export function useTheme() {
  const [theme, setTheme] = useState(currentTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // ยังไม่เคยเลือกเอง: เปลี่ยนตามเมื่อระบบเครื่องสลับโหมด (เช่น ตั้งเวลากลางคืน)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if (!localStorage.getItem(KEY)) setTheme(systemTheme())
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem(KEY, next)
    setTheme(next)
  }, [theme])

  return { theme, toggle }
}
