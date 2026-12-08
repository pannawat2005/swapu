// ============================================================================
// ไฟล์: swapu-web/src/pages/admin/AdminReports.jsx
// หน้าที่: หน้าแอดมิน "รายงาน" — รายงานปัญหาที่ผู้ใช้ส่งมา (ประกาศ / บัญชี / แชท)
//         แอดมินกด: ลบประกาศ+ปิดเรื่อง, ระงับบัญชี+ปิดเรื่อง, ปิดเรื่อง (ดำเนินการแล้ว), ไม่พบความผิด, ดูบทสนทนา
// URL: /admin/reports
// API ที่ใช้: GET /api/admin/reports, POST /api/admin/reports/{id}/resolve|dismiss,
//            DELETE /api/admin/products/{id}, POST /api/admin/users/{id}/suspend
// ============================================================================
import { useState } from 'react' // hook เก็บสถานะ
import { Link, useSearchParams } from 'react-router-dom' // ลิงก์, query ใน URL
import api, { errorMessage } from '../../api' // ตัวยิง HTTP + ตัวแปลง error
import { useConfirm, useToast } from '../../feedback' // กล่องยืนยัน + toast
import { useApi } from '../../useApi' // hook ดึงข้อมูล
import { BADGE_CLASS, dateText } from '../../utils' // class สีป้าย, จัดรูปแบบวันที่

// แท็บสถานะ: [ค่าใน URL, ชื่อแท็บ]
const STATUS_TABS = [
  ['', 'รอตรวจสอบ'],
  ['resolved', 'ดำเนินการแล้ว'],
  ['dismissed', 'ไม่พบความผิด'],
  ['all', 'ทั้งหมด'],
]
const STATUS_LABEL = { open: 'รอตรวจสอบ', resolved: 'ดำเนินการแล้ว', dismissed: 'ไม่พบความผิด' } // ชื่อสถานะ
const STATUS_BADGE = { open: BADGE_CLASS.warning, resolved: BADGE_CLASS.success, dismissed: BADGE_CLASS.neutral } // สีสถานะ

