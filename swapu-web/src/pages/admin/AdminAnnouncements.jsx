// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminAnnouncements.jsx
// หน้าที่: หน้าแอดมิน "โปรโมชัน" — สร้าง/แก้ไข/เปิด-ปิด/ลบ ป๊อปอัปโปสเตอร์ที่เด้งให้ผู้ใช้เห็นหลังเข้าระบบ
//         ตั้งได้: หัวข้อ, ข้อความ, รูปโปสเตอร์, ปุ่ม+ลิงก์, กลุ่มเป้าหมาย (ทุกคน/บัญชีใหม่), ช่วงเวลาแสดง, ลำดับความสำคัญ
// URL: /admin/announcements
// API ที่ใช้: GET/POST /api/admin/announcements, POST /api/admin/announcements/{id} (แก้ไข), DELETE /api/admin/announcements/{id}
// ============================================================================
import { useEffect, useMemo, useState } from 'react' // hook ของ React
import api, { errorMessage, fieldErrors } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import Badge from '../../components/Badge' // ป้ายสถานะ
import MoreMenu from '../../components/MoreMenu' // เมนู ⋯
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล

// ค่าจาก <input type="datetime-local"> เป็นเวลาท้องถิ่นของแอดมิน แปลงเป็น UTC ก่อนส่ง (เซิร์ฟเวอร์เก็บเป็น UTC) และแปลงกลับตอนแก้ไข
const toLocalInput = (iso) => {
  if (!iso) return '' // ไม่มีค่า
  const d = new Date(iso) // แปลงเป็น Date
  const pad = (n) => String(n).padStart(2, '0') // เติม 0
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` // รูปแบบ YYYY-MM-DDTHH:mm
}
const toUtc = (local) => (local ? new Date(local).toISOString() : '') // เวลาท้องถิ่น -> ข้อความ UTC

// ค่าเริ่มต้นของฟอร์ม
const EMPTY = {
  title: '', body: '', cta_label: '', cta_url: '', audience: 'all', new_user_days: '7',
  starts_at: '', ends_at: '', priority: '0', is_active: true,
}

export default function AdminAnnouncements() {
  const { data, error, loading, reload } = useApi('/admin/announcements') // ดึงประกาศทั้งหมด
  const [form, setForm] = useState(EMPTY) // ค่าในฟอร์ม
  const [editing, setEditing] = useState(null) // id ที่กำลังแก้ (null = สร้างใหม่)
  const [image, setImage] = useState(null)       // ไฟล์ใหม่ที่เลือก
  const [removeImage, setRemoveImage] = useState(false) // ติ๊กเอารูปเดิมออก
  const [currentImage, setCurrentImage] = useState(null) // รูปเดิมของประกาศที่กำลังแก้
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState('') // error ทั่วไป
  const [busy, setBusy] = useState(false) // กำลังบันทึก
  const toast = useToast() // toast
  const confirm = useConfirm() // กล่องยืนยัน

  // ตัวสร้าง onChange ของแต่ละช่อง
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
    setErrors((c) => ({ ...c, [key]: '' }))
  }

  // กดแก้ไข: เอาข้อมูลใส่ฟอร์ม แล้วเลื่อนขึ้นบน
  function edit(a) {
    setEditing(a.id)
    setForm({
      title: a.title, body: a.body || '', cta_label: a.cta_label || '', cta_url: a.cta_url || '',
      audience: a.audience, new_user_days: String(a.new_user_days ?? 7),
      starts_at: toLocalInput(a.starts_at), ends_at: toLocalInput(a.ends_at),
      priority: String(a.priority), is_active: a.is_active,
    })
    setCurrentImage(a.image_url) // รูปเดิม
    setImage(null)
    setRemoveImage(false)
    setErrors({})
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' }) // เลื่อนไปที่ฟอร์ม
  }

  // ล้างฟอร์ม
  function reset() {
    setEditing(null)
    setForm(EMPTY)
    setImage(null)
    setRemoveImage(false)
    setCurrentImage(null)
    setErrors({})
  }

  // บันทึก (สร้างใหม่/แก้ไข) — ส่งเป็น FormData เพราะมีรูป
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    const body = new FormData() // ข้อมูลที่จะส่ง
    body.append('title', form.title) // หัวข้อ
    body.append('body', form.body) // ข้อความ
    body.append('cta_label', form.cta_label) // ข้อความบนปุ่ม
    body.append('cta_url', form.cta_url) // ลิงก์ของปุ่ม
    body.append('audience', form.audience) // กลุ่มเป้าหมาย
    if (form.audience === 'new_users') body.append('new_user_days', form.new_user_days) // บัญชีใหม่ไม่เกินกี่วัน
    body.append('starts_at', toUtc(form.starts_at)) // เวลาเริ่มแสดง (UTC)
    body.append('ends_at', toUtc(form.ends_at)) // เวลาหยุดแสดง (UTC)
    body.append('priority', form.priority || '0') // ลำดับความสำคัญ
    body.append('is_active', form.is_active ? '1' : '0') // เปิดใช้งานไหม
    if (image) body.append('image', image) // รูปใหม่
    if (removeImage) body.append('remove_image', '1') // เอารูปเดิมออก
    try {
      await api.post(editing ? `/admin/announcements/${editing}` : '/admin/announcements', body) // ส่ง
      toast(editing ? `บันทึกโปรโมชัน "${form.title}" แล้ว` : `สร้างโปรโมชัน "${form.title}" แล้ว`) // แจ้งผล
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

  // เปิด/ปิดใช้งาน (ส่งข้อมูลเดิมทั้งหมด เปลี่ยนแค่ is_active)
  async function toggle(a) {
    const body = new FormData()
    body.append('title', a.title)
    body.append('body', a.body || '')
    body.append('cta_label', a.cta_label || '')
    body.append('cta_url', a.cta_url || '')
    body.append('audience', a.audience)
    if (a.new_user_days) body.append('new_user_days', a.new_user_days)
    body.append('starts_at', a.starts_at || '')
    body.append('ends_at', a.ends_at || '')
    body.append('priority', a.priority)
    body.append('is_active', a.is_active ? '0' : '1') // สลับค่า
    try {
      await api.post(`/admin/announcements/${a.id}`, body)
      reload()
      toast(a.is_active ? `ปิดใช้งาน "${a.title}" แล้ว` : `เปิดใช้งาน "${a.title}" แล้ว`)
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  // ลบประกาศ
  async function remove(a) {
    const ok = await confirm({
      title: 'ลบโปรโมชันนี้?', // หัวข้อ
      message: `"${a.title}" จะไม่เด้งให้ผู้ใช้เห็นอีก และลบรูปโปสเตอร์ทิ้ง`, // คำอธิบาย
      confirmLabel: 'ลบโปรโมชัน', // ปุ่ม
      danger: true, // สีแดง
    })
    if (!ok) return
    try {
      await api.delete(`/admin/announcements/${a.id}`)
      if (editing === a.id) reset()
      reload()
      toast(`ลบโปรโมชัน "${a.title}" แล้ว`)
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  const picked = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]) // URL พรีวิวของรูปที่เพิ่งเลือก
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked) }, [picked]) // คืนหน่วยความจำเมื่อเปลี่ยนรูป
  const preview = picked || (removeImage ? null : currentImage) // รูปที่แสดงพรีวิว

  return (
    <>
      {/* คำอธิบายหน้า */}
      <p className="page-sub">ป๊อปอัปโปสเตอร์ที่เด้งให้ผู้ใช้หลังเข้าระบบ ผู้ใช้กด "ไม่ต้องแสดงอีก" ได้ จะเด้งทีละอัน (ลำดับความสำคัญสูงสุดก่อน)</p>

      {/* ฟอร์มสร้าง/แก้ไข */}
      <form className="form promo-form" onSubmit={submit} noValidate>
        {/* หัวข้อฟอร์ม */}
        <p className="manage-title">{editing ? 'แก้ไขประกาศ' : 'สร้างประกาศใหม่'}</p>
        {/* error */}
        {message && <p className="notice notice-error" role="alert">{message}</p>}

        {/* ช่องหัวข้อ */}
        <div className="form-field">
          <label className="field-label" htmlFor="a-title">หัวข้อ</label>
          <input id="a-title" className="field" maxLength={120} value={form.title} onChange={set('title')} placeholder="เช่น สมัครใหม่ รับฟรี 30 เครดิต!" />
          {errors.title && <p className="msg error" role="alert">{errors.title}</p>}
        </div>
        {/* ช่องข้อความ */}
        <div className="form-field">
          <label className="field-label" htmlFor="a-body">ข้อความ (ไม่บังคับ)</label>
          <textarea id="a-body" className="field" rows={3} maxLength={1000} value={form.body} onChange={set('body')} />
        </div>

        {/* รูปโปสเตอร์ */}
        <div className="form-field">
          <span className="field-label">รูปโปสเตอร์ (ไม่บังคับ, ไม่เกิน 3 MB)</span>
          {/* พรีวิว */}
          {preview && <img className="promo-preview" src={preview} alt="ตัวอย่างโปสเตอร์" />}
          <div className="report-actions">
            {/* ปุ่มเลือกรูป */}
            <label className="btn btn-outline chat-attach">
              เลือกรูป
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { setImage(e.target.files?.[0] || null); setRemoveImage(false); setErrors((c) => ({ ...c, image: '' })) }} />
            </label>
            {/* ปุ่มเอารูปออก */}
            {(currentImage || image) && !removeImage && (
              <button type="button" className="btn btn-ghost" onClick={() => { setRemoveImage(true); setImage(null) }}>เอารูปออก</button>
            )}
          </div>
          {errors.image && <p className="msg error" role="alert">{errors.image}</p>}
        </div>

        <div className="form-row">
          {/* ข้อความบนปุ่ม */}
          <div className="form-field">
            <label className="field-label" htmlFor="a-cta-label">ข้อความบนปุ่ม</label>
            <input id="a-cta-label" className="field" maxLength={40} value={form.cta_label} onChange={set('cta_label')} placeholder="เช่น ลงประกาศเลย" />
          </div>
          {/* ลิงก์ของปุ่ม (ต้องเป็นหน้าในเว็บ ขึ้นต้นด้วย /) */}
          <div className="form-field">
            <label className="field-label" htmlFor="a-cta-url">ลิงก์ของปุ่ม (หน้าในเว็บ)</label>
            <input id="a-cta-url" className="field" maxLength={200} value={form.cta_url} onChange={set('cta_url')} placeholder="/products/new" />
            {errors.cta_url && <p className="msg error" role="alert">{errors.cta_url}</p>}
          </div>
        </div>

        {/* เลือกกลุ่มเป้าหมาย */}
        <fieldset className="seg" aria-label="กลุ่มเป้าหมาย">
          {[['all', 'ทุกคน'], ['new_users', 'เฉพาะบัญชีใหม่']].map(([value, label]) => (
            <label key={value} className={form.audience === value ? 'is-active' : ''}>
              <input type="radio" name="audience" value={value} checked={form.audience === value} onChange={set('audience')} />
              {label}
            </label>
          ))}
        </fieldset>
        {/* จำนวนวันของบัญชีใหม่ */}
        {form.audience === 'new_users' && (
          <div className="form-field">
            <label className="field-label" htmlFor="a-days">บัญชีที่สมัครมาไม่เกินกี่วัน</label>
            <input id="a-days" className="field" type="number" min="1" max="365" value={form.new_user_days} onChange={set('new_user_days')} />
            {errors.new_user_days && <p className="msg error" role="alert">{errors.new_user_days}</p>}
          </div>
        )}

        <div className="form-row">
          {/* เวลาเริ่มแสดง */}
          <div className="form-field">
            <label className="field-label" htmlFor="a-start">เริ่มแสดง (ไม่บังคับ)</label>
            <input id="a-start" className="field" type="datetime-local" value={form.starts_at} onChange={set('starts_at')} />
          </div>
          {/* เวลาหยุดแสดง */}
          <div className="form-field">
            <label className="field-label" htmlFor="a-end">หยุดแสดง (ไม่บังคับ)</label>
            <input id="a-end" className="field" type="datetime-local" value={form.ends_at} onChange={set('ends_at')} />
            {errors.ends_at && <p className="msg error" role="alert">{errors.ends_at}</p>}
          </div>
        </div>
        <div className="form-row">
          {/* ลำดับความสำคัญ */}
          <div className="form-field">
            <label className="field-label" htmlFor="a-priority">ลำดับความสำคัญ (มาก = แสดงก่อน)</label>
            <input id="a-priority" className="field" type="number" min="-100" max="100" value={form.priority} onChange={set('priority')} />
          </div>
          {/* ติ๊กเปิดใช้งาน */}
          <label className="check check-end"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> เปิดใช้งาน</label>
        </div>

        {/* ปุ่ม */}
        <div className="report-actions">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'กำลังบันทึก…' : editing ? 'บันทึกการแก้ไข' : 'สร้างประกาศ'}</button>
          {editing && <button className="btn btn-outline" type="button" onClick={reset}>ยกเลิกการแก้ไข</button>}
        </div>
      </form>

      {/* error ของรายการ */}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {/* ยังไม่มีโปรโมชัน */}
      {data && data.length === 0 && (
        <div className="empty empty-promo"><p className="empty-title">ยังไม่มีโปรโมชัน</p><p>สร้างป๊อปอัปแรกจากฟอร์มด้านบน</p></div>
      )}

      {/* รายการโปรโมชัน */}
      <ul className="rows">
        {(data || []).map((a) => (
          <li key={a.id} className="report-card">
            {/* แถวบน: หัวข้อ, สถานะ, กลุ่มเป้าหมาย, สถิติ */}
            <div className="report-top">
              <strong>{a.title}</strong>
              <Badge tone={a.is_active ? 'success' : 'neutral'}>{a.is_active ? 'เปิดอยู่' : 'ปิดอยู่'}</Badge>
              <span className="badge badge-line">{a.audience === 'all' ? 'ทุกคน' : `บัญชีใหม่ ≤ ${a.new_user_days} วัน`}</span>
              <span className="card-meta report-date">ปิดไม่แสดงอีก {a.dismissed_count} คน · ลำดับ {a.priority}</span>
            </div>
            {/* รูป */}
            {a.image_url && <img className="promo-preview" src={a.image_url} alt="" />}
            {/* ข้อความ */}
            {a.body && <p className="report-details">{a.body}</p>}
            {/* ปุ่ม: แก้ไข, เปิด/ปิด, ลบ */}
            <div className="report-actions">
              <button type="button" className="btn btn-outline" onClick={() => edit(a)}>แก้ไข</button>
              <button type="button" className="btn btn-outline" onClick={() => toggle(a)}>{a.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>
              <MoreMenu label={`ตัวเลือกของ ${a.title}`} items={[{ label: 'ลบโปรโมชัน…', danger: true, onSelect: () => remove(a) }]} />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
