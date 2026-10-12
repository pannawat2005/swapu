import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../api'
import { useAuth } from '../auth/authContext'

export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [contact, setContact] = useState(user.contact || '')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState({ text: '', kind: '' })
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage({ text: '', kind: '' })
    try {
      const { data } = await api.patch('/me', { name, contact })
      updateUser(data)
      setName(data.name)
      setContact(data.contact || '')
      setMessage({ text: 'บันทึกโปรไฟล์แล้ว', kind: 'ok' })
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage({ text: errorMessage(err), kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="page-title">โปรไฟล์ของฉัน</h1>
      <p className="page-sub">ข้อมูลที่ผู้ซื้อและผู้เช่าจะเห็น</p>

      <form className="form" onSubmit={onSubmit} noValidate>
        <div className="form-field">
          <label className="field-label" htmlFor="email">อีเมลนักศึกษา</label>
          <input id="email" className="field" value={user.email} readOnly />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="name">ชื่อที่แสดง</label>
          <input id="name" className="field" maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setErrors((c) => ({ ...c, name: '' })) }} />
          {errors.name && <p className="msg error" role="alert">{errors.name}</p>}
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="contact">ช่องทางติดต่อ (ไม่บังคับ)</label>
          <input
            id="contact"
            className="field"
            maxLength={100}
            value={contact}
            onChange={(e) => { setContact(e.target.value); setErrors((c) => ({ ...c, contact: '' })) }}
            placeholder="เช่น LINE: myid หรือ โทร 08x-xxx-xxxx"
          />
          {errors.contact && <p className="msg error" role="alert">{errors.contact}</p>}
          <p className="card-meta hint">
            สินค้าขาย: นักศึกษาที่ล็อกอินเห็นช่องทางนี้ในหน้าสินค้าของคุณ<br />
            สินค้าเช่า: เห็นเฉพาะผู้เช่าที่คุณรับคำขอแล้ว (และคุณเห็นของผู้เช่าเช่นกัน)
          </p>
        </div>

        {message.text && <p className={`msg ${message.kind}`} role="status">{message.text}</p>}

        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'กำลังบันทึก…' : 'บันทึก'}
        </button>
      </form>
    </>
  )
}
