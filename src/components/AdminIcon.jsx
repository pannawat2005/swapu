// ไอคอนเส้นของหน้าแอดมิน (เมนูข้างและการ์ด KPI)
const PATHS = {
  overview: <><rect x="3.5" y="3.5" width="7" height="8" rx="2" /><rect x="13.5" y="3.5" width="7" height="5" rx="2" /><rect x="13.5" y="11.5" width="7" height="9" rx="2" /><rect x="3.5" y="14.5" width="7" height="6" rx="2" /></>,
  users: <><circle cx="9" cy="8" r="3.4" /><path d="M2.8 20c.6-3.6 3.1-5.4 6.2-5.4s5.6 1.8 6.2 5.4" /><path d="M16 4.8a3.4 3.4 0 0 1 0 6.4M18 14.8c1.8.7 2.9 2.4 3.2 5.2" /></>,
  products: <><path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4v-9z" /><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9" /></>,
  reports: <><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></>,
  orders: <><rect x="3" y="6" width="18" height="12" rx="3" /><circle cx="12" cy="12" r="2.6" /><path d="M6.5 9.5v.01M17.5 14.5v.01" /></>,
  pricing: <><path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5L21 12l-8.5 8.5-9-8z" /><path d="M8 8v.01" /></>,
  promo: <><path d="M4 10v4h3l7 4V6L7 10H4z" /><path d="M17.5 9a4.5 4.5 0 0 1 0 6" /></>,
  categories: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><circle cx="17" cy="17" r="3.5" /></>,
  rentals: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  revenue: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.2 9.6c.5-.9 1.5-1.4 2.8-1.4 1.6 0 2.8.8 2.8 2s-1.1 1.7-2.8 2c-1.7.3-2.9.9-2.9 2.1s1.3 2.1 3 2.1c1.2 0 2.3-.5 2.9-1.4" /></>,
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
}

export default function AdminIcon({ name, className = 'ai' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}
