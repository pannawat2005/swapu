// ============================================================================
// ไฟล์: swapu-web/src/chat.js
// หน้าที่: ระบบแชทฝั่งหน้าเว็บ — startChat() เปิดห้องแชท, useBlobUrl() โหลดรูปส่วนตัว,
//         useChat() โหลด/ดึงข้อความใหม่ทุก 3 วินาที/ส่งข้อความ
// ใช้ที่หน้า: /products/:id (ปุ่มแชท), /chats/:id (ChatRoomPage), /admin/orders และ /credits (รูปสลิป)
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react' // hook ของ React
import api from './api' // ตัวยิง HTTP

// เริ่มแชท (หรือเปิดห้องเดิม) ของสินค้า คืน id ห้อง
export async function startChat(productId) {
  const { data } = await api.post(`/products/${productId}/conversations`) // POST /api/products/{id}/conversations
  return data.data.id // รหัสห้องแชท
}

// ดึงไฟล์แชท (ไฟล์ส่วนตัว ต้องแนบ token) แล้วแปลงเป็น URL ที่ใช้กับ <img> ได้
export function useBlobUrl(path) {
  const [state, setState] = useState({ path: null, url: null, failed: false }) // ผลการโหลด

  useEffect(() => {
    if (!path) return // ไม่มี path: ไม่ต้องโหลด
    let cancelled = false // ธงยกเลิก
    let objectUrl = null // URL ชั่วคราวที่สร้างขึ้น
    api
      .get(path, { responseType: 'blob' }) // ดาวน์โหลดไฟล์เป็น blob (แนบ token อัตโนมัติ)
      .then((res) => {
        objectUrl = URL.createObjectURL(res.data) // สร้าง URL ชั่วคราวจาก blob
        if (cancelled) URL.revokeObjectURL(objectUrl) // ถูกยกเลิกแล้ว: คืนหน่วยความจำ
        else setState({ path, url: objectUrl, failed: false }) // เก็บ URL
      })
      .catch(() => {
        if (!cancelled) setState({ path, url: null, failed: true }) // โหลดไม่สำเร็จ
      })
    return () => {
      cancelled = true // ยกเลิก
      if (objectUrl) URL.revokeObjectURL(objectUrl) // คืนหน่วยความจำ
    }
  }, [path])

  const ready = state.path === path // ผลตรงกับ path ปัจจุบันไหม
  return { url: ready ? state.url : null, failed: ready ? state.failed : false, loading: Boolean(path) && !ready }
}

const POLL_MS = 3000 // ดึงข้อความใหม่ทุก 3 วินาที

