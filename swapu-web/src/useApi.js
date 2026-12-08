// ============================================================================
// ไฟล์: swapu-web/src/useApi.js
// หน้าที่: hook useApi(url) สำหรับ "ดึงข้อมูล" (GET) จากหลังบ้าน พร้อมสถานะ loading / error / reload
// ใช้ที่หน้า: แทบทุกหน้า เช่น หน้าแรก, ที่บันทึกไว้, การแจ้งเตือน, หน้าแอดมิน
// ============================================================================
import { useEffect, useState } from 'react' // hook ของ React
import api, { errorMessage } from './api' // ตัวยิง HTTP และตัวแปลง error เป็นข้อความไทย

// ดึงข้อมูล GET ตาม url (รวม query แล้ว) ส่ง url = null เพื่อข้าม
// loading คำนวณจากการเทียบ id ของคำขอ ไม่ต้อง setState ซ้ำใน effect
// keepPrevious: ระหว่างโหลดใหม่ ให้คงข้อมูลเดิมไว้ (เช่น ตัวเลขบนเมนู จะได้ไม่กะพริบเป็น 0)
export function useApi(url, { keepPrevious = false } = {}) {
  const [version, setVersion] = useState(0) // ตัวนับรอบ เพิ่มเมื่อสั่ง reload() เพื่อบังคับโหลดใหม่
  const [state, setState] = useState({ id: null, data: null, error: '', status: 0 }) // ผลลัพธ์ล่าสุด + id ของคำขอที่ได้ผลนี้
  const id = url ? `${version}:${url}` : null // รหัสคำขอปัจจุบัน (รอบ:url) — null = ไม่ต้องโหลด

  useEffect(() => {
    if (!id) return // url เป็น null: ข้าม
    let cancelled = false // ธงกันผลของคำขอเก่ามาทับคำขอใหม่
    api
      .get(url) // ยิง GET ไปหลังบ้าน
      .then((res) => {
        if (!cancelled) setState({ id, data: res.data, error: '', status: res.status }) // สำเร็จ: เก็บข้อมูล
      })
      .catch((err) => {
        if (!cancelled) {
          // ผิดพลาด: เก็บข้อความ error ภาษาไทยและรหัส HTTP
          setState({ id, data: null, error: errorMessage(err), status: err.response?.status || 0 })
        }
      })
    return () => {
      cancelled = true // url เปลี่ยน/ออกจากหน้า: ไม่สนผลของคำขอนี้แล้ว
    }
  }, [id, url]) // โหลดใหม่ทุกครั้งที่ id หรือ url เปลี่ยน

  const current = state.id === id // ผลที่เก็บไว้เป็นของคำขอปัจจุบันหรือไม่
  return {
    data: current || keepPrevious ? state.data : null, // ข้อมูล (หรือข้อมูลเก่าถ้า keepPrevious)
    error: current ? state.error : '', // ข้อความ error
    status: current ? state.status : 0, // รหัส HTTP เช่น 200, 403, 404
    loading: id !== null && !current, // กำลังโหลด = มีคำขอ แต่ยังไม่ได้ผลของคำขอนี้
    reload: () => setVersion((v) => v + 1), // ฟังก์ชันสั่งโหลดใหม่
  }
}
