import { useEffect, useMemo, useState } from 'react'
import api, { errorMessage, fieldErrors } from '../../api'
import { useApi } from '../../useApi'

// ค่าจาก <input type="datetime-local"> เป็นเวลาท้องถิ่นของแอดมิน แปลงเป็น UTC ก่อนส่ง (เซิร์ฟเวอร์เก็บเป็น UTC) และแปลงกลับตอนแก้ไข
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const toUtc = (local) => (local ? new Date(local).toISOString() : '')

const EMPTY = {
  title: '', body: '', cta_label: '', cta_url: '', audience: 'all', new_user_days: '7',
  starts_at: '', ends_at: '', priority: '0', is_active: true,
}

export default function AdminAnnouncements() {
  const { data, error, loading, reload } = useApi('/admin/announcements')
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [image, setImage] = useState(null)       // ไฟล์ใหม่ที่เลือก
  const [removeImage, setRemoveImage] = useState(false)
  const [currentImage, setCurrentImage] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
    setErrors((c) => ({ ...c, [key]: '' }))
  }

  function edit(a) {
    setEditing(a.id)
    setForm({
      title: a.title, body: a.body || '', cta_label: a.cta_label || '', cta_url: a.cta_url || '',
      audience: a.audience, new_user_days: String(a.new_user_days ?? 7),
      starts_at: toLocalInput(a.starts_at), ends_at: toLocalInput(a.ends_at),
      priority: String(a.priority), is_active: a.is_active,
    })
    setCurrentImage(a.image_url)
    setImage(null)
    setRemoveImage(false)
    setErrors({})
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function reset() {
    setEditing(null)
    setForm(EMPTY)
    setImage(null)
    setRemoveImage(false)
    setCurrentImage(null)
    setErrors({})
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    const body = new FormData()
    body.append('title', form.title)
    body.append('body', form.body)
    body.append('cta_label', form.cta_label)
    body.append('cta_url', form.cta_url)
    body.append('audience', form.audience)
    if (form.audience === 'new_users') body.append('new_user_days', form.new_user_days)
    body.append('starts_at', toUtc(form.starts_at))
    body.append('ends_at', toUtc(form.ends_at))
    body.append('priority', form.priority || '0')
    body.append('is_active', form.is_active ? '1' : '0')
    if (image) body.append('image', image)
    if (removeImage) body.append('remove_image', '1')
    try {
      await api.post(editing ? `/admin/announcements/${editing}` : '/admin/announcements', body)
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
    body.append('is_active', a.is_active ? '0' : '1')
    try {
      await api.post(`/admin/announcements/${a.id}`, body)
      reload()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  async function remove(a) {
    if (!window.confirm(`ลบประกาศ "${a.title}" ใช่ไหม`)) return
    try {
      await api.delete(`/admin/announcements/${a.id}`)
      if (editing === a.id) reset()
      reload()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  const picked = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked) }, [picked])
  const preview = picked || (removeImage ? null : currentImage)

  return (
    <>
      <p className="page-sub">ป๊อปอัปโปสเตอร์ที่เด้งให้ผู้ใช้หลังเข้าระบบ ผู้ใช้กด "ไม่ต้องแสดงอีก" ได้ จะเด้งทีละอัน (ลำดับความสำคัญสูงสุดก่อน)</p>

      <form className="form promo-form" onSubmit={submit} noValidate>
        <p className="manage-title">{editing ? 'แก้ไขประกาศ' : 'สร้างประกาศใหม่'}</p>
        {message && <p className="notice notice-error" role="alert">{message}</p>}

        <div className="form-field">
          <label className="field-label" htmlFor="a-title">หัวข้อ</label>
          <input id="a-title" className="field" maxLength={120} value={form.title} onChange={set('title')} placeholder="เช่น สมัครใหม่ รับฟรี 30 เครดิต!" />
          {errors.title && <p className="msg error" role="alert">{errors.title}</p>}
        </div>
        <div className="form-field">
          <label className="field-label" htmlFor="a-body">ข้อความ (ไม่บังคับ)</label>
          <textarea id="a-body" className="field" rows={3} maxLength={1000} value={form.body} onChange={set('body')} />
        </div>

        <div className="form-field">
          <span className="field-label">รูปโปสเตอร์ (ไม่บังคับ, ไม่เกิน 3 MB)</span>
          {preview && <img className="promo-preview" src={preview} alt="ตัวอย่างโปสเตอร์" />}
          <div className="report-actions">
            <label className="btn btn-outline chat-attach">
              เลือกรูป
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { setImage(e.target.files?.[0] || null); setRemoveImage(false); setErrors((c) => ({ ...c, image: '' })) }} />
            </label>
            {(currentImage || image) && !removeImage && (
              <button type="button" className="btn btn-ghost" onClick={() => { setRemoveImage(true); setImage(null) }}>เอารูปออก</button>
            )}
          </div>
          {errors.image && <p className="msg error" role="alert">{errors.image}</p>}
        </div>

        <div className="form-row">
          <div className="form-field">
            <label className="field-label" htmlFor="a-cta-label">ข้อความบนปุ่ม</label>
            <input id="a-cta-label" className="field" maxLength={40} value={form.cta_label} onChange={set('cta_label')} placeholder="เช่น ลงประกาศเลย" />
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="a-cta-url">ลิงก์ของปุ่ม (หน้าในเว็บ)</label>
            <input id="a-cta-url" className="field" maxLength={200} value={form.cta_url} onChange={set('cta_url')} placeholder="/products/new" />
            {errors.cta_url && <p className="msg error" role="alert">{errors.cta_url}</p>}
          </div>
        </div>

        <fieldset className="seg" aria-label="กลุ่มเป้าหมาย">
          {[['all', 'ทุกคน'], ['new_users', 'เฉพาะบัญชีใหม่']].map(([value, label]) => (
            <label key={value} className={form.audience === value ? 'is-active' : ''}>
              <input type="radio" name="audience" value={value} checked={form.audience === value} onChange={set('audience')} />
              {label}
            </label>
          ))}
        </fieldset>
        {form.audience === 'new_users' && (
          <div className="form-field">
            <label className="field-label" htmlFor="a-days">บัญชีที่สมัครมาไม่เกินกี่วัน</label>
            <input id="a-days" className="field" type="number" min="1" max="365" value={form.new_user_days} onChange={set('new_user_days')} />
            {errors.new_user_days && <p className="msg error" role="alert">{errors.new_user_days}</p>}
          </div>
        )}

        <div className="form-row">
          <div className="form-field">
            <label className="field-label" htmlFor="a-start">เริ่มแสดง (ไม่บังคับ)</label>
            <input id="a-start" className="field" type="datetime-local" value={form.starts_at} onChange={set('starts_at')} />
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="a-end">หยุดแสดง (ไม่บังคับ)</label>
            <input id="a-end" className="field" type="datetime-local" value={form.ends_at} onChange={set('ends_at')} />
            {errors.ends_at && <p className="msg error" role="alert">{errors.ends_at}</p>}
          </div>
        </div>
        <div className="form-row">
          <div className="form-field">
            <label className="field-label" htmlFor="a-priority">ลำดับความสำคัญ (มาก = แสดงก่อน)</label>
            <input id="a-priority" className="field" type="number" min="-100" max="100" value={form.priority} onChange={set('priority')} />
          </div>
          <label className="check check-end"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> เปิดใช้งาน</label>
        </div>

        <div className="report-actions">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'กำลังบันทึก…' : editing ? 'บันทึกการแก้ไข' : 'สร้างประกาศ'}</button>
          {editing && <button className="btn btn-outline" type="button" onClick={reset}>ยกเลิกการแก้ไข</button>}
        </div>
      </form>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && data.length === 0 && (
        <div className="empty empty-promo"><p className="empty-title">ยังไม่มีโปรโมชัน</p><p>สร้างป๊อปอัปแรกจากฟอร์มด้านบน</p></div>
      )}

      <ul className="rows">
        {(data || []).map((a) => (
          <li key={a.id} className="report-card">
            <div className="report-top">
              <strong>{a.title}</strong>
              <span className={`badge ${a.is_active ? 'badge-ok' : 'badge-muted'}`}>{a.is_active ? 'เปิดอยู่' : 'ปิดอยู่'}</span>
              <span className="badge badge-line">{a.audience === 'all' ? 'ทุกคน' : `บัญชีใหม่ ≤ ${a.new_user_days} วัน`}</span>
              <span className="card-meta report-date">ปิดไม่แสดงอีก {a.dismissed_count} คน · ลำดับ {a.priority}</span>
            </div>
            {a.image_url && <img className="promo-preview" src={a.image_url} alt="" />}
            {a.body && <p className="report-details">{a.body}</p>}
            <div className="report-actions">
              <button type="button" className="btn btn-outline" onClick={() => edit(a)}>แก้ไข</button>
              <button type="button" className="btn btn-outline" onClick={() => toggle(a)}>{a.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>
              <button type="button" className="btn btn-danger" onClick={() => remove(a)}>ลบ</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
