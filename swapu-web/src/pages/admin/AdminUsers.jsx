// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminUsers.jsx
// หน้าที่: หน้าแอดมิน "ผู้ใช้" — ตารางผู้ใช้ ค้นหา/กรองสถานะ, ระงับ/ยกเลิกระงับบัญชี (ต้องใส่เหตุผล),
//         เพิ่ม/หักเครดิตให้ผู้ใช้ด้วยมือ
// URL: /admin/users
// API ที่ใช้: GET /api/admin/users, POST /api/admin/users/{id}/suspend|unsuspend, POST /api/admin/users/{id}/credits
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { useSearchParams } from 'react-router-dom' // อ่าน/เขียน query ใน URL
import api, { errorMessage, fieldErrors } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import Badge from '../../components/Badge' // ป้ายสถานะ
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import { dateText, shortThaiDate } from '../../utils' // จัดรูปแบบวันที่

export default function AdminUsers() {
  const [params, setParams] = useSearchParams() // ตัวกรองใน URL
  const [q, setQ] = useState(params.get('q') || '') // ค่าช่องค้นหา
  const { data, error, loading, reload } = useApi(`/admin/users?${params.toString()}`) // ดึงผู้ใช้ตามตัวกรอง
  const [busyId, setBusyId] = useState(null) // id ผู้ใช้ที่กำลังทำรายการ
  const [actionError, setActionError] = useState('') // error
  const [adjusting, setAdjusting] = useState(null) // { id, amount, note } ผู้ใช้ที่กำลังปรับเครดิต
  const [creditError, setCreditError] = useState('') // error ของฟอร์มปรับเครดิต แสดงใต้ฟอร์มในแถวนั้น
  const toast = useToast() // toast
  const confirm = useConfirm() // กล่องยืนยัน

  // เปิดฟอร์มปรับเครดิตของผู้ใช้
  function openCredits(user) {
    setAdjusting({ id: user.id, amount: '', note: '' })
    setCreditError('')
  }

  // บันทึกการปรับเครดิต
  async function saveCredits(e) {
    e.preventDefault() // ไม่ให้ฟอร์มโหลดหน้าใหม่
    const user = users.find((u) => u.id === adjusting.id) // ผู้ใช้ที่ปรับ
    setBusyId(adjusting.id)
    setCreditError('')
    try {
      const amount = Number(adjusting.amount) // จำนวน (+ เพิ่ม / - หัก)
      await api.post(`/admin/users/${adjusting.id}/credits`, { amount, note: adjusting.note }) // ส่งไปหลังบ้าน
      setAdjusting(null) // ปิดฟอร์ม
      reload() // โหลดตารางใหม่
      toast(`${amount > 0 ? 'เพิ่ม' : 'หัก'} ${Math.abs(amount).toLocaleString('th-TH')} เครดิต ให้ ${user?.name ?? 'ผู้ใช้'} แล้ว`) // แจ้งผล
    } catch (err) {
      setCreditError(Object.values(fieldErrors(err))[0] || errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  // เปลี่ยนตัวกรองใน URL
  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page') // เปลี่ยนตัวกรอง = กลับหน้า 1
    setParams(next)
  }

  // ระงับ / ยกเลิกระงับบัญชี
  async function toggle(user) {
    const suspending = !user.suspended_at // true = กำลังจะระงับ
    const res = suspending
      ? await confirm({
          title: 'ระงับบัญชีนี้?', // หัวข้อ
          message: `${user.name} (${user.email})\nผู้ใช้จะถูกออกจากระบบทันที และประกาศทั้งหมดจะถูกซ่อนจากตลาด`, // คำอธิบาย
          confirmLabel: 'ระงับบัญชี', // ปุ่ม
          danger: true, // สีแดง
          reason: { label: 'เหตุผลที่ระงับ', placeholder: 'เช่น โกงผู้ซื้อ / โพสต์สแปมซ้ำหลายครั้ง', hint: 'ผู้ใช้จะเห็นข้อความนี้ในแจ้งเตือน' }, // ช่องเหตุผล
        })
      : await confirm({
          title: 'ยกเลิกการระงับ?', // หัวข้อ
          message: `${user.name} จะเข้าสู่ระบบและประกาศจะกลับมาแสดงในตลาดได้อีกครั้ง`, // คำอธิบาย
          confirmLabel: 'ยกเลิกระงับ', // ปุ่ม
        })
    if (!res) return // ยกเลิก
    setBusyId(user.id)
    setActionError('')
    try {
      await api.post(`/admin/users/${user.id}/${suspending ? 'suspend' : 'unsuspend'}`, suspending ? { reason: res.reason } : {}) // ส่งคำสั่ง
      reload() // โหลดใหม่
      toast(suspending ? `ระงับบัญชี ${user.name} แล้ว` : `ยกเลิกระงับ ${user.name} แล้ว`) // แจ้งผล
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน
  const users = data?.data || [] // รายการผู้ใช้

  return (
    <>
      {/* แถบค้นหา/กรอง */}
      <form className="toolbar toolbar-admin" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() }) }}>
        {/* ช่องค้นหา */}
        <input className="field toolbar-search" type="search" placeholder="ค้นหาชื่อหรืออีเมล" aria-label="ค้นหาผู้ใช้" value={q} onChange={(e) => setQ(e.target.value)} />
        {/* กรองสถานะ */}
        <select className="field" aria-label="สถานะ" value={params.get('status') || ''} onChange={(e) => update({ status: e.target.value })}>
          <option value="">ทุกสถานะ</option>
          <option value="active">ใช้งานปกติ</option>
          <option value="suspended">ถูกระงับ</option>
          <option value="admin">แอดมิน</option>
        </select>
        {/* ปุ่มค้นหา */}
        <button className="btn btn-primary" type="submit">ค้นหา</button>
        {/* ปุ่มล้างตัวกรอง */}
        {[...params.keys()].some((k) => k !== 'page') && (
          <button className="btn btn-ghost" type="button" onClick={() => { setQ(''); setParams(new URLSearchParams()) }}>ล้างตัวกรอง</button>
        )}
      </form>

      {/* error */}
      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {/* ไม่พบ */}
      {data && users.length === 0 && <div className="empty empty-users"><p className="empty-title">ไม่พบผู้ใช้</p><p>ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะ</p></div>}

      {/* มีข้อมูล: ตาราง */}
      {users.length > 0 && (
        <>
          {/* จำนวนทั้งหมด */}
          <p className="result-count">ทั้งหมด {data.total.toLocaleString('th-TH')} คน</p>
          <div className="table-wrap">
            <table className="table table-admin">
              {/* หัวตาราง */}
              <thead>
                <tr><th>ชื่อ</th><th className="col-email">อีเมล</th><th>ประกาศ</th><th>เช่า</th><th>เครดิต</th><th>สมัครเมื่อ</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr>
              </thead>
              <tbody>
                {/* วนแสดงทีละแถว */}
                {users.map((user) => (
                  <tr key={user.id}>
                    {/* ชื่อ */}
                    <td data-label="ชื่อ">
                      <div className="cell-stack">
                        <strong className="cell-clip" title={user.name}>{user.name}</strong>
                        {/* จอแคบซ่อนคอลัมน์อีเมล แล้วแสดงใต้ชื่อแทน */}
                        <span className="cell-clip card-meta email-under" title={user.email}>{user.email}</span>
                      </div>
                    </td>
                    {/* อีเมล */}
                    <td data-label="อีเมล" className="cell-email col-email"><span className="cell-clip" title={user.email}>{user.email}</span></td>
                    {/* จำนวนประกาศ */}
                    <td data-label="ประกาศ">{user.products_count}</td>
                    {/* จำนวนการเช่า */}
                    <td data-label="เช่า">{user.rentals_count}</td>
                    {/* เครดิต (แอดมินไม่มี) */}
                    <td data-label="เครดิต">{user.role === 'admin' ? '—' : user.credits}</td>
                    {/* วันที่สมัคร */}
                    <td data-label="สมัครเมื่อ" className="cell-date" title={dateText(user.created_at)}>{shortThaiDate(user.created_at)}</td>
                    {/* สถานะ: แอดมิน / ถูกระงับ / ปกติ + เหตุผล */}
                    <td data-label="สถานะ">
                      {user.role === 'admin' && <Badge tone="info">แอดมิน</Badge>}{' '}
                      {user.suspended_at
                        ? <Badge tone="danger">ถูกระงับ</Badge>
                        : <Badge tone="success">ปกติ</Badge>}
                      {user.suspended_reason && <span className="cell-reason" title={user.suspended_reason}>เหตุผล: {user.suspended_reason}</span>}
                    </td>
                    {/* ปุ่มจัดการ (ไม่แสดงกับแอดมิน) */}
                    <td className="cell-actions">
                      {user.role !== 'admin' && (
                        <button type="button" className="btn btn-outline" onClick={() => openCredits(user)}>เครดิต</button>
                      )}{' '}
                      {user.role !== 'admin' && (
                        <button
                          type="button" // ไม่ใช่ submit
                          className={`btn ${user.suspended_at ? 'btn-outline' : 'btn-danger'}`} // ระงับ = สีแดง
                          disabled={busyId === user.id} // กำลังทำรายการ
                          onClick={() => toggle(user)} // กดแล้วระงับ/ยกเลิก
                        >
                          {user.suspended_at ? 'ยกเลิกระงับ' : 'ระงับ'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {/* แถวฟอร์มปรับเครดิต (แสดงเมื่อกดปุ่มเครดิต) */}
                {adjusting && (
                  <tr className="credit-adjust-row">
                    <td colSpan={8}>
                      <form className="inline-form" onSubmit={saveCredits} noValidate>
                        {/* ชื่อผู้ใช้ที่ปรับ */}
                        <strong>ปรับเครดิตให้ {users.find((u) => u.id === adjusting.id)?.name}</strong>
                        {/* จำนวน (+/-) */}
                        <input className="field field-sm" type="number" aria-label="จำนวนเครดิต (ติดลบ = หัก)" placeholder="+20 หรือ -5" value={adjusting.amount} onChange={(e) => setAdjusting({ ...adjusting, amount: e.target.value })} />
                        {/* เหตุผล */}
                        <input className="field" aria-label="เหตุผล" maxLength={200} placeholder="เหตุผล (บันทึกในประวัติ)" value={adjusting.note} onChange={(e) => setAdjusting({ ...adjusting, note: e.target.value })} />
                        {/* บันทึก */}
                        <button className="btn btn-primary" type="submit" disabled={busyId === adjusting.id}>บันทึก</button>
                        {/* ยกเลิก */}
                        <button className="btn btn-outline" type="button" onClick={() => { setAdjusting(null); setCreditError('') }}>ยกเลิก</button>
                      </form>
                      {/* error ของฟอร์ม */}
                      {creditError && <p className="row-error" role="alert">{creditError}</p>}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* ตัวเปลี่ยนหน้า */}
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
