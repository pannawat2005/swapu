// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminCategories.jsx
// หน้าที่: หน้าแอดมิน "หมวดหมู่" — เพิ่ม / เปลี่ยนชื่อ / ลบหมวดหมู่สินค้า
// URL: /admin/categories
// API ที่ใช้: GET/POST /api/admin/categories, PUT/DELETE /api/admin/categories/{id}
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import api, { errorMessage, fieldErrors } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import MoreMenu from '../../components/MoreMenu' // เมนู ⋯ ตัวเลือกเพิ่มเติม
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล

export default function AdminCategories() {
  const { data, error, loading, reload } = useApi('/admin/categories') // ดึงรายการหมวดหมู่
  const [name, setName] = useState('') // ชื่อหมวดใหม่ที่จะเพิ่ม
  const [editing, setEditing] = useState(null) // { id, name }
  const [fieldError, setFieldError] = useState('') // error ของช่องชื่อ
  const [actionError, setActionError] = useState('') // error ทั่วไป
  const [busy, setBusy] = useState(false) // กำลังส่งคำขอ
  const toast = useToast() // ฟังก์ชันแสดง toast
  const confirm = useConfirm() // ฟังก์ชันเปิดกล่องยืนยัน

  // ตัวช่วยรันคำขอ: request = ฟังก์ชันยิง API, onDone = ทำหลังสำเร็จ, done = ข้อความ toast
  async function run(request, onDone, done) {
    setBusy(true)
    setActionError('')
    setFieldError('')
    try {
      await request() // ยิง API
      onDone?.() // ทำต่อหลังสำเร็จ (ถ้ามี)
      reload() // โหลดรายการใหม่
      toast(done) // แจ้งผล
    } catch (err) {
      const fields = fieldErrors(err)
      if (fields.name) setFieldError(fields.name) // error ที่ช่องชื่อ (เช่น ชื่อซ้ำ)
      else setActionError(errorMessage(err)) // error อื่นๆ
    } finally {
      setBusy(false)
    }
  }

  // เพิ่มหมวดหมู่ใหม่
  const add = (e) => {
    e.preventDefault()
    run(() => api.post('/admin/categories', { name }), () => setName(''), `เพิ่มหมวดหมู่ "${name.trim()}" แล้ว`)
  }
  // บันทึกชื่อใหม่ของหมวดที่กำลังแก้
  const save = (e) => {
    e.preventDefault()
    run(() => api.put(`/admin/categories/${editing.id}`, { name: editing.name }), () => setEditing(null), `เปลี่ยนชื่อหมวดหมู่เป็น "${editing.name.trim()}" แล้ว`)
  }
  // ลบหมวดหมู่ (ถามยืนยันก่อน)
  const remove = async (category) => {
    const ok = await confirm({
      title: 'ลบหมวดหมู่นี้?', // หัวข้อกล่อง
      message: `"${category.name}" (ลบได้เฉพาะหมวดที่ไม่มีสินค้าเลย รวมสินค้าที่ถูกลบ)`, // คำอธิบาย
      confirmLabel: 'ลบหมวดหมู่', // ข้อความปุ่มยืนยัน
      danger: true, // ปุ่มสีแดง
    })
    if (!ok) return // กดยกเลิก
    run(() => api.delete(`/admin/categories/${category.id}`), null, `ลบหมวดหมู่ "${category.name}" แล้ว`)
  }

  const categories = data || [] // รายการหมวดหมู่

  return (
    <>
      {/* ฟอร์มเพิ่มหมวดหมู่ */}
      <form className="form category-add" onSubmit={add} noValidate>
        {/* ป้ายช่อง */}
        <label className="field-label" htmlFor="new-category">เพิ่มหมวดหมู่ใหม่</label>
        <div className="inline-form">
          {/* ช่องพิมพ์ชื่อหมวด */}
          <input id="new-category" className="field" maxLength={100} placeholder="เช่น ของสะสม" value={name} onChange={(e) => { setName(e.target.value); setFieldError('') }} />
          {/* ปุ่มเพิ่ม */}
          <button className="btn btn-primary" type="submit" disabled={busy}>เพิ่ม</button>
        </div>
        {/* error ของช่องเพิ่ม (เมื่อไม่ได้กำลังแก้หมวดอื่น) */}
        {!editing && fieldError && <p className="msg error" role="alert">{fieldError}</p>}
      </form>

      {/* error ทั่วไป */}
      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {/* ยังไม่มีหมวดหมู่ */}
      {data && categories.length === 0 && (
        <div className="empty empty-categories"><p className="empty-title">ยังไม่มีหมวดหมู่</p><p>เพิ่มหมวดแรกจากช่องด้านบน</p></div>
      )}

      {/* รายการหมวดหมู่ */}
      <ul className="rows">
        {/* วนแสดงทีละหมวด */}
        {categories.map((category) => (
          <li key={category.id} className="row-item">
            {editing?.id === category.id ? (
              // กำลังแก้หมวดนี้: แสดงฟอร์มแก้ชื่อ
              <form className="inline-form inline-form-grow" onSubmit={save} noValidate>
                {/* ช่องชื่อใหม่ */}
                <input className="field" aria-label="ชื่อหมวดหมู่" maxLength={100} autoFocus value={editing.name} onChange={(e) => { setEditing({ ...editing, name: e.target.value }); setFieldError('') }} />
                {/* ปุ่มบันทึก */}
                <button className="btn btn-primary" type="submit" disabled={busy}>บันทึก</button>
                {/* ปุ่มยกเลิกการแก้ */}
                <button className="btn btn-outline" type="button" onClick={() => { setEditing(null); setFieldError('') }}>ยกเลิก</button>
                {/* error ของช่องแก้ชื่อ */}
                {fieldError && <p className="msg error" role="alert">{fieldError}</p>}
              </form>
            ) : (
              // แสดงปกติ
              <>
                {/* ชื่อ + จำนวนสินค้า */}
                <div className="row-main">
                  <strong>{category.name}</strong>
                  <p className="card-meta">{category.products_count} สินค้า (รวมที่ถูกลบ)</p>
                </div>
                {/* ปุ่มจัดการ */}
                <div className="row-actions">
                  {/* ปุ่มแก้ชื่อ */}
                  <button className="btn btn-outline" type="button" onClick={() => { setEditing({ id: category.id, name: category.name }); setFieldError('') }}>แก้ชื่อ</button>
                  {/* เมนู ⋯ มีตัวเลือกลบ */}
                  <MoreMenu label={`ตัวเลือกของหมวด ${category.name}`} disabled={busy} items={[{ label: 'ลบหมวดหมู่…', danger: true, onSelect: () => remove(category) }]} />
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
