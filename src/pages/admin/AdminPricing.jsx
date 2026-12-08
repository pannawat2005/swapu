// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminPricing.jsx
// หน้าที่: หน้าแอดมิน "ราคา/แพ็กเกจ" มี 2 ส่วน
//         - Packages: แพ็กเกจเครดิตที่ขาย (เพิ่ม/แก้ไข/ลบ/เปิด-ปิดขาย)
//         - Tiers: อัตราเครดิตที่ใช้ลงประกาศ ตามมูลค่าสินค้า (เพิ่ม/ลบแถว แล้วบันทึกทั้งชุด)
//         - DepositTiers: ช่วงเงินมัดจำของของให้เช่า (% ของมูลค่าสินค้า) ตามขั้นมูลค่า
// URL: /admin/pricing
// API ที่ใช้: GET/POST /api/admin/packages, PUT/DELETE /api/admin/packages/{id}, GET/PUT /api/admin/tiers
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import api, { errorMessage, fieldErrors } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import Badge from '../../components/Badge' // ป้ายสถานะ
import MoreMenu from '../../components/MoreMenu' // เมนู ⋯
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import { baht } from '../../utils' // จัดรูปแบบเงิน

// หน้าหลัก: แสดงทั้งสองส่วน
export default function AdminPricing() {
  return (
    <>
      {/* ส่วนแพ็กเกจเครดิต */}
      <Packages />
      {/* ส่วนอัตราเครดิตต่อประกาศ */}
      <Tiers />
      {/* ส่วนช่วงเงินมัดจำของของให้เช่า */}
      <DepositTiers />
    </>
  )
}

const EMPTY = { name: '', credits: '', price: '', sort: '0', is_active: true } // ค่าเริ่มต้นของฟอร์มแพ็กเกจ

