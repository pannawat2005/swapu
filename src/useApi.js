import { useEffect, useState } from 'react'
import api, { errorMessage } from './api'

// ดึงข้อมูล GET ตาม url (รวม query แล้ว) ส่ง url = null เพื่อข้าม
// loading คำนวณจากการเทียบ id ของคำขอ ไม่ต้อง setState ซ้ำใน effect
// keepPrevious: ระหว่างโหลดใหม่ ให้คงข้อมูลเดิมไว้ (เช่น ตัวเลขบนเมนู จะได้ไม่กะพริบเป็น 0)
export function useApi(url, { keepPrevious = false } = {}) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ id: null, data: null, error: '', status: 0 })
  const id = url ? `${version}:${url}` : null

  useEffect(() => {
    if (!id) return
    let cancelled = false
    api
      .get(url)
      .then((res) => {
        if (!cancelled) setState({ id, data: res.data, error: '', status: res.status })
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ id, data: null, error: errorMessage(err), status: err.response?.status || 0 })
        }
      })
    return () => {
      cancelled = true
    }
  }, [id, url])

  const current = state.id === id
  return {
    data: current || keepPrevious ? state.data : null,
    error: current ? state.error : '',
    status: current ? state.status : 0,
    loading: id !== null && !current,
    reload: () => setVersion((v) => v + 1),
  }
}