// ข้อความในห้องแชท: โหลด 50 ข้อความล่าสุด แล้วดึงข้อความใหม่ทุก 3 วินาที (หยุดดึงตอนแท็บถูกซ่อน)
export function useChat(id) {
  const [messages, setMessages] = useState([]) // ข้อความทั้งหมดที่โหลดแล้ว
  const [hasMore, setHasMore] = useState(false) // ยังมีข้อความเก่ากว่านี้ไหม
  const [loaded, setLoaded] = useState(false) // โหลดครั้งแรกเสร็จหรือยัง
  const [error, setError] = useState('') // error
  const [otherReadId, setOtherReadId] = useState(0) // id ข้อความล่าสุดที่อีกฝ่ายอ่านแล้ว (ไว้แสดง "อ่านแล้ว")
  const lastId = useRef(0) // id ข้อความล่าสุด (ไว้ดึงข้อความที่ใหม่กว่า)
  const firstId = useRef(0) // id ข้อความเก่าสุด (ไว้ดึงข้อความที่เก่ากว่า)

  // อัปเดต lastId / firstId ทุกครั้งที่ข้อความเปลี่ยน
  useEffect(() => {
    lastId.current = messages.length ? messages[messages.length - 1].id : 0
    firstId.current = messages.length ? messages[0].id : 0
  }, [messages])

  // รวมข้อความใหม่เข้ากับของเดิม (id เดียวกันทับของเก่า เช่น สลิปที่เพิ่งยืนยัน)
  const merge = useCallback((incoming) => {
    if (!incoming.length) return // ไม่มีข้อความใหม่
    setMessages((current) => {
      const byId = new Map(current.map((m) => [m.id, m])) // จัดข้อความเดิมเป็น Map ตาม id
      let changed = false // มีอะไรเปลี่ยนไหม
      incoming.forEach((m) => {
        const old = byId.get(m.id) // ข้อความเดิมที่ id เดียวกัน
        if (!old || JSON.stringify(old) !== JSON.stringify(m)) changed = true // ข้อความใหม่ หรือเนื้อหาเปลี่ยน
        byId.set(m.id, m) // ใส่/ทับ
      })
      // ไม่มีอะไรเปลี่ยน (เช่น สลิปที่ยืนยันแล้วถูกส่งมาซ้ำทุกรอบดึง) ไม่ต้องวาดหน้าใหม่
      return changed ? [...byId.values()].sort((a, b) => a.id - b.id) : current
    })
  }, [])

  // โหลดครั้งแรก (50 ข้อความล่าสุด)
  useEffect(() => {
    let cancelled = false
    api
      .get(`/conversations/${id}/messages`) // GET /api/conversations/{id}/messages
      .then((res) => {
        if (cancelled) return
        setMessages(res.data.data) // ข้อความ
        setHasMore(res.data.has_more) // มีเก่ากว่านี้ไหม
        setOtherReadId(res.data.other_read_id || 0) // อีกฝ่ายอ่านถึงไหน
        setLoaded(true) // โหลดเสร็จ
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.status === 403 ? 'คุณไม่ได้อยู่ในห้องแชทนี้' : 'โหลดข้อความไม่สำเร็จ') // 403 = ไม่ใช่สมาชิกห้อง
          setLoaded(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [id])

  // ดึงข้อความใหม่กว่า lastId
  const poll = useCallback(async () => {
    if (document.hidden) return // แท็บถูกซ่อน: ไม่ต้องดึง (ประหยัดเซิร์ฟเวอร์)
    try {
      const res = await api.get(`/conversations/${id}/messages`, { params: { after: lastId.current } }) // ?after=ID
      merge(res.data.data) // รวมข้อความใหม่
      setOtherReadId(res.data.other_read_id || 0) // อัปเดตสถานะอ่านแล้ว
    } catch {
      // เน็ตหลุดชั่วคราว รอบหน้าลองใหม่
    }
  }, [id, merge])

  // หลังโหลดครั้งแรกเสร็จ เริ่มดึงข้อความใหม่ทุก 3 วินาที
  useEffect(() => {
    if (!loaded) return
    const timer = setInterval(poll, POLL_MS)
    return () => clearInterval(timer) // ออกจากห้อง: หยุดดึง
  }, [loaded, poll])

  // โหลดข้อความเก่ากว่า firstId (ปุ่ม "โหลดข้อความก่อนหน้า")
  const loadOlder = useCallback(async () => {
    const res = await api.get(`/conversations/${id}/messages`, { params: { before: firstId.current } }) // ?before=ID
    merge(res.data.data)
    setHasMore(res.data.has_more)
  }, [id, merge])

  // ส่งข้อความ / รูป / สลิป
  const send = useCallback(
    async ({ body, image, slip }) => {
      const form = new FormData() // ใช้ FormData เพราะอาจมีไฟล์รูป
      if (body) form.append('body', body) // ข้อความ
      if (image) form.append('image', image) // ไฟล์รูป
      if (slip) form.append('slip', '1') // บอกว่าเป็นสลิปโอนเงิน
      const res = await api.post(`/conversations/${id}/messages`, form) // POST /api/conversations/{id}/messages
      merge([res.data]) // ใส่ข้อความที่ส่งลงรายการทันที
      return res.data
    },
    [id, merge],
  )

  return { messages, hasMore, loaded, error, otherReadId, merge, poll, loadOlder, send } // คืนทุกอย่างให้หน้าแชทใช้
}
