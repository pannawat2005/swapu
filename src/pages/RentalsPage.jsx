import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { startChat } from '../chat'
import api, { errorMessage } from '../api'
import ReviewForm from '../components/ReviewForm'
import { Stars } from '../components/Stars'
import { useApi } from '../useApi'
import { bangkokToday, baht, thaiDate } from '../utils'

const STATUS = {
  pending: { label: 'รอเจ้าของตอบรับ', badge: 'badge-warn' },
  approved: { label: 'เจ้าของรับแล้ว', badge: 'badge-ok' },
  picked_up: { label: 'กำลังเช่าอยู่', badge: 'badge-info' },
  returned: { label: 'คืนของแล้ว', badge: 'badge-muted' },
  rejected: { label: 'ถูกปฏิเสธ', badge: 'badge-muted' },
  cancelled: { label: 'ยกเลิกแล้ว', badge: 'badge-muted' },
}

const ACTIONS = {
  approve: { label: 'รับคำขอ', primary: true },
  reject: { label: 'ปฏิเสธ', danger: true, confirm: 'ปฏิเสธคำขอเช่านี้ใช่ไหม' },
  cancel: { label: 'ยกเลิก', danger: true, confirm: 'ยกเลิกรายการเช่านี้ใช่ไหม' },
  pickup: { label: 'ส่งมอบของแล้ว', primary: true },
  return: { label: 'รับของคืนแล้ว', primary: true },
}

export default function RentalsPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'requests' ? 'requests' : 'mine'
  const { data, error, loading, reload } = useApi(tab === 'requests' ? '/my/rental-requests' : '/my/rentals')
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')
  const today = bangkokToday()

  async function act(rental, action) {
    const meta = ACTIONS[action]
    if (meta.confirm && !window.confirm(meta.confirm)) return
    setBusyId(rental.id)
    setActionError('')
    try {
      await api.post(`/rentals/${rental.id}/${action}`)
      reload()
    } catch (err) {
      setActionError(errorMessage(err))
      reload()
    } finally {
      setBusyId(null)
    }
  }

  async function openChat(productId) {
    setActionError('')
    try {
      navigate(`/chats/${await startChat(productId)}`)
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  const rentals = data?.data || []

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">การเช่า</h1>
        <p className="page-sub">ติดตามสถานะและวันคืนของ หรือตอบรับคำขอเช่าสินค้าของคุณ</p>
      </div>

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'is-active' : ''} onClick={() => setParams({})}>
          ที่ฉันเช่า
        </button>
        <button type="button" role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'is-active' : ''} onClick={() => setParams({ tab: 'requests' })}>
          คำขอเช่าสินค้าของฉัน
        </button>
      </div>

      {(error || actionError) && <p className="notice notice-error" role="alert">{actionError || error}</p>}
      {loading && !data && <p className="page-sub">กำลังโหลด…</p>}

      {data && rentals.length === 0 && (
        <div className="empty empty-rentals">
          <p className="empty-title">{tab === 'mine' ? 'คุณยังไม่ได้เช่าอะไร' : 'ยังไม่มีคำขอเช่าสินค้าของคุณ'}</p>
          {tab === 'mine' && <Link to="/?type=rent" className="btn btn-primary">ดูสินค้าให้เช่า</Link>}
        </div>
      )}

      <ul className="rows">
        {rentals.map((rental) => {
          // เลยกำหนดคืน: ยังไม่บันทึกว่าคืน แต่วันคืนผ่านไปแล้ว (เวลาไทย) — แสดงอย่างเดียว ไม่เปลี่ยนสถานะในระบบ
          const overdue = rental.status === 'picked_up' && rental.end_date < today
          const status = overdue ? { label: 'เลยกำหนดคืน', badge: 'badge-danger' } : STATUS[rental.status]
          const party = tab === 'mine' ? rental.owner : rental.renter
          const role = tab === 'mine' ? 'เจ้าของ' : 'ผู้เช่า'
          return (
            <li key={rental.id} className="rental">
              <div className="rental-top">
                {rental.product.image ? (
                  <img className="thumb thumb-sm" src={rental.product.image} alt="" />
                ) : (
                  <div className="thumb thumb-sm thumb-empty">ไม่มีรูป</div>
                )}
                <div className="row-main">
                  {rental.product.deleted ? (
                    <span className="row-title">{rental.product.title} (ประกาศถูกลบแล้ว)</span>
                  ) : (
                    <Link to={`/products/${rental.product.id}`} className="row-title">{rental.product.title}</Link>
                  )}
                  <p className="card-meta">{role}: <Link to={`/users/${party.id}`}>{party.name}</Link></p>
                  {party.contact && <p className="contact-line">ติดต่อ: {party.contact}</p>}
                </div>
                <span className={`badge ${status.badge}`}>{status.label}</span>
              </div>

              <dl className="rental-facts">
                <div><dt>ช่วงเช่า</dt><dd>{thaiDate(rental.start_date)} – {thaiDate(rental.end_date)} ({rental.days} วัน)</dd></div>
                <div><dt>ค่าเช่า</dt><dd>{baht(rental.price_per_day)} × {rental.days} = {baht(rental.rent_total)}</dd></div>
                <div><dt>มัดจำ</dt><dd>{baht(rental.deposit)}</dd></div>
                <div><dt>ยอดรวม</dt><dd><strong>{baht(rental.total_amount)}</strong></dd></div>
              </dl>

              {tab === 'mine' && rental.status === 'approved' && (
                <p className="card-meta">เจ้าของรับแล้ว นัดรับของกับเจ้าของก่อนถึงวันที่ {thaiDate(rental.start_date)}</p>
              )}
              {rental.status === 'picked_up' && !overdue && tab === 'mine' && (
                <p className="card-meta">อย่าลืมคืนของภายในวันที่ {thaiDate(rental.end_date)}</p>
              )}
              {overdue && (
                <p className="notice notice-error rental-overdue" role="status">
                  {tab === 'mine'
                    ? `เลยกำหนดคืนตั้งแต่ ${thaiDate(rental.end_date)} กรุณาติดต่อเจ้าของเพื่อคืนของ`
                    : `ผู้เช่าเลยกำหนดคืนตั้งแต่ ${thaiDate(rental.end_date)} ได้ของคืนแล้วกด "รับของคืนแล้ว"`}
                </p>
              )}

              {rental.my_review && (
                <p className="card-meta my-review">
                  คุณให้ <Stars value={rental.my_review.rating} />
                  {rental.my_review.comment ? ` “${rental.my_review.comment}”` : ''}
                </p>
              )}
              {rental.can_review && (
                <ReviewForm endpoint={`/rentals/${rental.id}/review`} formId={`rental-${rental.id}`} name={party.name} onDone={reload} />
              )}

              {tab === 'mine' && !rental.product.deleted && ['pending', 'approved', 'picked_up'].includes(rental.status) && (
                <div className="rental-actions">
                  <button type="button" className="btn btn-outline" onClick={() => openChat(rental.product.id)}>แชทกับเจ้าของ</button>
                </div>
              )}

              {rental.actions.length > 0 && (
                <div className="rental-actions">
                  {rental.actions.map((action) => {
                    const meta = ACTIONS[action]
                    return (
                      <button
                        key={action}
                        type="button"
                        className={`btn ${meta.primary ? 'btn-primary' : meta.danger ? 'btn-danger' : 'btn-outline'}`}
                        disabled={busyId === rental.id}
                        onClick={() => act(rental, action)}
                      >
                        {meta.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
