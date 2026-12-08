// ============================================================================
// ไฟล์: swapu-web/src/pages/LoginPage.jsx
// หน้าที่: หน้า "เข้าสู่ระบบ" ของนักศึกษา มี 2 วิธี
//         1) กรอกรหัสนักศึกษา -> ระบบส่งรหัส OTP 6 หลักไปทางอีเมล -> กรอกรหัส (ส่งใหม่ได้ทุก 60 วินาที)
//         2) ปุ่ม "เข้าสู่ระบบด้วย Google" (บัญชีอีเมลมหาวิทยาลัย)
//         ล็อกอินครั้งแรกระบบสร้างบัญชีให้อัตโนมัติ
// URL: /login   (บัญชีถูกระงับจะถูกส่งมาที่ /login?suspended=1)
// API ที่ใช้: POST /api/auth/request-otp, POST /api/auth/verify-otp, POST /api/auth/google
// ============================================================================
import { useEffect, useRef, useState } from 'react' // hook ของ React
import { Link, Navigate, useLocation } from 'react-router-dom' // ลิงก์, เปลี่ยนหน้า, URL ปัจจุบัน
import api, { errorMessage } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useAuth } from '../auth/authContext' // สถานะล็อกอิน
import { GoogleLogo, Mark } from '../components/Brand' // โลโก้ Google, โลโก้ SwapU
import LoginArt from '../components/LoginArt' // ภาพประกอบ
import OtpInput from '../components/OtpInput' // ช่องกรอกรหัส 6 หลัก
import ThemeToggle from '../components/ThemeToggle' // ปุ่มสลับธีม

const DEFAULT_DOMAIN = 'email.kmutnb.ac.th' // พิมพ์แค่รหัสนักศึกษา จะต่อท้ายให้ (และเป็น hd ของ Google)
const STUDENT_ID_INPUT = /^s?(\d{13})$/ // พิมพ์ s นำหน้าหรือไม่ก็ได้ ส่งไปหลังบ้านเป็น s + เลข 13 หลักเสมอ
const UNI_DOMAIN = /@(email\.)?kmutnb\.ac\.th$/ // วางอีเมลมหาวิทยาลัยเต็มมา ตัดโดเมนทิ้งให้
const STUDENT_EMAIL = /^s\d{13}@(email\.)?kmutnb\.ac\.th$/ // ตรงกับ student_email_pattern ใน config/swapu.php
const COOLDOWN = 60 // ตรงกับ RESEND_COOLDOWN_SECONDS ใน AuthController

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '' // Client ID ของ Google (ตั้งใน .env)

