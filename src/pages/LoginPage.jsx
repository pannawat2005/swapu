import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import api, { errorMessage } from '../api'
import { useAuth } from '../auth/authContext'
import { GoogleLogo, Mark } from '../components/Brand'
import ThemeToggle from '../components/ThemeToggle'

const DEFAULT_DOMAIN = 'email.kmutnb.ac.th' // พิมพ์แค่รหัสนักศึกษา จะต่อท้ายให้
const STUDENT_EMAIL = /^s\d{13}@(email\.)?kmutnb\.ac\.th$/ // ตรงกับ student_email_pattern ใน config/swapu.php
const COOLDOWN = 60 // ตรงกับ RESEND_COOLDOWN_SECONDS ใน AuthController

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

// อีเมลส่วนตัวสำหรับทดสอบ ใช้เฉพาะตอน npm run dev (ตรงกับ TEST_EMAILS ฝั่งหลังบ้านที่ใช้ได้เฉพาะ APP_ENV=local)
const TEST_EMAILS = import.meta.env.DEV
  ? (import.meta.env.VITE_TEST_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  : []

const normalizeEmail = (v) => {
  v = v.trim().toLowerCase()
  return v && !v.includes('@') ? `${v}@${DEFAULT_DOMAIN}` : v
}

export default function LoginPage() {
  const { user, login } = useAuth()
  const location = useLocation()
  const [step, setStep] = useState('email') // email | code
  const [input, setInput] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState(() =>
    new URLSearchParams(location.search).has('suspended')
      ? { text: 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ', kind: 'error' }
      : { text: '', kind: '' },
  )
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState(0)
  const codeRef = useRef(null)
  const googleButtonRef = useRef(null)

  // โหลด Google Identity Services และแสดงปุ่ม Google เฉพาะหน้ากรอกอีเมล
  useEffect(() => {
    if (step !== 'email' || !googleButtonRef.current || !GOOGLE_CLIENT_ID) return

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
            const { data } = await api.post('/auth/google', { credential })
            if (!data?.token || !data?.user) {
              throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ครบ')
            }
            login(data.token, data.user)
          } catch (err) {
            setMsg({
              text: errorMessage(err) || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ',
              kind: 'error',
            })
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
  }, [step, busy, login])

  // นับถอยหลังก่อนส่งรหัสซ้ำได้
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((l) => l - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  // ล็อกอินแล้ว กลับไปหน้าที่ตั้งใจจะเข้า (หรือหน้าตลาด)
  if (user) return <Navigate to={location.state?.from?.pathname || '/'} replace />

  async function sendCode(target, fromResend = false) {
    if (busy) return
    if (!target) {
      setMsg({ text: 'กรอกอีเมลนักศึกษา มจพ. ก่อน', kind: 'error' })
      return
    }
    if (!STUDENT_EMAIL.test(target) && !TEST_EMAILS.includes(target)) {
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
      login(data.token, data.user)
    } catch (err) {
      setMsg({ text: errorMessage(err), kind: 'error' })
      setCode('')
      setBusy(false)
      codeRef.current?.focus()
    }
  }

  function onCodeChange(e) {
    const v = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(v)
    if (v.length === 6) verify(v)
  }

  return (
    <div className="frame">
      <ThemeToggle className="theme-toggle-float" />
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
                  setMsg({ text: 'ยังไม่ได้ตั้งค่า VITE_GOOGLE_CLIENT_ID ใน .env', kind: 'error' })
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
            <Link to="/admin-login" className="link admin-entry">สำหรับผู้ดูแลระบบ</Link>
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
      </main>
    </div>
  )
}
