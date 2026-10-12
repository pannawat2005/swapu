export function GoogleLogo() {
  return (
    <svg className="g-logo" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/>
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
    </svg>
  )
}

export function Mark({ className = 'mark' }) {
  return (
    <div className={className} role="img" aria-label="SwapU">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="8" y="14" width="30" height="30" rx="9" fill="#ffd84d" />
        <rect x="22" y="22" width="32" height="32" rx="9" fill="#5b6cff" />
        <g fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 35h18m0 0l-5-5m5 5l-5 5" />
          <path d="M46 46H30m0 0l5-5m-5 5l5 5" transform="translate(0 1)" />
        </g>
      </svg>
    </div>
  )
}
