import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api'
import { useApi } from '../../useApi'
import { dateText, shortThaiDate } from '../../utils'

export default function AdminUsers() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const { data, error, loading, reload } = useApi(`/admin/users?${params.toString()}`)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [adjusting, setAdjusting] = useState(null) // { id, amount, note } ผู้ใช้ที่กำลังปรับเครดิต

  async function saveCredits(e) {
    e.preventDefault()
    setBusyId(adjusting.id)
    setActionError('')
    try {
      await api.post(`/admin/users/${adjusting.id}/credits`, { amount: Number(adjusting.amount), note: adjusting.note })
      setAdjusting(null)
      reload()
    } catch (err) {
      setActionError(Object.values(fieldErrors(err))[0] || errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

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
        {[...params.keys()].some((k) => k !== 'page') && (
          <button className="btn btn-ghost" type="button" onClick={() => { setQ(''); setParams(new URLSearchParams()) }}>ล้างตัวกรอง</button>
        )}
      </form>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && users.length === 0 && <div className="empty empty-users"><p className="empty-title">ไม่พบผู้ใช้</p><p>ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะ</p></div>}

      {users.length > 0 && (
        <>
          <p className="result-count">ทั้งหมด {data.total.toLocaleString('th-TH')} คน</p>
          <div className="table-wrap">
            <table className="table table-admin">
              <thead>
                <tr><th>ชื่อ</th><th className="col-email">อีเมล</th><th>ประกาศ</th><th>เช่า</th><th>เครดิต</th><th>สมัครเมื่อ</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td data-label="ชื่อ">
                      <div className="cell-stack">
                        <strong className="cell-clip" title={user.name}>{user.name}</strong>
                        {/* จอแคบซ่อนคอลัมน์อีเมล แล้วแสดงใต้ชื่อแทน */}
                        <span className="cell-clip card-meta email-under" title={user.email}>{user.email}</span>
                      </div>
                    </td>
                    <td data-label="อีเมล" className="cell-email col-email"><span className="cell-clip" title={user.email}>{user.email}</span></td>
                    <td data-label="ประกาศ">{user.products_count}</td>
                    <td data-label="เช่า">{user.rentals_count}</td>
                    <td data-label="เครดิต">{user.role === 'admin' ? '—' : user.credits}</td>
                    <td data-label="สมัครเมื่อ" className="cell-date" title={dateText(user.created_at)}>{shortThaiDate(user.created_at)}</td>
                    <td data-label="สถานะ">
                      {user.role === 'admin' && <span className="badge badge-warn">แอดมิน</span>}{' '}
                      {user.suspended_at
                        ? <span className="badge badge-danger">ถูกระงับ</span>
                        : <span className="badge badge-ok">ปกติ</span>}
                    </td>
                    <td className="cell-actions">
                      {user.role !== 'admin' && (
                        <button type="button" className="btn btn-outline" onClick={() => setAdjusting({ id: user.id, amount: '', note: '' })}>เครดิต</button>
                      )}{' '}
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
                {adjusting && (
                  <tr className="credit-adjust-row">
                    <td colSpan={8}>
                      <form className="inline-form" onSubmit={saveCredits} noValidate>
                        <strong>ปรับเครดิตให้ {users.find((u) => u.id === adjusting.id)?.name}</strong>
                        <input className="field field-sm" type="number" aria-label="จำนวนเครดิต (ติดลบ = หัก)" placeholder="+20 หรือ -5" value={adjusting.amount} onChange={(e) => setAdjusting({ ...adjusting, amount: e.target.value })} />
                        <input className="field" aria-label="เหตุผล" maxLength={200} placeholder="เหตุผล (บันทึกในประวัติ)" value={adjusting.note} onChange={(e) => setAdjusting({ ...adjusting, note: e.target.value })} />
                        <button className="btn btn-primary" type="submit" disabled={busyId === adjusting.id}>บันทึก</button>
                        <button className="btn btn-outline" type="button" onClick={() => setAdjusting(null)}>ยกเลิก</button>
                      </form>
                    </td>
                  </tr>
                )}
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
