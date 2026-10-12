import { useState } from 'react'

// แสดงคะแนนเฉลี่ยเป็นดาว (ไม่มีรีวิว = แสดงข้อความแทน)
export function Stars({ value, count }) {
  if (value === null || value === undefined) return <span className="stars-none">ยังไม่มีรีวิว</span>

  const filled = Math.round(value)
  return (
    <span className="stars" role="img" aria-label={`คะแนน ${value} จาก 5${count != null ? ` (${count} รีวิว)` : ''}`}>
      <span aria-hidden="true">
        {'★'.repeat(filled)}
        <span className="stars-off">{'★'.repeat(5 - filled)}</span>
      </span>
      <b aria-hidden="true">{Number(value).toFixed(1)}</b>
      {count != null && <span className="stars-count" aria-hidden="true">({count})</span>}
    </span>
  )
}

// ช่องเลือกคะแนน 1-5 ดาว (ใช้เมาส์หรือคีย์บอร์ดก็ได้)
export function StarInput({ value, onChange, label = 'คะแนน' }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value

  return (
    <div className="star-input" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ดาว`}
          className={n <= shown ? 'is-on' : ''}
          onMouseEnter={() => setHover(n)}
          onFocus={() => setHover(n)}
          onBlur={() => setHover(0)}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  )
}
