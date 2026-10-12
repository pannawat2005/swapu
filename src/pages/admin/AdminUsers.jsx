import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import { useApi } from '../../useApi'
import { dateText } from '../../utils'

export default function AdminUsers() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const { data, error, loading, reload } = useApi(`/admin/users?${params.toString()}`)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')

  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  async function toggle(user) {
    const suspending = !user.suspended_at
    if (suspending && !window.confirm(`ระงับบัญชี ${user.name} (${user.email}) ใช่ไหม\nผู้ใช้จะถูกออกจากระบบทันทีและสินค้าจะถูกซ่อนจากตลาด`)) return
    setBusyId(user.id)
    setActionError('')
    try {
      await api.post(`/admin/users/${user.id}/${suspending ? 'suspend' : 'unsuspend'}`)
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const page = Number(params.get('page') || 1)
  const users = data?.data || []

  return (
    <>
      <form className="toolbar toolbar-admin" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() }) }}>
        <input className="field toolbar-search" type="search" placeholder="ค้นหาชื่อหรืออีเมล" aria-label="ค้นหาผู้ใช้" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field" aria-label="สถานะ" value={params.get('status') || ''} onChange={(e) => update({ status: e.target.value })}>
          <option value="">ทุกสถานะ</option>
          <option value="active">ใช้งานปกติ</option>
          <option value="suspended">ถูกระงับ</option>
          <option value="admin">แอดมิน</option>
        </select>
        <button className="btn btn-primary" type="submit">ค้นหา</button>
      </form>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && users.length === 0 && <div className="empty"><p className="empty-title">ไม่พบผู้ใช้</p></div>}

      {users.length > 0 && (
        <>
          <p className="result-count">ทั้งหมด {data.total.toLocaleString('th-TH')} คน</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>ชื่อ</th><th>อีเมล</th><th>ประกาศ</th><th>เช่า</th><th>สมัครเมื่อ</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td data-label="ชื่อ"><strong>{user.name}</strong></td>
                    <td data-label="อีเมล" className="cell-email">{user.email}</td>
                    <td data-label="ประกาศ">{user.products_count}</td>
                    <td data-label="เช่า">{user.rentals_count}</td>
                    <td data-label="สมัครเมื่อ">{dateText(user.created_at)}</td>
                    <td data-label="สถานะ">
                      {user.role === 'admin' && <span className="badge badge-rent">แอดมิน</span>}{' '}
                      {user.suspended_at
                        ? <span className="badge badge-danger">ถูกระงับ</span>
                        : <span className="badge badge-ok">ปกติ</span>}
                    </td>
                    <td className="cell-actions">
                      {user.role !== 'admin' && (
                        <button
                          type="button"
                          className={`btn ${user.suspended_at ? 'btn-outline' : 'btn-danger'}`}
                          disabled={busyId === user.id}
                          onClick={() => toggle(user)}
                        >
                          {user.suspended_at ? 'ยกเลิกระงับ' : 'ระงับ'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.last_page > 1 && (
            <nav className="pager" aria-label="เปลี่ยนหน้า">
              <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>ก่อนหน้า</button>
              <span>หน้า {data.current_page} / {data.last_page}</span>
              <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => update({ page: String(page + 1) })}>ถัดไป</button>
            </nav>
          )}
        </>
      )}
    </>
  )
}
