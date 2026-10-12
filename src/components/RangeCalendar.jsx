import { useMemo, useState } from 'react'

const MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
]
const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
const MAX_MONTHS_AHEAD = 12

const pad = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const toIso = (date) => iso(date.getFullYear(), date.getMonth(), date.getDate())
const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return toIso(d)
}
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000)

// ปฏิทินเลือกช่วงวันเช่า: กดวันเริ่ม แล้วกดวันคืน วันที่ผ่านไปแล้วหรือถูกจองแล้วกดไม่ได้
// today / booked มาจากเซิร์ฟเวอร์ (เวลาไทย) เพื่อให้ตรงกับที่เซิร์ฟเวอร์ตรวจ
export default function RangeCalendar({ today, booked, maxDays, value, onChange }) {
  const todayDate = parse(today)
  const [view, setView] = useState({ y: todayDate.getFullYear(), m: todayDate.getMonth() })
  const [hint, setHint] = useState('')
  const { start, end } = value

  const blocked = useMemo(() => {
    const set = new Set()
    booked.forEach((range) => {
      for (let d = range.start_date; d <= range.end_date; d = addDays(d, 1)) set.add(d)
    })
    return set
  }, [booked])

  function pick(day) {
    setHint('')
    // เริ่มใหม่: ยังไม่เลือกอะไร / เลือกครบแล้ว / กดวันก่อนวันเริ่ม
    if (!start || end || day < start) {
      onChange({ start: day, end: null })
      return
    }
    if (diffDays(start, day) + 1 > maxDays) {
      setHint(`เช่าได้ไม่เกิน ${maxDays} วันต่อครั้ง`)
      onChange({ start: day, end: null })
      return
    }
    for (let d = start; d <= day; d = addDays(d, 1)) {
      if (blocked.has(d)) {
        setHint('ช่วงที่เลือกมีวันที่ถูกจองแล้ว')
        onChange({ start: day, end: null })
        return
      }
    }
    onChange({ start, end: day })
  }

  const monthIndex = view.y * 12 + view.m
  const nowIndex = todayDate.getFullYear() * 12 + todayDate.getMonth()
  const go = (delta) => {
    const next = monthIndex + delta
    setView({ y: Math.floor(next / 12), m: next % 12 })
  }

  const firstWeekday = new Date(view.y, view.m, 1).getDay()
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate()
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => iso(view.y, view.m, i + 1)),
  ]

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" aria-label="เดือนก่อนหน้า" disabled={monthIndex <= nowIndex} onClick={() => go(-1)}>‹</button>
        <strong aria-live="polite">{MONTHS[view.m]} {view.y + 543}</strong>
        <button type="button" className="cal-nav" aria-label="เดือนถัดไป" disabled={monthIndex >= nowIndex + MAX_MONTHS_AHEAD} onClick={() => go(1)}>›</button>
      </div>

      <div className="cal-grid" role="grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-weekday" aria-hidden="true">{w}</span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />
          const past = day < today
          const isBooked = blocked.has(day)
          const selected = start && day >= start && day <= (end || start)
          const classes = [
            'cal-day',
            past && 'is-past',
            isBooked && 'is-booked',
            selected && 'is-selected',
            day === start && 'is-start',
            day === (end || start) && 'is-end',
            day === today && 'is-today',
          ].filter(Boolean).join(' ')
          return (
            <button
              key={day}
              data-date={day}
              type="button"
              className={classes}
              disabled={past || isBooked}
              aria-pressed={Boolean(selected)}
              aria-label={`${Number(day.slice(8))} ${MONTHS[view.m]} ${view.y + 543}${isBooked ? ' (ถูกจองแล้ว)' : ''}`}
              onClick={() => pick(day)}
            >
              {Number(day.slice(8))}
            </button>
          )
        })}
      </div>

      <div className="cal-legend" aria-hidden="true">
        <span><i className="dot dot-free" /> ว่าง</span>
        <span><i className="dot dot-booked" /> ถูกจองแล้ว</span>
        <span><i className="dot dot-sel" /> ที่เลือก</span>
      </div>
      {hint && <p className="msg error" role="alert">{hint}</p>}
    </div>
  )
}