// อีเมลส่วนตัวสำหรับทดสอบ ใช้เฉพาะตอน npm run dev (ตรงกับ TEST_EMAILS ฝั่งหลังบ้านที่ใช้ได้เฉพาะ APP_ENV=local)
const TEST_EMAILS = import.meta.env.DEV
  ? (import.meta.env.VITE_TEST_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  : []

// ช่องกรอกรับแค่รหัสนักศึกษา (โดเมนแสดงเป็น suffix): ตัดช่องว่าง ตัวเล็ก
// ถ้าวางอีเมลมหาวิทยาลัยเต็มมาให้ตัดโดเมนทิ้ง ส่วนอีเมลอื่นเก็บไว้ตามที่พิมพ์ (ใช้ได้เฉพาะอีเมลทดสอบตอน dev)
const cleanInput = (v) => v.toLowerCase().replace(/\s/g, '').replace(UNI_DOMAIN, '')

// แปลงค่าที่กรอกเป็นอีเมลที่จะส่งไปหลังบ้าน หรือคืน { error } เป็นข้อความภาษาไทย
function toLoginEmail(value) {
  if (!value) return { error: 'กรอกรหัสนักศึกษาก่อน' } // ว่าง
  // มี @ = อีเมลเต็ม: ใช้ได้เฉพาะอีเมลทดสอบ
  if (value.includes('@')) {
    return TEST_EMAILS.includes(value) ? { email: value } : { error: 'ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เท่านั้น' }
  }
  const m = STUDENT_ID_INPUT.exec(value) // ตรวจรูปแบบรหัสนักศึกษา
  if (!m) return { error: 'รหัสนักศึกษาต้องเป็นตัวเลข 13 หลัก จะมี s นำหน้าหรือไม่ก็ได้ เช่น s6801234567890' } // ผิดรูปแบบ
  return { email: `s${m[1]}@${DEFAULT_DOMAIN}` } // ต่อโดเมนให้
}

export default function LoginPage() {
  const { user, login } = useAuth() // ผู้ใช้ปัจจุบัน + ฟังก์ชันบันทึกการล็อกอิน
  const location = useLocation() // URL ปัจจุบัน
  const [step, setStep] = useState('email') // email | code
  const [input, setInput] = useState('') // ค่าในช่องรหัสนักศึกษา
  const [email, setEmail] = useState('') // อีเมลที่ส่งรหัสไปแล้ว
  const [code, setCode] = useState('') // รหัส OTP ที่กรอก
  const [invalid, setInvalid] = useState(false) // ช่องรหัสนักศึกษาผิด (ขอบแดง)
  // ข้อความแจ้ง (ถ้ามาจาก ?suspended แสดงว่าบัญชีถูกระงับ)
  const [msg, setMsg] = useState(() =>
    new URLSearchParams(location.search).has('suspended')
      ? { text: 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ', kind: 'error' }
      : { text: '', kind: '' },
  )
  const [busy, setBusy] = useState(false) // กำลังส่งคำขอ
  const [verifying, setVerifying] = useState(false) // กำลังตรวจรหัส (ปุ่มแสดง spinner)
  const [codeError, setCodeError] = useState(false) // รหัสผิด: ขอบแดง + เขย่า
  const [shake, setShake] = useState(0) // เปลี่ยนค่าเพื่อเล่นอนิเมชันเขย่าใหม่ทุกครั้งที่ผิด
  const [left, setLeft] = useState(0) // วินาทีที่เหลือก่อนขอรหัสใหม่ได้
  const googleButtonRef = useRef(null) // จุดวางปุ่ม Google จริง

  // โหลด Google Identity Services และแสดงปุ่ม Google เฉพาะหน้ากรอกอีเมล
  useEffect(() => {
    if (step !== 'email' || !googleButtonRef.current || !GOOGLE_CLIENT_ID) return // ไม่ต้องแสดงปุ่ม

    let cancelled = false // ธงยกเลิก

    // ตั้งค่า Google และวาดปุ่ม
    const initializeGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID, // Client ID
        // จำกัดหน้าเลือกบัญชีให้เป็นบัญชีนักศึกษา (เป็นแค่คำใบ้ หลังบ้านตรวจโดเมนซ้ำเสมอ)
        // ตอน dev ที่ตั้งอีเมลทดสอบไว้ไม่ส่ง hd เพื่อให้เลือกบัญชีทดสอบส่วนตัวได้
        ...(TEST_EMAILS.length ? {} : { hd: DEFAULT_DOMAIN }),
        // Google ส่ง credential (ID token) กลับมาหลังเลือกบัญชี
        callback: async ({ credential }) => {
          if (!credential || busy) return
          setBusy(true)
          setMsg({ text: 'กำลังเข้าสู่ระบบด้วย Google…', kind: '' })

          try {
            const { data } = await api.post('/auth/google', { credential }) // ส่ง token ให้หลังบ้านตรวจ
            if (!data?.token || !data?.user) {
              throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ครบ')
            }
            login(data.token, data.user) // ล็อกอินสำเร็จ
          } catch (err) {
            setMsg({
              text: errorMessage(err) || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ',
              kind: 'error',
            })
            setBusy(false)
          }
        },
      })

      googleButtonRef.current.innerHTML = '' // ล้างปุ่มเก่า
      // วาดปุ่มจริงของ Google
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        type: 'standard',
        theme: 'filled_black',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        width: Math.min(400, Math.max(200, googleButtonRef.current.offsetWidth || 320)), // กว้าง 200-400px
        logo_alignment: 'center',
      })
    }

    if (window.google?.accounts?.id) {
      // สคริปต์ Google โหลดแล้ว
      initializeGoogle()
    } else {
      // ยังไม่โหลด: ใส่ <script> ของ Google
      let script = document.querySelector('script[data-google-identity="true"]')
      if (!script) {
        script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        script.dataset.googleIdentity = 'true'
        document.head.appendChild(script)
      }

      script.addEventListener('load', initializeGoogle) // โหลดเสร็จแล้วตั้งค่า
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
    const t = setTimeout(() => setLeft((l) => l - 1), 1000) // ลดทีละ 1 วินาที
    return () => clearTimeout(t)
  }, [left])

  // ล็อกอินแล้ว กลับไปหน้าที่ตั้งใจจะเข้า (หรือหน้าตลาด)
  if (user) return <Navigate to={location.state?.from?.pathname || '/'} replace />

  // ขอรหัส OTP (fromResend = กดส่งรหัสใหม่)
  async function sendCode(target, fromResend = false) {
    if (busy) return
    // ตรวจอีเมลก่อนส่ง
    if (!STUDENT_EMAIL.test(target) && !TEST_EMAILS.includes(target)) {
      setInvalid(true)
      setMsg({ text: 'รหัสนักศึกษาไม่ถูกต้อง', kind: 'error' })
      return
    }
    setBusy(true)
    setMsg({ text: 'กำลังส่งรหัส…', kind: '' })
    try {
      await api.post('/auth/request-otp', { email: target }) // ขอรหัส
      setEmail(target) // จำอีเมล
      setCode('') // ล้างรหัสเก่า
      setCodeError(false)
      setLeft(COOLDOWN) // เริ่มนับถอยหลัง 60 วินาที
      setMsg(fromResend ? { text: 'ส่งรหัสใหม่แล้ว', kind: 'ok' } : { text: '', kind: '' })
      setStep('code') // ไปขั้นกรอกรหัส
    } catch (err) {
      setMsg({ text: errorMessage(err), kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  // ตรวจรหัส OTP
  async function verify(value) {
    if (busy) return
    // ยังไม่ครบ 6 หลัก
    if (!/^\d{6}$/.test(value)) {
      setMsg({ text: 'กรอกรหัสให้ครบ 6 หลัก', kind: 'error' })
      return
    }
    setBusy(true)
    setVerifying(true)
    setCodeError(false)
    setMsg({ text: '', kind: '' })
    try {
      const { data } = await api.post('/auth/verify-otp', { email, code: value }) // ส่งรหัสให้ตรวจ
      login(data.token, data.user) // สำเร็จ: ล็อกอิน
    } catch (err) {
      // รหัสผิด: ข้อความแดงใต้ช่อง ขอบแดง เขย่า ล้างค่า แล้ว OtpInput โฟกัสช่องแรกเอง (ค่าว่าง + ไม่ disabled)
      setMsg({ text: errorMessage(err), kind: 'error' })
      setCodeError(true)
      setShake((n) => n + 1)
      setCode('')
      setVerifying(false)
      setBusy(false)
    }
  }

  // พิมพ์รหัส OTP (ครบ 6 หลักตรวจทันที)
  function onCodeChange(next) {
    setCode(next)
    // เริ่มพิมพ์ใหม่หลังรหัสผิด: ล้างสถานะผิด
    if (codeError && next) {
      setCodeError(false)
      setMsg({ text: '', kind: '' })
    }
    if (next.length === 6) verify(next) // ครบแล้วตรวจเลย
  }

  // ตรวจรูปแบบรหัสนักศึกษาก่อนส่ง (ข้อความบอกรูปแบบที่ถูกต้อง)
  function submitEmail(e) {
    e.preventDefault()
    const { email: target, error } = toLoginEmail(cleanInput(input)) // แปลงเป็นอีเมล
    if (error) {
      setInvalid(true)
      setMsg({ text: error, kind: 'error' })
      return
    }
    sendCode(target) // ขอรหัส
  }

  return (
    <div className="frame login-frame">
      {/* ปุ่มธีมลอยมุมจอ */}
      <ThemeToggle className="theme-toggle-float" />
      {/* แบ่ง 2 ฝั่ง */}
      <div className="login-split">
        {/* ฝั่งซ้าย: แนะนำเว็บ */}
        <aside className="login-brand" aria-label="เกี่ยวกับ SwapU">
          <Mark className="brand-mark" />
          {/* หัวข้อ */}
          <h2 className="login-headline">
            <span className="headline-line">ซื้อ ขาย เช่า ของมือสอง</span>{' '}
            <span className="headline-line">กับเพื่อนในมหาวิทยาลัย</span>
          </h2>
          {/* จุดเด่น */}
          <ul className="login-points">
            <li>ลงประกาศขายหรือให้เช่าพร้อมรูปได้ในไม่กี่ขั้นตอน</li>
            <li>จองคิวเช่าบนปฏิทิน เห็นวันที่ว่างทันที</li>
            <li>แชทกับผู้ขายในเว็บ แล้วนัดรับกันในมหาวิทยาลัย</li>
            <li>เฉพาะนักศึกษา มจพ. ที่ยืนยันอีเมลมหาวิทยาลัย</li>
          </ul>
          {/* ภาพประกอบ */}
          <LoginArt />
        </aside>

        {/* ฝั่งขวา: ฟอร์ม */}
        <main className="center">
          <Mark />

          {/* ขั้นที่ 1: กรอกรหัสนักศึกษา */}
          {step === 'email' && (
            <form key="email" className="step stack" noValidate onSubmit={submitEmail}>
              <div>
                <h1 className="title">เข้าสู่ระบบ</h1>
                <p className="sub">ตลาดซื้อ ขาย เช่า ของนักศึกษา มจพ.</p>
              </div>

              <div>
                <label className="field-label" htmlFor="email">รหัสนักศึกษา</label>
                {/* ช่องรหัสนักศึกษา + โดเมนต่อท้าย */}
                <div className={`id-field${invalid ? ' is-invalid' : ''}`}>
                  <input
                    id="email" // id
                    className="field" // class
                    type="text" // ข้อความ
                    inputMode="text" // แป้นพิมพ์ปกติ
                    autoComplete="username" // ให้เบราว์เซอร์จำ
                    autoCapitalize="none" // ไม่ขึ้นตัวพิมพ์ใหญ่อัตโนมัติ
                    spellCheck={false} // ไม่ตรวจคำผิด
                    placeholder="s6801234567890" // ตัวอย่าง
                    aria-invalid={invalid} // ผิดไหม
                    aria-describedby="email-help email-msg" // ผูกกับคำอธิบายและ error
                    value={input} // ค่าปัจจุบัน
                    onChange={(e) => {
                      setInput(cleanInput(e.target.value)) // ทำความสะอาดค่า
                      // เริ่มพิมพ์ใหม่: ล้างสถานะผิด
                      if (invalid) {
                        setInvalid(false)
                        setMsg({ text: '', kind: '' })
                      }
                    }}
                    autoFocus // โฟกัสอัตโนมัติ
                  />
                  {/* โดเมนต่อท้าย (ซ่อนถ้าพิมพ์อีเมลเต็ม) */}
                  {!input.includes('@') && <span className="id-suffix" aria-hidden="true">@{DEFAULT_DOMAIN}</span>}
                </div>
                {/* คำอธิบาย */}
                <p id="email-help" className="help">เราจะส่งรหัส 6 หลักไปที่อีเมลนี้</p>
                {/* ข้อความแจ้ง/error */}
                <p id="email-msg" className={`msg ${msg.kind}`} role="alert" aria-live="polite">{msg.text}</p>
              </div>

              {/* ปุ่มขอรหัส */}
              <button className="btn-primary" type="submit" disabled={busy}>
                ส่งรหัสไปที่อีเมล
              </button>

              {/* เส้นคั่น "หรือ" */}
              <div className="divider"><span>หรือ</span></div>

              {!GOOGLE_CLIENT_ID ? (
                // ยังไม่ได้ตั้ง Client ID: ปุ่มหลอกที่บอกให้ตั้งค่า
                <button
                  className="btn-secondary" // class
                  type="button" // ไม่ใช่ submit
                  onClick={() =>
                    setMsg({ text: 'ยังไม่ได้ตั้งค่า VITE_GOOGLE_CLIENT_ID ใน .env', kind: 'error' })
                  }
                >
                  <GoogleLogo />
                  เข้าสู่ระบบด้วย Google
                </button>
              ) : (
                // ตั้งค่าแล้ว: ปุ่มที่หน้าตาเข้าธีม + ปุ่มจริงของ Google โปร่งใสทับ
                <div className="google-wrap">
                  <span className="btn-secondary google-visual" aria-hidden="true">
                    <GoogleLogo />
                    เข้าสู่ระบบด้วย Google
                  </span>
                  {/* ปุ่มจริงของ Google วางโปร่งใสทับด้านบน เพื่อให้คลิกได้ตามปกติ */}
                  <div ref={googleButtonRef} className="google-slot" />
                </div>
              )}

              {/* ข้อความกฎการใช้งาน */}
              <p className="legal">
                การเข้าสู่ระบบถือว่าคุณยอมรับ <Link to="/info/terms">กฎการใช้งาน</Link>
              </p>
            </form>
          )}

          {/* ขั้นที่ 2: กรอกรหัส OTP */}
          {step === 'code' && (
            <form
              key="code" // key (รีเซ็ตฟอร์มเมื่อเปลี่ยนขั้น)
              className="step stack" // class
              noValidate // ไม่ใช้ตัวตรวจของเบราว์เซอร์
              onSubmit={(e) => {
                e.preventDefault()
                verify(code) // ตรวจรหัส
              }}
            >
              <div>
                <h1 className="title">กรอกรหัส 6 หลัก</h1>
                {/* บอกอีเมลที่ส่งไป + อายุรหัส */}
                <p className="sub otp-sub">
                  <span>ส่งรหัสไปที่ <strong>{email}</strong></span>
                  <span className="otp-sub-ttl">รหัสใช้ได้ 10 นาที</span>
                </p>
              </div>

              <div>
                {/* ช่องรหัส (เขย่าเมื่อผิด) */}
                <div key={shake} className={codeError ? 'otp-shake' : undefined}>
                  <OtpInput
                    value={code} // ค่าปัจจุบัน
                    onChange={onCodeChange} // พิมพ์
                    disabled={busy} // ปิดระหว่างตรวจ
                    invalid={codeError} // ขอบแดง
                    describedBy={msg.text ? 'code-msg' : undefined} // ผูกกับ error
                  />
                </div>
                {/* ข้อความแจ้ง/error */}
                <p id="code-msg" className={`msg ${msg.kind}`} role="alert" aria-live="polite">{msg.text}</p>
              </div>

              {/* ปุ่มเข้าสู่ระบบ */}
              <button className="btn-primary btn-login" type="submit" disabled={busy || code.length < 6} aria-busy={verifying}>
                {verifying ? (
                  <><span className="spinner" aria-hidden="true" />กำลังตรวจรหัส…</>
                ) : (
                  'เข้าสู่ระบบ'
                )}
              </button>

              <div className="row">
                {/* ระหว่างนับถอยหลังเป็นข้อความธรรมดา ครบแล้วเป็นลิงก์สีม่วงแบบเดียวกับ "เปลี่ยนอีเมล" */}
                {left > 0 ? (
                  <span className="resend-wait">ส่งรหัสใหม่ได้ใน {left} วินาที</span>
                ) : (
                  <button className="link" type="button" disabled={busy} onClick={() => sendCode(email, true)}>
                    ส่งรหัสใหม่
                  </button>
                )}
                {/* กลับไปแก้รหัสนักศึกษา */}
                <button
                  className="link" // class
                  type="button" // ไม่ใช่ submit
                  onClick={() => {
                    setMsg({ text: '', kind: '' })
                    setCode('')
                    setCodeError(false)
                    setStep('email') // กลับขั้นที่ 1
                  }}
                >
                  เปลี่ยนอีเมล
                </button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}
