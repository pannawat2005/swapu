import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../auth/authContext'
import { useApi } from '../useApi'

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

// ป๊อปอัปโปสเตอร์/โปรโมชันตอนเข้าระบบ (แอดมินสร้างได้ที่ จัดการระบบ > โปรโมชัน)
// - ปิด: ไม่โชว์อีกในแท็บนี้จนกว่าจะเปิดใหม่ / ไม่ต้องแสดงอีก: จำที่เซิร์ฟเวอร์ ไม่เด้งซ้ำแม้ล็อกอินจากเครื่องอื่น
export default function AnnouncementModal() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data } = useApi('/announcements/active')
  const storageKey = `swapu_ann_closed_${user.id}`
  const [closed, setClosed] = useState(() => JSON.parse(sessionStorage.getItem(storageKey) || '[]'))
  const dialogRef = useRef(null)

  const announcement = data?.data
  const open = Boolean(announcement) && !closed.includes(announcement.id)

  const close = useCallback(() => {
    if (!announcement) return
    const next = [...closed, announcement.id]
    sessionStorage.setItem(storageKey, JSON.stringify(next))
    setClosed(next)
  }, [announcement, closed, storageKey])

  const dismissForever = useCallback(async () => {
    try {
      await api.post(`/announcements/${announcement.id}/dismiss`)
    } catch {
      // ส่งไม่สำเร็จก็ปิดในแท็บนี้ไปก่อน รอบหน้าจะถามใหม่
    }
    close()
  }, [announcement, close])

  const go = useCallback(() => {
    const url = announcement.cta_url
    close()
    navigate(url)
  }, [announcement, close, navigate])

  // เปิดแล้ว: ล็อกการเลื่อนหน้าหลัง โฟกัสเข้าป๊อปอัป วนโฟกัสด้วย Tab ในกล่อง ปิดด้วย Esc และคืนโฟกัสให้ที่เดิมเมื่อปิด
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const scrollLock = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.querySelector(FOCUSABLE)?.focus()

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)]
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = scrollLock
      previous?.focus?.()
    }
  }, [open, close])

  if (!open) return null

  return (
    <div className="promo-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div
        className="promo"
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-title"
        ref={dialogRef}
      >
        <button type="button" className="promo-x" aria-label="ปิด" onClick={close}>×</button>

        {announcement.image_url && (
          <img className="promo-img" src={announcement.image_url} alt="" />
        )}

        <div className="promo-body">
          <h2 id="promo-title" className="promo-title">{announcement.title}</h2>
          {announcement.body && <p className="promo-text">{announcement.body}</p>}

          <div className="promo-actions">
            {announcement.cta_url && (
              <button type="button" className="btn btn-primary btn-block" onClick={go}>
                {announcement.cta_label || 'ดูเลย'}
              </button>
            )}
            <button type="button" className="btn btn-outline btn-block" onClick={close}>ปิด</button>
          </div>
          <button type="button" className="link promo-never" onClick={dismissForever}>ไม่ต้องแสดงอีก</button>
        </div>
      </div>
    </div>
  )
}
