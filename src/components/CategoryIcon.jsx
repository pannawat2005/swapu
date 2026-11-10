// ไอคอนเส้นสำหรับ chip หมวดหมู่ ผูกกับ slug ของหมวดที่ seed ไว้ หมวดที่แอดมินเพิ่มเองใช้ไอคอนป้ายราคา
const PATHS = {
  books: <path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5zM5 17a3 3 0 0 1 3-3h10" />,
  'study-supplies': <path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19l-4 1zM14 7l3 3" />,
  electronics: <path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0V7zM12 16v5" />,
  clothing: <path d="M8 4L3.5 7l2 3.5L8 9.5V20h8V9.5l2.5 1 2-3.5L16 4a4 4 0 0 1-8 0z" />,
  furniture: <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3v-5zM6 18v2M18 18v2" />,
  other: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />,
}
const FALLBACK = <path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5L21 12l-8.5 8.5-9-8zM8 8h.01" />

export default function CategoryIcon({ slug }) {
  return (
    <svg className="chip-icon" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[slug] || FALLBACK}
    </svg>
  )
}
