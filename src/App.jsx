import { useEffect, useRef, useState } from 'react'
import api, { TOKEN_KEY, errorMessage } from './api'
import './App.css'

const DEFAULT_DOMAIN = 'kmutnb.ac.th' // พิมพ์แค่รหัสนักศึกษา จะต่อท้ายให้
const STUDENT_EMAIL = /^s\d{13}@kmutnb\.ac\.th$/
const COOLDOWN = 60 // ตรงกับ RESEND_COOLDOWN_SECONDS ใน AuthController

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

const normalizeEmail = (v) => {
  v = v.trim().toLowerCase()
  return v && !v.includes('@') ? `${v}@${DEFAULT_DOMAIN}` : v
}

// โลโก้ในกล่องสี่เหลี่ยมมนสีเข้ม
function GoogleLogo() {
  return (
    <svg className="g-logo" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/>
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
    </svg>
  )
}

function Mark() {
  return (
    <div className="mark" role="img" aria-label="SwapU">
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

export default function App() {
  const [step, setStep] = useState(() => (localStorage.getItem(TOKEN_KEY) ? 'loading' : 'email')) // loading | email | code | done
  const [input, setInput] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [user, setUser] = useState(null)
  const [msg, setMsg] = useState({ text: '', kind: '' })
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState(0)
  const codeRef = useRef(null)
  const googleButtonRef = useRef(null)

  // เปิดหน้าแล้วมี token เดิม ให้เช็คว่ายังใช้ได้ไหม
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
      .get('/me')
      .then((res) => {
        setUser(res.data)
        setStep('done')
      })
      .catch((err) => {
        if (err.response?.status === 401) localStorage.removeItem(TOKEN_KEY)
        setStep('email')
      })
  }, [])

  // โหลด Google Identity Services และแสดงปุ่ม Google เฉพาะหน้าเข้าสู่ระบบ
  useEffect(() => {
    if (step !== 'email' || !googleButtonRef.current) return

    if (!GOOGLE_CLIENT_ID) return

    let cancelled = false

    const initializeGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          if (!credential || busy) return
          setBusy(true)
          setMsg({ text: 'กำลังเข้าสู่ระบบด้วย Google…', kind: '' })

          try {
            // Backend ต้องตรวจสอบ Google ID token และตอบกลับ { token, user }
            const { data } = await api.post('/auth/google', { credential })
            if (!data?.token || !data?.user) {
              throw new Error('Backend ต้องตอบกลับ token และ user หลังยืนยัน Google สำเร็จ')
            }
            localStorage.setItem(TOKEN_KEY, data.token)
            setUser(data.user)
            setMsg({ text: '', kind: '' })
            setStep('done')
          } catch (err) {
            setMsg({
              text: errorMessage(err) || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ',
              kind: 'error',
            })
          } finally {
            setBusy(false)
          }
        },
      })

      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        type: 'standard',
        theme: 'filled_black',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        width: Math.min(400, Math.max(200, googleButtonRef.current.offsetWidth || 320)),
        logo_alignment: 'center',
      })
    }

    if (window.google?.accounts?.id) {
      initializeGoogle()
    } else {
      let script = document.querySelector('script[data-google-identity="true"]')
      if (!script) {
        script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        script.dataset.googleIdentity = 'true'
        document.head.appendChild(script)
      }

      script.addEventListener('load', initializeGoogle)
      script.addEventListener('error', () => {
        if (!cancelled) setMsg({ text: 'โหลด Google Sign-In ไม่สำเร็จ กรุณาลองใหม่', kind: 'error' })
      })
    }

    return () => {
      cancelled = true
    }
  }, [step, busy])

  // นับถอยหลังก่อนส่งรหัสซ้ำได้
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((l) => l - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  async function sendCode(target, fromResend = false) {
    if (busy) return
    if (!target) {
      setMsg({ text: 'กรอกอีเมลนักศึกษา มจพ. ก่อน', kind: 'error' })
      return
    }
    if (!STUDENT_EMAIL.test(target)) {
      setMsg({ text: 'ใช้ได้เฉพาะอีเมลนักศึกษา เช่น s6806021411163@kmutnb.ac.th', kind: 'error' })
      return
    }
    setBusy(true)
    setMsg({ text: 'กำลังส่งรหัส…', kind: '' })
    try {
      await api.post('/auth/request-otp', { email: target })
      setEmail(target)
      setCode('')
      setLeft(COOLDOWN)
      setMsg(fromResend ? { text: 'ส่งรหัสใหม่แล้ว', kind: 'ok' } : { text: '', kind: '' })
      setStep('code')
    } catch (err) {
      setMsg({ text: errorMessage(err), kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  async function verify(value) {
    if (busy) return
    if (!/^\d{6}$/.test(value)) {
      setMsg({ text: 'กรอกรหัสให้ครบ 6 หลัก', kind: 'error' })
      return
    }
    setBusy(true)
    setMsg({ text: 'กำลังตรวจรหัส…', kind: '' })
    try {
      const { data } = await api.post('/auth/verify-otp', { email, code: value })
      localStorage.setItem(TOKEN_KEY, data.token)
      setUser(data.user)
      setMsg({ text: '', kind: '' })
      setStep('done')
    } catch (err) {
      setMsg({ text: errorMessage(err), kind: 'error' })
      setCode('')
      codeRef.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    try {
      await api.post('/auth/logout')
    } catch {
      // token หมดอายุหรือถูกลบแล้ว ถือว่าออกจากระบบอยู่ดี
    }
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
    setInput('')
    setMsg({ text: '', kind: '' })
    setBusy(false)
    setStep('email')
  }

  function onCodeChange(e) {
    const v = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(v)
    if (v.length === 6) verify(v)
  }

  return (
    <div className="frame">
      <a className="back" href="#">กลับหน้าหลัก</a>

      <main className="center">
        <Mark />

        {step === 'email' && (
          <form
            key="email"
            className="step"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              sendCode(normalizeEmail(input))
            }}
          >
            <h1 className="title">ยินดีต้อนรับสู่ SwapU</h1>
            <p className="sub">ตลาดซื้อ ขาย เช่า ของนักศึกษา มจพ.</p>
            <ul className="chips" aria-hidden="true">
              <li>ซื้อ</li>
              <li>ขาย</li>
              <li>เช่า</li>
            </ul>

            <label className="field-label" htmlFor="email">อีเมลนักศึกษา มจพ.</label>
            <input
              id="email"
              className="field"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="เช่น s6806021411163"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoFocus
            />
            <p className={`msg ${msg.kind}`} role="alert" aria-live="polite">{msg.text}</p>

            <button className="btn-primary" type="submit" disabled={busy}>
              ส่งรหัสไปที่อีเมล
            </button>

            <div className="divider"><span>หรือ</span></div>

            {!GOOGLE_CLIENT_ID ? (
              <button
                className="btn-secondary"
                type="button"
                onClick={() =>
                  setMsg({
                    text: 'ยังไม่ได้ตั้งค่า VITE_GOOGLE_CLIENT_ID ใน .env',
                    kind: 'error',
                  })
                }
              >
                <GoogleLogo />
                เข้าสู่ระบบด้วย Google
              </button>
            ) : (
              <div className="google-wrap">
                <span className="btn-secondary google-visual" aria-hidden="true">
                  <GoogleLogo />
                  เข้าสู่ระบบด้วย Google
                </span>
                {/* ปุ่มจริงของ Google วางโปร่งใสทับด้านบน เพื่อให้คลิกได้ตามปกติ */}
                <div ref={googleButtonRef} className="google-slot" />
              </div>
            )}

            <p className="legal">
              ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เราจะส่งรหัส 6 หลักให้ ไม่ต้องจำรหัสผ่าน
              <br />
              หรือเข้าสู่ระบบด้วยบัญชี Google นักศึกษา มจพ.
            </p>
          </form>
        )}

        {step === 'code' && (
          <form
            key="code"
            className="step"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              verify(code)
            }}
          >
            <h1 className="title">กรอกรหัส 6 หลัก</h1>
            <p className="sub">ส่งไปที่ {email} แล้ว ใช้ได้ 10 นาที</p>

            <label className="field-label" htmlFor="code">รหัสยืนยัน</label>
            <input
              id="code"
              ref={codeRef}
              className="field otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="••••••"
              value={code}
              onChange={onCodeChange}
              autoFocus
            />
            <p className={`msg ${msg.kind}`} role="alert" aria-live="polite">{msg.text}</p>

            <button className="btn-primary" type="submit" disabled={busy}>เข้าสู่ระบบ</button>

            <div className="row">
              <button
                className="link"
                type="button"
                disabled={left > 0 || busy}
                onClick={() => sendCode(email, true)}
              >
                {left > 0 ? `ส่งรหัสอีกครั้ง (${left})` : 'ส่งรหัสอีกครั้ง'}
              </button>
              <button
                className="link"
                type="button"
                onClick={() => {
                  setMsg({ text: '', kind: '' })
                  setStep('email')
                }}
              >
                เปลี่ยนอีเมล
              </button>
            </div>
          </form>
        )}

        {step === 'done' && user && (
          <div key="done" className="step">
            <h1 className="title">เข้าสู่ระบบแล้ว</h1>
            <p className="sub">ใช้งาน SwapU ได้เลย</p>
            <div className="who">
              <b>{user.name}</b>
              <span>{user.email}</span>
            </div>
            <button className="btn-primary" type="button" disabled={busy} onClick={logout}>
              ออกจากระบบ
            </button>
          </div>
        )}

        {step === 'loading' && <p className="sub">กำลังตรวจสอบ…</p>}
      </main>
    </div>
  )
}