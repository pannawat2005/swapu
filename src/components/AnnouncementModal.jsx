// ============================================================================
// ไฟล์: swapu-web/src/components/AnnouncementModal.jsx
// หน้าที่: ป๊อปอัปโปสเตอร์/โปรโมชันที่เด้งขึ้นตอนเข้าเว็บ (แอดมินตั้งที่ /admin/announcements)
// ใช้ที่หน้า: ทุกหน้าในตลาด (วางไว้ใน Layout.jsx)
// API ที่ใช้: GET /api/announcements/active, POST /api/announcements/{id}/dismiss
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react' // hook ของ React
import { useNavigate } from 'react-router-dom' // สั่งเปลี่ยนหน้า
import api from '../api' // ตัวยิง HTTP
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import { useApi } from '../useApi' // hook ดึงข้อมูล

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])' // ตัวเลือก element ที่โฟกัสได้

// ป๊อปอัปโปสเตอร์/โปรโมชันตอนเข้าระบบ (แอดมินสร้างได้ที่ จัดการระบบ > โปรโมชัน)
// - ปิด: ไม่โชว์อีกในแท็บนี้จนกว่าจะเปิดใหม่ / ไม่ต้องแสดงอีก: จำที่เซิร์ฟเวอร์ ไม่เด้งซ้ำแม้ล็อกอินจากเครื่องอื่น
export default function AnnouncementModal() {
  const { user } = useAuth() // ผู้ใช้ปัจจุบัน
  const navigate = useNavigate() // ฟังก์ชันเปลี่ยนหน้า
  const { data } = useApi('/announcements/active') // ดึงประกาศที่กำลังแสดงอยู่
  const storageKey = `swapu_ann_closed_${user.id}` // ชื่อช่องเก็บรายการที่ปิดแล้วในแท็บนี้ (แยกตามผู้ใช้)
  const [closed, setClosed] = useState(() => JSON.parse(sessionStorage.getItem(storageKey) || '[]')) // id ประกาศที่ปิดแล้ว
  const dialogRef = useRef(null) // อ้างอิงกล่องป๊อปอัป

  const announcement = data?.data // ประกาศ (null = ไม่มี)
  const open = Boolean(announcement) && !closed.includes(announcement.id) // แสดงเมื่อมีประกาศและยังไม่เคยปิด

  // ปิด (เฉพาะแท็บนี้)
  const close = useCallback(() => {
    if (!announcement) return
    const next = [...closed, announcement.id] // เพิ่ม id ลงรายการที่ปิดแล้ว
    sessionStorage.setItem(storageKey, JSON.stringify(next)) // จำไว้ในแท็บ
    setClosed(next)
  }, [announcement, closed, storageKey])

  // "ไม่ต้องแสดงอีก" (จำที่เซิร์ฟเวอร์)
  const dismissForever = useCallback(async () => {
    try {
      await api.post(`/announcements/${announcement.id}/dismiss`) // บอกเซิร์ฟเวอร์ว่าไม่ต้องแสดงอีก
    } catch {
      // ส่งไม่สำเร็จก็ปิดในแท็บนี้ไปก่อน รอบหน้าจะถามใหม่
    }
    close() // ปิดป๊อปอัป
  }, [announcement, close])

  // กดปุ่ม CTA (เช่น "ดูเลย") ไปหน้าที่แอดมินตั้งไว้
  const go = useCallback(() => {
    const url = announcement.cta_url // ลิงก์ปลายทาง
    close() // ปิดป๊อปอัป
    navigate(url) // ไปหน้านั้น
  }, [announcement, close, navigate])

  // เปิดแล้ว: ล็อกการเลื่อนหน้าหลัง โฟกัสเข้าป๊อปอัป วนโฟกัสด้วย Tab ในกล่อง ปิดด้วย Esc และคืนโฟกัสให้ที่เดิมเมื่อปิด
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement // จำว่าโฟกัสอยู่ที่ไหนก่อนเปิด
    const scrollLock = document.body.style.overflow // จำค่าเดิม
    document.body.style.overflow = 'hidden' // ห้ามเลื่อนหน้าข้างหลัง
    dialogRef.current?.querySelector(FOCUSABLE)?.focus() // โฟกัสปุ่มแรกในป๊อปอัป

    // ฟังคีย์บอร์ด
    function onKey(e) {
      // Esc: ปิด
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return // สนใจแค่ Tab
      const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)] // element ที่โฟกัสได้ในกล่อง
      if (items.length === 0) return
      const first = items[0] // ตัวแรก
      const last = items[items.length - 1] // ตัวสุดท้าย
      if (e.shiftKey && document.activeElement === first) {
        // Shift+Tab ที่ตัวแรก: วนไปตัวสุดท้าย
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        // Tab ที่ตัวสุดท้าย: วนไปตัวแรก
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey) // เริ่มฟัง
    return () => {
      document.removeEventListener('keydown', onKey) // เลิกฟัง
      document.body.style.overflow = scrollLock // คืนการเลื่อนหน้า
      previous?.focus?.() // คืนโฟกัสที่เดิม
    }
  }, [open, close])

  if (!open) return null // ไม่ต้องแสดง

  return (
    // ฉากหลังมืด (คลิกที่ฉากหลังแล้วปิด)
    <div className="promo-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      {/* กล่องป๊อปอัป */}
      <div
        className="promo" // class CSS
        role="dialog" // เป็นหน้าต่างโต้ตอบ
        aria-modal="true" // บล็อกส่วนอื่นของหน้า
        aria-labelledby="promo-title" // ใช้หัวข้อเป็นชื่อ
        ref={dialogRef} // อ้างอิงกล่อง
      >
        {/* ปุ่มปิด × */}
        <button type="button" className="promo-x" aria-label="ปิด" onClick={close}>×</button>

        {/* รูปโปสเตอร์ (ถ้ามี) */}
        {announcement.image_url && (
          <img className="promo-img" src={announcement.image_url} alt="" />
        )}

        {/* เนื้อหา */}
        <div className="promo-body">
          {/* หัวข้อ */}
          <h2 id="promo-title" className="promo-title">{announcement.title}</h2>
          {/* ข้อความ (ถ้ามี) */}
          {announcement.body && <p className="promo-text">{announcement.body}</p>}

          {/* กลุ่มปุ่ม */}
          <div className="promo-actions">
            {/* ปุ่ม CTA (ถ้าแอดมินตั้งลิงก์ไว้) */}
            {announcement.cta_url && (
              <button type="button" className="btn btn-primary btn-block" onClick={go}>
                {announcement.cta_label || 'ดูเลย'}
              </button>
            )}
            {/* ปุ่มปิด */}
            <button type="button" className="btn btn-outline btn-block" onClick={close}>ปิด</button>
          </div>
          {/* ลิงก์ "ไม่ต้องแสดงอีก" */}
          <button type="button" className="link promo-never" onClick={dismissForever}>ไม่ต้องแสดงอีก</button>
        </div>
      </div>
    </div>
  )
}
