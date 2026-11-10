import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../api'
import { useApi } from '../useApi'
import { dateText, refreshSummary } from '../utils'

export default function NotificationsPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') || 1)
  const { data, error, loading, reload } = useApi(`/notifications?page=${page}`)
  const [actionError, setActionError] = useState('')
  const rows = data?.data || []
  const hasUnread = rows.some((n) => !n.read)

  async function open(n) {
    setActionError('')
    try {
      if (!n.read) {
        await api.post(`/notifications/${n.id}/read`)
        refreshSummary()
      }
    } catch (err) {
      setActionError(errorMessage(err))
      return
    }
    if (n.url) navigate(n.url)
    else reload()
  }

  async function readAll() {
    setActionError('')
    try {
      await api.post('/notifications/read-all')
      reload()
      refreshSummary()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1 className="page-title">การแจ้งเตือน</h1>
          <p className="page-sub">ความคืบหน้าการเช่า ออเดอร์เครดิต และเรื่องที่ต้องทำ เช่น ประกาศใกล้หมดอายุ</p>
        </div>
        <button type="button" className="btn btn-outline" disabled={!hasUnread} onClick={readAll}>อ่านทั้งหมดแล้ว</button>
      </div>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {data && rows.length === 0 && (
        <div className="empty empty-bell">
          <p className="empty-title">ยังไม่มีการแจ้งเตือน</p>
          <p>เมื่อมีคนขอเช่า ตอบรับ หรือมีเรื่องที่ต้องทำ จะแสดงที่นี่</p>
          <Link to="/" className="btn btn-primary">ไปที่ตลาด</Link>
        </div>
      )}

      <ul className="rows">
        {rows.map((n) => (
          <li key={n.id}>
            <button type="button" className={`notice-item${n.read ? '' : ' is-unread'}`} onClick={() => open(n)}>
              <span className="notice-dot" aria-hidden="true" />
              <span className="notice-text">
                <strong>{n.title}{!n.read && <span className="sr-only"> (ยังไม่ได้อ่าน)</span>}</strong>
                {n.body && <span className="notice-body">{n.body}</span>}
                <span className="card-meta">{dateText(n.created_at)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {data && data.last_page > 1 && (
        <nav className="pager" aria-label="เปลี่ยนหน้า">
          <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>ก่อนหน้า</button>
          <span>หน้า {data.current_page} / {data.last_page}</span>
          <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => setParams({ page: String(page + 1) })}>ถัดไป</button>
        </nav>
      )}
    </>
  )
}