// ---------- ส่วนแพ็กเกจเครดิต ----------
function Packages() {
  const { data, error, loading, reload } = useApi('/admin/packages') // ดึงแพ็กเกจทั้งหมด
  const [form, setForm] = useState(EMPTY) // ค่าในฟอร์ม
  const [editing, setEditing] = useState(null) // id ที่กำลังแก้ (null = เพิ่มใหม่)
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState('') // error ทั่วไป
  const [busy, setBusy] = useState(false) // กำลังบันทึก
  const toast = useToast() // toast
  const confirm = useConfirm() // กล่องยืนยัน

  // ตัวสร้างฟังก์ชัน onChange ของแต่ละช่อง: set('name') -> อัปเดต form.name
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })) // checkbox ใช้ checked
    setErrors((c) => ({ ...c, [key]: '' })) // ล้าง error ของช่องนั้น
  }

  // กดแก้ไข: เอาข้อมูลแพ็กเกจใส่ฟอร์ม
  function edit(pkg) {
    setEditing(pkg.id)
    setForm({ name: pkg.name, credits: String(pkg.credits), price: String(pkg.price), sort: String(pkg.sort), is_active: pkg.is_active })
    setErrors({})
    setMessage('')
  }

  // ล้างฟอร์ม กลับเป็นโหมดเพิ่มใหม่
  function reset() {
    setEditing(null)
    setForm(EMPTY)
    setErrors({})
    setMessage('')
  }

  // บันทึก (เพิ่มใหม่ หรือแก้ไข)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    const body = { name: form.name, credits: Number(form.credits), price: Number(form.price), sort: Number(form.sort || 0), is_active: form.is_active } // แปลงเป็นตัวเลข
    try {
      if (editing) await api.put(`/admin/packages/${editing}`, body) // แก้ไข
      else await api.post('/admin/packages', body) // เพิ่มใหม่
      toast(editing ? `บันทึกแพ็กเกจ "${body.name}" แล้ว` : `เพิ่มแพ็กเกจ "${body.name}" แล้ว`) // แจ้งผล
      reset() // ล้างฟอร์ม
      reload() // โหลดตารางใหม่
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // ลบแพ็กเกจ
  async function remove(pkg) {
    const ok = await confirm({
      title: 'ลบแพ็กเกจนี้?', // หัวข้อ
      message: `"${pkg.name}" จะหายจากหน้าเติมเครดิต ออเดอร์เก่าที่ซื้อแพ็กนี้ไปแล้วไม่กระทบ`, // คำอธิบาย
      confirmLabel: 'ลบแพ็กเกจ', // ปุ่ม
      danger: true, // สีแดง
    })
    if (!ok) return // ยกเลิก
    try {
      await api.delete(`/admin/packages/${pkg.id}`) // ลบ
      if (editing === pkg.id) reset() // ถ้ากำลังแก้ตัวที่ลบ ล้างฟอร์ม
      reload()
      toast(`ลบแพ็กเกจ "${pkg.name}" แล้ว`)
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <section className="credit-section">
      {/* หัวข้อส่วน */}
      <h2 className="stat-title">แพ็กเกจเครดิตที่ขาย</h2>
      {/* error */}
      {(error || message) && <p className="notice notice-error" role="alert">{message || error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* ตารางแพ็กเกจ */}
      <div className="table-wrap">
        <table className="table">
          {/* หัวตาราง */}
          <thead><tr><th>ชื่อ</th><th>เครดิต</th><th>ราคา</th><th>ลำดับ</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>
            {/* วนแสดงทีละแพ็กเกจ */}
            {(data || []).map((pkg) => (
              <tr key={pkg.id}>
                <td data-label="ชื่อ"><strong>{pkg.name}</strong></td>
                <td data-label="เครดิต">{pkg.credits}</td>
                <td data-label="ราคา">{baht(pkg.price)}</td>
                <td data-label="ลำดับ">{pkg.sort}</td>
                <td data-label="สถานะ"><Badge tone={pkg.is_active ? 'success' : 'neutral'}>{pkg.is_active ? 'เปิดขาย' : 'ปิด'}</Badge></td>
                {/* ปุ่มแก้ไข + เมนูลบ */}
                <td className="cell-actions">
                  <button type="button" className="btn btn-outline" onClick={() => edit(pkg)}>แก้ไข</button>{' '}
                  <MoreMenu label={`ตัวเลือกของแพ็กเกจ ${pkg.name}`} items={[{ label: 'ลบแพ็กเกจ…', danger: true, onSelect: () => remove(pkg) }]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ฟอร์มเพิ่ม/แก้ไขแพ็กเกจ */}
      <form className="form pkg-form" onSubmit={submit} noValidate>
        {/* หัวข้อฟอร์ม */}
        <p className="manage-title">{editing ? 'แก้ไขแพ็กเกจ' : 'เพิ่มแพ็กเกจ'}</p>
        <div className="form-row">
          {/* ช่องชื่อ */}
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-name">ชื่อ</label>
            <input id="pkg-name" className="field" maxLength={60} value={form.name} onChange={set('name')} />
            {errors.name && <p className="msg error" role="alert">{errors.name}</p>}
          </div>
          {/* ช่องลำดับการแสดง */}
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-sort">ลำดับที่แสดง</label>
            <input id="pkg-sort" className="field" type="number" min="0" value={form.sort} onChange={set('sort')} />
          </div>
        </div>
        <div className="form-row">
          {/* ช่องจำนวนเครดิต */}
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-credits">จำนวนเครดิต</label>
            <input id="pkg-credits" className="field" type="number" min="1" value={form.credits} onChange={set('credits')} />
            {errors.credits && <p className="msg error" role="alert">{errors.credits}</p>}
          </div>
          {/* ช่องราคา */}
          <div className="form-field">
            <label className="field-label" htmlFor="pkg-price">ราคา (บาท)</label>
            <input id="pkg-price" className="field" type="number" min="1" value={form.price} onChange={set('price')} />
            {errors.price && <p className="msg error" role="alert">{errors.price}</p>}
          </div>
        </div>
        {/* ติ๊กเปิดขาย */}
        <label className="check"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> เปิดขายแพ็กเกจนี้</label>
        {/* ปุ่ม */}
        <div className="report-actions">
          <button className="btn btn-primary" type="submit" disabled={busy}>{editing ? 'บันทึก' : 'เพิ่มแพ็กเกจ'}</button>
          {editing && <button className="btn btn-outline" type="button" onClick={reset}>ยกเลิกการแก้ไข</button>}
        </div>
      </form>
    </section>
  )
}

// ---------- ส่วนอัตราเครดิตต่อประกาศ ----------
function Tiers() {
  const { data, error, loading, reload } = useApi('/admin/tiers') // ดึงอัตราปัจจุบัน
  const [rows, setRows] = useState(null) // null = ยังไม่ได้แก้ ใช้ข้อมูลจากเซิร์ฟเวอร์
  const [message, setMessage] = useState({ text: '', kind: '' }) // ข้อความผล
  const [busy, setBusy] = useState(false) // กำลังบันทึก
  const toast = useToast() // toast

  const list = rows ?? (data || []).map((t) => ({ min_value: String(t.min_value), credits: String(t.credits) })) // แถวที่แสดง (ที่แก้อยู่ หรือจากเซิร์ฟเวอร์)

  // แก้ค่าในแถว i ช่อง key
  const change = (i, key) => (e) => {
    setRows(list.map((r, idx) => (idx === i ? { ...r, [key]: e.target.value } : r)))
    setMessage({ text: '', kind: '' })
  }
  const add = () => setRows([...list, { min_value: '', credits: '1' }]) // เพิ่มแถวใหม่
  const remove = (i) => setRows(list.filter((_, idx) => idx !== i)) // ลบแถว i
  // ยกเลิกการแก้: กลับไปใช้ค่าจากเซิร์ฟเวอร์ และล้างข้อความ error ที่ค้างอยู่
  const cancel = () => {
    setRows(null)
    setMessage({ text: '', kind: '' })
  }

  // บันทึกอัตราทั้งชุด
  async function save() {
    setBusy(true)
    setMessage({ text: '', kind: '' })
    try {
      await api.put('/admin/tiers', { tiers: list.map((r) => ({ min_value: Number(r.min_value), credits: Number(r.credits) })) }) // ส่งทุกแถว (แทนที่ของเดิม)
      setRows(null) // กลับไปใช้ข้อมูลจากเซิร์ฟเวอร์
      reload()
      toast('บันทึกอัตราเครดิตแล้ว')
    } catch (err) {
      const fields = fieldErrors(err)
      setMessage({ text: Object.values(fields)[0] || errorMessage(err), kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="credit-section">
      {/* หัวข้อส่วน */}
      <h2 className="stat-title">อัตราเครดิตต่อประกาศ (ตามมูลค่าสินค้า)</h2>
      {/* คำอธิบายวิธีคิดมูลค่า */}
      <p className="card-meta">
        มูลค่า = ราคาขาย (สินค้าเช่า = มูลค่าสินค้าที่เจ้าของกรอก ของเก่าที่ยังไม่มีมูลค่าใช้เงินมัดจำ) ต้องมีแถวที่เริ่มจาก 0 บาท เปลี่ยนแล้วมีผลกับการลงประกาศและต่ออายุหลังจากนี้ทันที
      </p>
      {/* error */}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* แถวอัตรา */}
      <ul className="tier-edit">
        {list.map((r, i) => (
          <li key={i}>
            {/* มูลค่าเริ่มต้น */}
            <label>มูลค่าตั้งแต่ ฿ <input className="field field-sm" type="number" min="0" aria-label={`มูลค่าเริ่มต้นแถวที่ ${i + 1}`} value={r.min_value} onChange={change(i, 'min_value')} /></label>
            {/* จำนวนเครดิตที่ใช้ */}
            <label>ใช้ <input className="field field-sm" type="number" min="1" aria-label={`เครดิตแถวที่ ${i + 1}`} value={r.credits} onChange={change(i, 'credits')} /> เครดิต</label>
            {/* ปุ่มลบแถว */}
            <button type="button" className="btn btn-ghost" onClick={() => remove(i)} aria-label={`ลบแถวที่ ${i + 1}`}>ลบแถว</button>
          </li>
        ))}
      </ul>
      {/* ข้อความผล */}
      {message.text && <p className={`msg ${message.kind}`} role="alert">{message.text}</p>}
      {/* ปุ่ม */}
      <div className="report-actions">
        <button type="button" className="btn btn-outline" onClick={add}>+ เพิ่มแถว</button>
        <button type="button" className="btn btn-primary" disabled={busy || rows === null} onClick={save}>บันทึกอัตรา</button>
        {rows !== null && <button type="button" className="btn btn-ghost" onClick={cancel}>ยกเลิกการแก้</button>}
      </div>
    </section>
  )
}

// ---------- ส่วนช่วงเงินมัดจำของของให้เช่า ----------
// มูลค่าสินค้าตั้งแต่ X บาท มัดจำต้องอยู่ระหว่าง min% – max% ของมูลค่า (ตรวจตอนลง/แก้ประกาศให้เช่า)
function DepositTiers() {
  const { data, error, loading, reload } = useApi('/admin/deposit-tiers') // ดึงตารางปัจจุบัน
  const [rows, setRows] = useState(null) // null = ยังไม่ได้แก้ ใช้ข้อมูลจากเซิร์ฟเวอร์
  const [message, setMessage] = useState('') // error
  const [busy, setBusy] = useState(false) // กำลังบันทึก
  const toast = useToast() // toast

  const list = rows ?? (data || []).map((t) => ({ min_value: String(t.min_value), min_percent: String(t.min_percent), max_percent: String(t.max_percent) })) // แถวที่แสดง

  // แก้ค่าในแถว i ช่อง key
  const change = (i, key) => (e) => {
    setRows(list.map((r, idx) => (idx === i ? { ...r, [key]: e.target.value } : r)))
    setMessage('')
  }
  const add = () => setRows([...list, { min_value: '', min_percent: '0', max_percent: '100' }]) // เพิ่มแถว
  const remove = (i) => setRows(list.filter((_, idx) => idx !== i)) // ลบแถว
  const cancel = () => {
    setRows(null)
    setMessage('')
  }

  // บันทึกทั้งชุด
  async function save() {
    setBusy(true)
    setMessage('')
    try {
      await api.put('/admin/deposit-tiers', {
        tiers: list.map((r) => ({ min_value: Number(r.min_value), min_percent: Number(r.min_percent), max_percent: Number(r.max_percent) })),
      })
      setRows(null)
      reload()
      toast('บันทึกช่วงเงินมัดจำแล้ว')
    } catch (err) {
      setMessage(Object.values(fieldErrors(err))[0] || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="credit-section">
      {/* หัวข้อ */}
      <h2 className="stat-title">ช่วงเงินมัดจำของของให้เช่า (ตามมูลค่าสินค้า)</h2>
      {/* คำอธิบาย */}
      <p className="card-meta">
        เจ้าของต้องกรอกมูลค่าสินค้าตอนลงของให้เช่า แล้วมัดจำต้องอยู่ในช่วงนี้ ต้องมีแถวที่เริ่มจาก 0 บาท เปลี่ยนแล้วมีผลกับการลง/แก้ประกาศหลังจากนี้ (ประกาศเดิมไม่ถูกแก้)
      </p>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {/* แถว */}
      <ul className="tier-edit">
        {list.map((r, i) => (
          <li key={i}>
            <label>มูลค่าตั้งแต่ ฿ <input className="field field-sm" type="number" min="0" aria-label={`มูลค่าเริ่มต้นแถวที่ ${i + 1}`} value={r.min_value} onChange={change(i, 'min_value')} /></label>
            <label>มัดจำ <input className="field field-sm" type="number" min="0" max="100" aria-label={`มัดจำต่ำสุด (%) แถวที่ ${i + 1}`} value={r.min_percent} onChange={change(i, 'min_percent')} /> %</label>
            <label>ถึง <input className="field field-sm" type="number" min="1" max="100" aria-label={`มัดจำสูงสุด (%) แถวที่ ${i + 1}`} value={r.max_percent} onChange={change(i, 'max_percent')} /> % ของมูลค่า</label>
            <button type="button" className="btn btn-ghost" onClick={() => remove(i)} aria-label={`ลบแถวที่ ${i + 1}`}>ลบแถว</button>
          </li>
        ))}
      </ul>
      {message && <p className="msg error" role="alert">{message}</p>}
      {/* ปุ่ม */}
      <div className="report-actions">
        <button type="button" className="btn btn-outline" onClick={add}>+ เพิ่มแถว</button>
        <button type="button" className="btn btn-primary" disabled={busy || rows === null} onClick={save}>บันทึกช่วงมัดจำ</button>
        {rows !== null && <button type="button" className="btn btn-ghost" onClick={cancel}>ยกเลิกการแก้</button>}
      </div>
    </section>
  )
}
