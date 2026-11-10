import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../../api'
import { useApi } from '../../useApi'

export default function AdminCategories() {
  const { data, error, loading, reload } = useApi('/admin/categories')
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null) // { id, name }
  const [fieldError, setFieldError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(request, onDone) {
    setBusy(true)
    setActionError('')
    setFieldError('')
    try {
      await request()
      onDone?.()
      reload()
    } catch (err) {
      const fields = fieldErrors(err)
      if (fields.name) setFieldError(fields.name)
      else setActionError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const add = (e) => {
    e.preventDefault()
    run(() => api.post('/admin/categories', { name }), () => setName(''))
  }
  const save = (e) => {
    e.preventDefault()
    run(() => api.put(`/admin/categories/${editing.id}`, { name: editing.name }), () => setEditing(null))
  }
  const remove = (category) => {
    if (!window.confirm(`ลบหมวดหมู่ "${category.name}" ใช่ไหม`)) return
    run(() => api.delete(`/admin/categories/${category.id}`))
  }

  const categories = data || []

  return (
    <>
      <form className="form category-add" onSubmit={add} noValidate>
        <label className="field-label" htmlFor="new-category">เพิ่มหมวดหมู่ใหม่</label>
        <div className="inline-form">
          <input id="new-category" className="field" maxLength={100} placeholder="เช่น ของสะสม" value={name} onChange={(e) => { setName(e.target.value); setFieldError('') }} />
          <button className="btn btn-primary" type="submit" disabled={busy}>เพิ่ม</button>
        </div>
        {!editing && fieldError && <p className="msg error" role="alert">{fieldError}</p>}
      </form>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && categories.length === 0 && (
        <div className="empty empty-categories"><p className="empty-title">ยังไม่มีหมวดหมู่</p><p>เพิ่มหมวดแรกจากช่องด้านบน</p></div>
      )}

      <ul className="rows">
        {categories.map((category) => (
          <li key={category.id} className="row-item">
            {editing?.id === category.id ? (
              <form className="inline-form inline-form-grow" onSubmit={save} noValidate>
                <input className="field" aria-label="ชื่อหมวดหมู่" maxLength={100} autoFocus value={editing.name} onChange={(e) => { setEditing({ ...editing, name: e.target.value }); setFieldError('') }} />
                <button className="btn btn-primary" type="submit" disabled={busy}>บันทึก</button>
                <button className="btn btn-outline" type="button" onClick={() => { setEditing(null); setFieldError('') }}>ยกเลิก</button>
                {fieldError && <p className="msg error" role="alert">{fieldError}</p>}
              </form>
            ) : (
              <>
                <div className="row-main">
                  <strong>{category.name}</strong>
                  <p className="card-meta">{category.products_count} สินค้า (รวมที่ถูกลบ)</p>
                </div>
                <div className="row-actions">
                  <button className="btn btn-outline" type="button" onClick={() => { setEditing({ id: category.id, name: category.name }); setFieldError('') }}>แก้ชื่อ</button>
                  <button className="btn btn-danger" type="button" disabled={busy} onClick={() => remove(category)}>ลบ</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