export default function AdminReports() {
  const [params, setParams] = useSearchParams() // query string
  const status = params.get('status') || '' // แท็บที่เลือก
  const page = Number(params.get('page') || 1) // หน้าปัจจุบัน
  const { data, error, loading, reload } = useApi(`/admin/reports?${params.toString()}`) // ดึงรายงาน
  const reports = data?.data || [] // รายการรายงาน

  // เปลี่ยนตัวกรองใน URL
  function go(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page') // เปลี่ยนแท็บ = กลับหน้า 1
    setParams(next)
  }

  return (
    <>
      {/* แถบแท็บ */}
      <div className="tabs" role="tablist" aria-label="สถานะรายงาน">
        {STATUS_TABS.map(([value, label]) => (
          <button key={label} type="button" role="tab" aria-selected={status === value} className={status === value ? 'is-active' : ''} onClick={() => go({ status: value })}>
            {label}
          </button>
        ))}
      </div>

      {/* error */}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {/* กำลังโหลด */}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}
      {/* ไม่มีรายงาน */}
      {data && reports.length === 0 && (
        <div className="empty empty-flag">
          <p className="empty-title">{status === '' ? 'ไม่มีรายงานที่รอตรวจสอบ' : 'ไม่พบรายงาน'}</p>
          {status === '' && <p>ทุกอย่างเรียบร้อย ไม่มีอะไรต้องตรวจ</p>}
        </div>
      )}

      {/* รายการรายงาน */}
      <ul className="rows">
        {reports.map((report) => <ReportCard key={report.id} report={report} onChanged={reload} />)}
      </ul>

      {/* ตัวเปลี่ยนหน้า */}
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

// การ์ดรายงาน 1 ใบ
function ReportCard({ report, onChanged }) {
  const [note, setNote] = useState('') // โน้ตของแอดมิน
  const [busy, setBusy] = useState(false) // กำลังทำรายการ
  const [error, setError] = useState('') // error
  const t = report.target // สิ่งที่ถูกรายงาน (ประกาศ/ผู้ใช้/แชท)
  const open = report.status === 'open' // ยังรอตรวจ
  const toast = useToast() // toast
  const confirm = useConfirm() // กล่องยืนยัน

  // ทำการลบ/ระงับก่อน (ถ้ามี) แล้วปิดเรื่อง ถ้าขั้นแรกพลาดจะไม่ปิด
  async function run(steps, closeAs, done) {
    setBusy(true)
    setError('')
    try {
      for (const step of steps) await step() // ทำขั้นตอนก่อนหน้าทีละขั้น
      await api.post(`/admin/reports/${report.id}/${closeAs}`, { note }) // ปิดเรื่อง (resolve / dismiss)
      onChanged() // โหลดใหม่
      toast(done) // แจ้งผล
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  // เหตุผลตั้งต้น = โน้ตที่แอดมินพิมพ์ไว้ หรือหัวข้อที่ถูกรายงาน (แก้ได้ในกล่อง)
  const reasonField = (hint) => ({ label: 'เหตุผล', placeholder: note || report.reason_label, hint })

  // ลบประกาศที่ถูกรายงาน แล้วปิดเรื่อง
  const deleteProduct = async () => {
    const res = await confirm({
      title: 'ลบประกาศ แล้วปิดเรื่อง?', // หัวข้อ
      message: `"${t.label}"\nเจ้าของจะได้รับแจ้งเตือนพร้อมเหตุผล`, // คำอธิบาย
      confirmLabel: 'ลบประกาศ', // ปุ่ม
      danger: true, // สีแดง
      reason: reasonField('เจ้าของประกาศจะเห็นข้อความนี้'), // ช่องเหตุผล
    })
    if (!res) return // ยกเลิก
    run([() => api.delete(`/admin/products/${t.id}`, { data: { reason: res.reason } })], 'resolve', `ลบประกาศ "${t.label}" และปิดเรื่องแล้ว`)
  }
  // ระงับบัญชี แล้วปิดเรื่อง
  const suspend = async (person) => {
    const res = await confirm({
      title: 'ระงับบัญชี แล้วปิดเรื่อง?', // หัวข้อ
      message: `${person.name} (${person.email})\nผู้ใช้จะถูกออกจากระบบทันที และประกาศจะถูกซ่อนจากตลาด`, // คำอธิบาย
      confirmLabel: 'ระงับบัญชี', // ปุ่ม
      danger: true, // สีแดง
      reason: reasonField('ผู้ใช้จะเห็นข้อความนี้ในแจ้งเตือน'), // ช่องเหตุผล
    })
    if (!res) return // ยกเลิก
    run([() => api.post(`/admin/users/${person.id}/suspend`, { reason: res.reason })], 'resolve', `ระงับบัญชี ${person.name} และปิดเรื่องแล้ว`)
  }
  const suspendUser = () => suspend({ id: t.id, name: t.label, email: t.email }) // ระงับผู้ใช้ที่ถูกรายงาน

  return (
    <li className="report-card">
      {/* แถวบน: ประเภท, เหตุผล, สถานะ, วันที่ */}
      <div className="report-top">
        <span className={`badge ${BADGE_CLASS.info}`}>
          {{ product: 'ประกาศ', user: 'บัญชี', conversation: 'แชท' }[t.type]}
        </span>
        <strong>{report.reason_label}</strong>
        <span className={`badge ${STATUS_BADGE[report.status]}`}>{STATUS_LABEL[report.status]}</span>
        <span className="card-meta report-date">{dateText(report.created_at)}</span>
      </div>

      {/* รายละเอียดสิ่งที่ถูกรายงาน (แสดงต่างกันตามประเภท) */}
      <p className="report-target">
        {t.type === 'product' ? (
          // ประกาศ: ชื่อ + ป้ายลบแล้ว + เจ้าของ
          <>
            {t.deleted ? <span>{t.label}</span> : <Link to={`/products/${t.id}`}>{t.label}</Link>}
            {t.deleted && <span className="badge badge-danger">ลบแล้ว</span>}
            {t.owner && <span className="card-meta"> เจ้าของ: <Link to={`/users/${t.owner.id}`}>{t.owner.name}</Link> ({t.owner.email})</span>}
          </>
        ) : t.type === 'conversation' ? (
          // แชท: ชื่อห้อง + ปุ่มดูบทสนทนา + ผู้ซื้อ/ผู้ขาย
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
          // บัญชีผู้ใช้: ชื่อ + อีเมล + ป้ายถูกระงับ
          <>
            {t.missing ? <span>{t.label}</span> : <Link to={`/users/${t.id}`}>{t.label}</Link>}
            {t.email && <span className="card-meta"> ({t.email})</span>}
            {t.suspended && <span className="badge badge-danger">ถูกระงับแล้ว</span>}
          </>
        )}
      </p>

      {/* รายละเอียดที่ผู้รายงานเขียน */}
      {report.details && <p className="report-details">“{report.details}”</p>}
      {/* ผู้รายงาน */}
      <p className="card-meta">ผู้รายงาน: {report.reporter.name} ({report.reporter.email})</p>

      {open ? (
        // ยังรอตรวจ: ช่องโน้ต + ปุ่มจัดการ
        <div className="report-handle">
          {/* ป้ายช่องโน้ต */}
          <label className="field-label" htmlFor={`note-${report.id}`}>โน้ตของแอดมิน (ไม่บังคับ)</label>
          {/* ช่องโน้ต */}
          <input id={`note-${report.id}`} className="field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ลบประกาศแล้ว / ตักเตือนผู้ใช้แล้ว" />
          {/* error */}
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="report-actions">
            {/* ลบประกาศ (รายงานประกาศที่ยังไม่ลบ) */}
            {t.type === 'product' && !t.deleted && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={deleteProduct}>ลบประกาศ แล้วปิดเรื่อง</button>
            )}
            {/* ระงับบัญชี (รายงานผู้ใช้ที่ยังไม่ถูกระงับ และไม่ใช่แอดมิน) */}
            {t.type === 'user' && !t.missing && !t.suspended && !t.is_admin && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={suspendUser}>ระงับบัญชี แล้วปิดเรื่อง</button>
            )}
            {/* ระงับผู้ซื้อ/ผู้ขาย (รายงานแชท) */}
            {t.type === 'conversation' && t.participants.filter((p) => !p.suspended && !p.is_admin).map((p) => (
              <button
                key={p.id} // key
                type="button" // ไม่ใช่ submit
                className="btn btn-danger" // สีแดง
                disabled={busy} // กำลังทำ
                onClick={() => suspend(p)} // ระงับคนนี้
              >
                ระงับ{p.role === 'buyer' ? 'ผู้ซื้อ' : 'ผู้ขาย'} แล้วปิดเรื่อง
              </button>
            ))}
            {/* ปิดเรื่องว่าดำเนินการแล้ว */}
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run([], 'resolve', 'ปิดเรื่องแล้ว')}>ปิดเรื่อง (ดำเนินการแล้ว)</button>
            {/* ปิดเรื่องว่าไม่พบความผิด */}
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run([], 'dismiss', 'ปิดเรื่องแล้ว (ไม่พบความผิด)')}>ไม่พบความผิด</button>
          </div>
        </div>
      ) : (
        // ปิดแล้ว: แสดงผู้ปิด วันที่ และโน้ต
        <p className="card-meta">
          ปิดโดย {report.handled_by || '-'}{report.handled_at ? ` เมื่อ ${dateText(report.handled_at)}` : ''}
          {report.admin_note ? ` · โน้ต: ${report.admin_note}` : ''}
        </p>
      )}
    </li>
  )
}
