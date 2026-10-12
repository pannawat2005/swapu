import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../../api'
import { useApi } from '../../useApi'
import { baht } from '../../utils'

export default function AdminPricing() {
  return (
    <>
      <Packages />
      <Tiers />
    </>
  )
}

const EMPTY = { name: '', credits: '', price: '', sort: '0', is_active: true }

function Packages() {
  const { data, error, loading, reload } = useApi('/admin/packages')
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState(null) // id ที่กำลังแก้ (null = เพิ่มใหม่)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
    setErrors((c) => ({ ...c, [key]: '' }))
  }

  function edit(pkg) {
    setEditing(pkg.id)
    setForm({ name: pkg.name, credits: String(pkg.credits), price: String(pkg.price), sort: String(pkg.sort), is_active: pkg.is_active })
    setErrors({})
    setMessage('')
  }

  function reset() {
    setEditing(null)
    setForm(EMPTY)
    setErrors({})
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    const body = { name: form.name, credits: Number(form.credits), price: Number(form.price), sort: Number(form.sort || 0), is_active: form.is_active }
    try {
      if (editing) await api.put(`/admin/packages/${editing}`, body)
      else await api.post('/admin/packages', body)
      reset()
      reload()
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove(pkg) {
    if (!window.confirm(`ลบแพ็กเกจ "${pkg.name}" ใช่ไหม (ออเดอร์เก่าไม่กระทบ)`)) return
    try {
      await api.delete(`/admin/packages/${pkg.id}`)
      if (editing === pkg.id) reset()
      reload()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <section className="credit-section">
      <h2 className="stat-title">แพ็กเกจเครดิตที่ขาย</h2>
      <p className="card-meta">ราคาเริ่มต้นเป็นค่าสมมติ กรุณาปรับให้ตรงกับที่ต้องการขายจริง</p>
      {(error || message) && <p className="notice notice-error" role="alert">{message || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>ชื่อ</th><th>เครดิต</th><th>ราคา</th><th>ลำดับ</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>
            {(data || []).map((pkg) => (
              <tr key={pkg.id}>
                <td data-label="ชื่อ"><strong>{pkg.name}</strong></td>
                <td data-label="เครดิต">{pkg.credits}</td>
                <td data-label="ราคา">{baht(pkg.price)}</td>
                <td data-label="ลำดับ">{pkg.sort}</td>
                <td data-label="สถานะ"><span className={`badge ${pkg.is_active ? 'badge-ok' : 'badge-muted'}`}>{pkg.is_active ? 'เปิดขาย' : 'ปิด'}</span></td>
                <td className="cell-actions">
                  <button type="button" className="btn btn-outline" onClick={() => edit(pkg)}>แก้ไข</button>{' '}
                  <button type="button" className="btn btn-danger" onClick={() => remove(pkg)}>ลบ</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="form pkg-form" onSubmit={submit} noValidate>
        <p className="manage-title">{editing ? 'แก้ไขแพ็กเกจ' : 'เพิ่มแพ็กเกจ'}</p>
        <div className="form-row">
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-name">ชื่อ</label>
            <input id="pkg-name" className="field" maxLength={60} value={form.name} onChange={set('name')} />
            {errors.name && <p className="msg error" role="alert">{errors.name}</p>}
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-sort">ลำดับที่แสดง</label>
            <input id="pkg-sort" className="field" type="number" min="0" value={form.sort} onChange={set('sort')} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-credits">จำนวนเครดิต</label>
            <input id="pkg-credits" className="field" type="number" min="1" value={form.credits} onChange={set('credits')} />
            {errors.credits && <p className="msg error" role="alert">{errors.credits}</p>}
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-price">ราคา (บาท)</label>
            <input id="pkg-price" className="field" type="number" min="1" value={form.price} onChange={set('price')} />
            {errors.price && <p className="msg error" role="alert">{errors.price}</p>}
          </div>
        </div>
        <label className="check"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> เปิดขายแพ็กเกจนี้</label>
        <div className="report-actions">
          <button className="btn btn-primary" type="submit" disabled={busy}>{editing ? 'บันทึก' : 'เพิ่มแพ็กเกจ'}</button>
          {editing && <button className="btn btn-outline" type="button" onClick={reset}>ยกเลิกการแก้ไข</button>}
        </div>
      </form>
    </section>
  )
}

function Tiers() {
  const { data, error, loading, reload } = useApi('/admin/tiers')
  const [rows, setRows] = useState(null) // null = ยังไม่ได้แก้ ใช้ข้อมูลจากเซิร์ฟเวอร์
  const [message, setMessage] = useState({ text: '', kind: '' })
  const [busy, setBusy] = useState(false)

  const list = rows ?? (data || []).map((t) => ({ min_value: String(t.min_value), credits: String(t.credits) }))

  const change = (i, key) => (e) => {
    setRows(list.map((r, idx) => (idx === i ? { ...r, [key]: e.target.value } : r)))
    setMessage({ text: '', kind: '' })
  }
  const add = () => setRows([...list, { min_value: '', credits: '1' }])
  const remove = (i) => setRows(list.filter((_, idx) => idx !== i))

  async function save() {
    setBusy(true)
    setMessage({ text: '', kind: '' })
    try {
      await api.put('/admin/tiers', { tiers: list.map((r) => ({ min_value: Number(r.min_value), credits: Number(r.credits) })) })
      setRows(null)
      reload()
      setMessage({ text: 'บันทึกอัตราเครดิตแล้ว', kind: 'ok' })
    } catch (err) {
      const fields = fieldErrors(err)
      setMessage({ text: Object.values(fields)[0] || errorMessage(err), kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="credit-section">
      <h2 className="stat-title">อัตราเครดิตต่อประกาศ (ตามมูลค่าสินค้า)</h2>
      <p className="card-meta">
        มูลค่า = ราคาขาย (สินค้าเช่า = เงินมัดจำ ถ้าไม่มีใช้ค่าเช่า × 10 วัน) ต้องมีแถวที่เริ่มจาก 0 บาท เปลี่ยนแล้วมีผลกับการลงประกาศและต่ออายุหลังจากนี้ทันที
      </p>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      <ul className="tier-edit">
        {list.map((r, i) => (
          <li key={i}>
            <label>มูลค่าตั้งแต่ ฿ <input className="field field-sm" type="number" min="0" aria-label={`มูลค่าเริ่มต้นแถวที่ ${i + 1}`} value={r.min_value} onChange={change(i, 'min_value')} /></label>
            <label>ใช้ <input className="field field-sm" type="number" min="1" aria-label={`เครดิตแถวที่ ${i + 1}`} value={r.credits} onChange={change(i, 'credits')} /> เครดิต</label>
            <button type="button" className="btn btn-ghost" onClick={() => remove(i)} aria-label={`ลบแถวที่ ${i + 1}`}>ลบแถว</button>
          </li>
        ))}
      </ul>
      {message.text && <p className={`msg ${message.kind}`} role="status">{message.text}</p>}
      <div className="report-actions">
        <button type="button" className="btn btn-outline" onClick={add}>+ เพิ่มแถว</button>
        <button type="button" className="btn btn-primary" disabled={busy || rows === null} onClick={save}>บันทึกอัตรา</button>
        {rows !== null && <button type="button" className="btn btn-ghost" onClick={() => setRows(null)}>ยกเลิกการแก้</button>}
      </div>
    </section>
  )
}
