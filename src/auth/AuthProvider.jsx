import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { TOKEN_KEY } from '../api'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // มี token เดิม ต้องรอเช็คกับเซิร์ฟเวอร์ก่อนว่ายังใช้ได้ไหม
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
      .get('/me')
      .then((res) => setUser(res.data))
      .catch((err) => {
        if (err.response?.status === 401) localStorage.removeItem(TOKEN_KEY)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback((token, nextUser) => {
    localStorage.setItem(TOKEN_KEY, token)
    setUser(nextUser)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // token หมดอายุหรือถูกลบแล้ว ถือว่าออกจากระบบอยู่ดี
    }
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])

  // แก้โปรไฟล์แล้วอัปเดตชื่อบนเมนูทันที
  const updateUser = useCallback((nextUser) => setUser(nextUser), [])

  const value = useMemo(
    () => ({ user, loading, login, logout, updateUser }),
    [user, loading, login, logout, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
