import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import { useApi } from '../../useApi'
import { dateText } from '../../utils'

const STATUS_TABS = [
  ['', 'รอตรวจสอบ'],
  ['resolved', 'ดำเนินการแล้ว'],
  ['dismissed', 'ไม่พบความผิด'],
  ['all', 'ทั้งหมด'],
]
const STATUS_LABEL = { open: 'รอตรวจสอบ', resolved: 'ดำเนินการแล้ว', dismissed: 'ไม่พบความผิด' }
const STATUS_BADGE = { open: 'badge-warn', resolved: 'badge-ok', dismissed: 'badge-muted' }

export default function AdminReports() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const page = Number(params.get('page') || 1)
  const { data, error, loading, reload } = useApi(`/admin/reports?${params.toString()}`)
  const reports = data?.data || []

  function go(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  return (
    <>
      <div className="tabs" role="tablist" aria-label="สถานะรายงาน">
        {STATUS_TABS.map(([value, label]) => (
          <button key={label} type="button" role="tab" aria-selected={status === value} className={status === value ? 'is-active' : ''} onClick={() => go({ status: value })}>
            {label}
          </button>
        ))}
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {data && reports.length === 0 && (
        <div className="empty empty-flag">
          <p className="empty-title">{status === '' ? 'ไม่มีรายงานที่รอตรวจสอบ' : 'ไม่พบรายงาน'}</p>
          {status === '' && <p>ทุกอย่างเรียบร้อย ไม่มีอะไรต้องตรวจ</p>}
        </div>
      )}

      <ul className="rows">
        {reports.map((report) => <ReportCard key={report.id} report={report} onChanged={reload} />)}
      </ul>

      {data && data.last_page > 1 && (
        <nav className="pager" aria-label="เปลี่ยนหน้า">
          <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>ก่อนหน้า</button>
          <span>หน้า {data.current_page} / {data.last_page}</span>
          <button className="btn btn-outline" type="button" disabled={page >= data.last_page} onClick={() => go({ page: String(page + 1) })}>ถัดไป</button>
        </nav>
      )}
    </>
  )
}

function ReportCard({ report, onChanged }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = report.target
  const open = report.status === 'open'

  // ทำการลบ/ระงับก่อน (ถ้ามี) แล้วปิดเรื่อง ถ้าขั้นแรกพลาดจะไม่ปิด
  async function run(steps, closeAs) {
    setBusy(true)
    setError('')
    try {
      for (const step of steps) await step()
      await api.post(`/admin/reports/${report.id}/${closeAs}`, { note })
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const deleteProduct = () => {
    if (!window.confirm(`ลบประกาศ "${t.label}" แล้วปิดเรื่องนี้ใช่ไหม`)) return
    run([() => api.delete(`/products/${t.id}`)], 'resolve')
  }
  const suspendUser = () => {
    if (!window.confirm(`ระงับบัญชี ${t.label} (${t.email}) แล้วปิดเรื่องนี้ใช่ไหม`)) return
    run([() => api.post(`/admin/users/${t.id}/suspend`)], 'resolve')
  }

  return (
    <li className="report-card">
      <div className="report-top">
        <span className={`badge ${t.type === 'product' ? 'badge-info' : t.type === 'conversation' ? 'badge-ok' : 'badge-warn'}`}>
          {{ product: 'ประกาศ', user: 'บัญชี', conversation: 'แชท' }[t.type]}
        </span>
        <strong>{report.reason_label}</strong>
        <span className={`badge ${STATUS_BADGE[report.status]}`}>{STATUS_LABEL[report.status]}</span>
        <span className="card-meta report-date">{dateText(report.created_at)}</span>
      </div>

      <p className="report-target">
        {t.type === 'product' ? (
          <>
            {t.deleted ? <span>{t.label}</span> : <Link to={`/products/${t.id}`}>{t.label}</Link>}
            {t.deleted && <span className="badge badge-danger">ลบแล้ว</span>}
            {t.owner && <span className="card-meta"> เจ้าของ: <Link to={`/users/${t.owner.id}`}>{t.owner.name}</Link> ({t.owner.email})</span>}
          </>
        ) : t.type === 'conversation' ? (
          <>
            <span>{t.label}</span>
            {!t.missing && <Link to={`/admin/conversations/${t.id}`} className="btn btn-outline report-view">ดูบทสนทนา</Link>}
            {t.participants.map((p) => (
              <span key={p.role} className="card-meta">
                {p.role === 'buyer' ? 'ผู้ซื้อ' : 'ผู้ขาย'}: <Link to={`/users/${p.id}`}>{p.name}</Link>
                {p.suspended && <span className="badge badge-danger">ถูกระงับแล้ว</span>}
              </span>
            ))}
          </>
        ) : (
          <>
            {t.missing ? <span>{t.label}</span> : <Link to={`/users/${t.id}`}>{t.label}</Link>}
            {t.email && <span className="card-meta"> ({t.email})</span>}
            {t.suspended && <span className="badge badge-danger">ถูกระงับแล้ว</span>}
          </>
        )}
      </p>

      {report.details && <p className="report-details">“{report.details}”</p>}
      <p className="card-meta">ผู้รายงาน: {report.reporter.name} ({report.reporter.email})</p>

      {open ? (
        <div className="report-handle">
          <label className="field-label" htmlFor={`note-${report.id}`}>โน้ตของแอดมิน (ไม่บังคับ)</label>
          <input id={`note-${report.id}`} className="field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ลบประกาศแล้ว / ตักเตือนผู้ใช้แล้ว" />
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="report-actions">
            {t.type === 'product' && !t.deleted && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={deleteProduct}>ลบประกาศ แล้วปิดเรื่อง</button>
            )}
            {t.type === 'user' && !t.missing && !t.suspended && !t.is_admin && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={suspendUser}>ระงับบัญชี แล้วปิดเรื่อง</button>
            )}
            {t.type === 'conversation' && t.participants.filter((p) => !p.suspended && !p.is_admin).map((p) => (
              <button
                key={p.id}
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`ระงับบัญชี ${p.name} (${p.email}) แล้วปิดเรื่องนี้ใช่ไหม`)) return
                  run([() => api.post(`/admin/users/${p.id}/suspend`)], 'resolve')
                }}
              >
                ระงับ{p.role === 'buyer' ? 'ผู้ซื้อ' : 'ผู้ขาย'} แล้วปิดเรื่อง
              </button>
            ))}
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run([], 'resolve')}>ปิดเรื่อง (ดำเนินการแล้ว)</button>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run([], 'dismiss')}>ไม่พบความผิด</button>
          </div>
        </div>
      ) : (
        <p className="card-meta">
          ปิดโดย {report.handled_by || '-'}{report.handled_at ? ` เมื่อ ${dateText(report.handled_at)}` : ''}
          {report.admin_note ? ` · โน้ต: ${report.admin_note}` : ''}
        </p>
      )}
    </li>
  )
}
