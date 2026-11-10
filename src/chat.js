import { useCallback, useEffect, useRef, useState } from 'react'
import api from './api'

// เริ่มแชท (หรือเปิดห้องเดิม) ของสินค้า คืน id ห้อง
export async function startChat(productId) {
  const { data } = await api.post(`/products/${productId}/conversations`)
  return data.data.id
}

// ดึงไฟล์แชท (ไฟล์ส่วนตัว ต้องแนบ token) แล้วแปลงเป็น URL ที่ใช้กับ <img> ได้
export function useBlobUrl(path) {
  const [state, setState] = useState({ path: null, url: null, failed: false })

  useEffect(() => {
    if (!path) return
    let cancelled = false
    let objectUrl = null
    api
      .get(path, { responseType: 'blob' })
      .then((res) => {
        objectUrl = URL.createObjectURL(res.data)
        if (cancelled) URL.revokeObjectURL(objectUrl)
        else setState({ path, url: objectUrl, failed: false })
      })
      .catch(() => {
        if (!cancelled) setState({ path, url: null, failed: true })
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  const ready = state.path === path
  return { url: ready ? state.url : null, failed: ready ? state.failed : false, loading: Boolean(path) && !ready }
}

const POLL_MS = 3000

// ข้อความในห้องแชท: โหลด 50 ข้อความล่าสุด แล้วดึงข้อความใหม่ทุก 3 วินาที (หยุดดึงตอนแท็บถูกซ่อน)
export function useChat(id) {
  const [messages, setMessages] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [otherReadId, setOtherReadId] = useState(0)
  const lastId = useRef(0)
  const firstId = useRef(0)

  useEffect(() => {
    lastId.current = messages.length ? messages[messages.length - 1].id : 0
    firstId.current = messages.length ? messages[0].id : 0
  }, [messages])

  // รวมข้อความใหม่เข้ากับของเดิม (id เดียวกันทับของเก่า เช่น สลิปที่เพิ่งยืนยัน)
  const merge = useCallback((incoming) => {
    if (!incoming.length) return
    setMessages((current) => {
      const byId = new Map(current.map((m) => [m.id, m]))
      let changed = false
      incoming.forEach((m) => {
        const old = byId.get(m.id)
        if (!old || JSON.stringify(old) !== JSON.stringify(m)) changed = true
        byId.set(m.id, m)
      })
      // ไม่มีอะไรเปลี่ยน (เช่น สลิปที่ยืนยันแล้วถูกส่งมาซ้ำทุกรอบดึง) ไม่ต้องวาดหน้าใหม่
      return changed ? [...byId.values()].sort((a, b) => a.id - b.id) : current
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get(`/conversations/${id}/messages`)
      .then((res) => {
        if (cancelled) return
        setMessages(res.data.data)
        setHasMore(res.data.has_more)
        setOtherReadId(res.data.other_read_id || 0)
        setLoaded(true)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.status === 403 ? 'คุณไม่ได้อยู่ในห้องแชทนี้' : 'โหลดข้อความไม่สำเร็จ')
          setLoaded(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const poll = useCallback(async () => {
    if (document.hidden) return
    try {
      const res = await api.get(`/conversations/${id}/messages`, { params: { after: lastId.current } })
      merge(res.data.data)
      setOtherReadId(res.data.other_read_id || 0)
    } catch {
      // เน็ตหลุดชั่วคราว รอบหน้าลองใหม่
    }
  }, [id, merge])

  useEffect(() => {
    if (!loaded) return
    const timer = setInterval(poll, POLL_MS)
    return () => clearInterval(timer)
  }, [loaded, poll])

  const loadOlder = useCallback(async () => {
    const res = await api.get(`/conversations/${id}/messages`, { params: { before: firstId.current } })
    merge(res.data.data)
    setHasMore(res.data.has_more)
  }, [id, merge])

  const send = useCallback(
    async ({ body, image, slip }) => {
      const form = new FormData()
      if (body) form.append('body', body)
      if (image) form.append('image', image)
      if (slip) form.append('slip', '1')
      const res = await api.post(`/conversations/${id}/messages`, form)
      merge([res.data])
      return res.data
    },
    [id, merge],
  )

  return { messages, hasMore, loaded, error, otherReadId, merge, poll, loadOlder, send }
}
