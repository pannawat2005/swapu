// ============================================================================
// ไฟล์: swapu-web/src/pages/ProductFormPage.jsx
// หน้าที่: ฟอร์ม "ลงขาย / ลงให้เช่า / แก้ไขประกาศ" — เลือกขายหรือให้เช่า, ชื่อ, หมวด, ราคา (หรือค่าเช่า+มัดจำ),
//         สภาพ, จุดนัดรับ, รายละเอียด, รูปสูงสุด 5 รูป, บอกว่าใช้กี่เครดิต, การ์ดตัวอย่างแบบสดๆ ทางขวา
// URL: /products/new (ลงใหม่)  และ  /products/:id/edit (แก้ไข)
// API ที่ใช้: GET /api/categories, GET /api/products/{id}, GET /api/pricing/quote,
//            POST /api/products, PATCH /api/products/{id}, POST/DELETE /api/products/{id}/images
// ============================================================================
import { useEffect, useMemo, useState } from 'react' // hook ของ React
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom' // ลิงก์, ข้อมูลหน้าก่อน, เปลี่ยนหน้า, อ่าน :id
import api, { errorMessage, fieldErrors } from '../api' // ตัวยิง HTTP + ตัวแปลง error
import { useAuth } from '../auth/authContext' // ผู้ใช้ที่ล็อกอิน
import ProductCard from '../components/ProductCard' // การ์ดสินค้า (ตัวอย่าง)
import { useApi } from '../useApi' // hook ดึงข้อมูล
import { USED_CONDITIONS, baht } from '../utils' // ระดับสภาพของมือ 2, จัดรูปแบบเงิน

const MAX_IMAGES = 5 // รูปสูงสุด (ตรงกับ ProductImageController ฝั่งหลังบ้าน)
const MAX_BYTES = 5 * 1024 * 1024 // รูปละไม่เกิน 5 MB
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] // ชนิดรูปที่รับ

// ค่าเงินสำหรับการ์ดตัวอย่าง: ไม่ใช่ตัวเลข / ติดลบ = 0 (กัน "฿-50")
const money = (v) => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) && n > 0 ? n : 0
}

// ช่วงมัดจำที่ใส่ได้ของสินค้ามูลค่านี้ (ตาราง deposit_tiers จาก /pricing) คำนวณแบบเดียวกับหลังบ้าน (DepositRules)
function depositRange(value, tiers) {
  if (!value || !tiers?.length) return null // ยังไม่กรอกมูลค่า / ยังโหลดตารางไม่เสร็จ
  const tier = [...tiers].sort((a, b) => b.min_value - a.min_value).find((t) => t.min_value <= value) // แถวแรกที่มูลค่าถึงเกณฑ์
  if (!tier) return null
  const min = Math.ceil((value * tier.min_percent) / 100) // มัดจำต่ำสุด (ปัดขึ้น)
  const max = Math.floor((value * tier.max_percent) / 100) // มัดจำสูงสุด (ปัดลง)
  const half = Math.round((value * 0.5) / 50) * 50 // ค่าแนะนำ: ครึ่งหนึ่งของมูลค่า ปัดเป็นหลัก 50
  return { min, max, minPercent: tier.min_percent, maxPercent: tier.max_percent, suggested: Math.min(max, Math.max(min, half)) }
}

// ค่าที่หน่วงไว้ (ใช้กับช่องราคา เพื่อไม่ถามเซิร์ฟเวอร์ทุกตัวอักษรที่พิมพ์)
function useDebounced(value, ms = 400) {
  const [debounced, setDebounced] = useState(value) // ค่าที่หน่วงแล้ว
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms) // รอ ms แล้วค่อยอัปเดต
    return () => clearTimeout(timer) // ค่าเปลี่ยนก่อนครบเวลา: ยกเลิก
  }, [value, ms])
  return debounced
}

// หน้าหลัก: โหลดหมวดหมู่ (และสินค้าเดิมถ้าแก้ไข) ก่อนแสดงฟอร์ม
export default function ProductFormPage() {
  const { id } = useParams() // มี id = โหมดแก้ไข
  const categories = useApi('/categories') // หมวดหมู่
  const product = useApi(id ? `/products/${id}` : null) // สินค้าเดิม (เฉพาะแก้ไข)

  if (categories.loading || product.loading) return <p className="page-sub">กำลังโหลด…</p> // กำลังโหลด
  if (categories.error) return <p className="notice notice-error" role="alert">{categories.error}</p> // โหลดหมวดไม่ได้
  // ไม่พบสินค้าที่จะแก้
  if (id && product.status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบสินค้านี้</p>
        <Link to="/my-products" className="btn btn-primary">กลับไปประกาศของฉัน</Link>
      </div>
    )
  }
  if (id && !product.data) return <p className="notice notice-error" role="alert">{product.error}</p> // error อื่น

  return <ProductForm categories={categories.data || []} product={product.data?.data} /> // แสดงฟอร์ม
}

// ตัวฟอร์ม
function ProductForm({ categories, product }) {
  const { user } = useAuth() // ผู้ใช้ปัจจุบัน
  const navigate = useNavigate() // เปลี่ยนหน้า
  const location = useLocation() // ข้อมูลที่หน้าก่อนส่งมา
  const editing = Boolean(product) // โหมดแก้ไขไหม

  // ค่าในฟอร์ม (แก้ไข = เริ่มจากค่าเดิม)
  const [form, setForm] = useState({
    title: product?.title ?? '', // ชื่อ
    description: product?.description ?? '', // รายละเอียด
    condition: product?.condition ?? '', // สภาพ
    pickup_point: product?.pickup_point ?? '', // จุดนัดรับ
    category_id: product ? String(product.category.id) : '', // หมวด
    type: product?.type ?? 'sale', // ขาย/ให้เช่า
    price: product?.price ?? '', // ราคาขาย
    rent_price_per_day: product?.rent_price_per_day ?? '', // ค่าเช่าต่อวัน
    deposit: product?.deposit ?? '', // มัดจำ
    item_value: product?.item_value ?? '', // มูลค่าสินค้า (ของให้เช่า)
  })
  const hand = form.condition === 'new' ? '1' : form.condition ? '2' : '' // มือ 1 / มือ 2 / ยังไม่เลือก
  // เลือกมือ 1 = ของใหม่, มือ 2 = ค่าเริ่มต้น "สภาพดี" (เปลี่ยนระดับได้ในช่องถัดไป)
  const pickHand = (value) => {
    setForm((f) => ({ ...f, condition: value === '1' ? 'new' : f.condition && f.condition !== 'new' ? f.condition : 'good' }))
    setErrors((current) => (current.condition ? { ...current, condition: '' } : current))
  }
  const [files, setFiles] = useState([]) // รูปใหม่ที่เลือก
  const [removeIds, setRemoveIds] = useState([]) // id รูปเดิมที่จะลบ
  const [errors, setErrors] = useState({}) // error รายช่อง
  const [message, setMessage] = useState(location.state?.notice || '') // error ทั่วไป/ข้อความจากหน้าก่อน
  const [busy, setBusy] = useState(false) // กำลังบันทึก
  const [shortage, setShortage] = useState(null) // { required, balance } เมื่อเครดิตไม่พอ

  // ลงประกาศแบบนี้ใช้กี่เครดิต (เซิร์ฟเวอร์คำนวณตามตารางอัตราปัจจุบัน)
  const quoteQuery = new URLSearchParams({
    type: form.type,
    ...(form.type === 'sale' ? { price: form.price || 0 } : { rent_price_per_day: form.rent_price_per_day || 0, deposit: form.deposit || 0, item_value: form.item_value || 0 }),
  }).toString()
  const quote = useApi(`/pricing/quote?${useDebounced(quoteQuery)}`, { keepPrevious: true }) // ถามราคาเครดิต (หน่วง 0.4 วิ)
  const pricing = useApi('/pricing') // ตารางช่วงมัดจำ (deposit_tiers)
  const range = depositRange(Number(form.item_value) || 0, pricing.data?.deposit_tiers) // ช่วงมัดจำที่ใส่ได้
  const depositOut = range && form.deposit !== '' && (Number(form.deposit) < range.min || Number(form.deposit) > range.max) // มัดจำอยู่นอกช่วง
  const cost = quote.data?.credits // เครดิตที่ต้องใช้
  const balance = quote.data?.balance // เครดิตที่มี

  const keptImages = (product?.images || []).filter((image) => !removeIds.includes(image.id)) // รูปเดิมที่ยังเก็บไว้
  const slotsLeft = MAX_IMAGES - keptImages.length - files.length // เพิ่มรูปได้อีกกี่รูป

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]) // URL พรีวิวรูปใหม่
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]) // คืนหน่วยความจำ

  // หัวข้อหน้าเปลี่ยนตามโหมด (ลงขาย / ลงให้เช่า / แก้ไข) ทั้งบนหน้าและแท็บเบราว์เซอร์
  const heading = editing ? 'แก้ไขประกาศ' : form.type === 'rent' ? 'ลงประกาศให้เช่า' : 'ลงขายสินค้า'
  useEffect(() => {
    const previous = document.title
    document.title = `${heading} · SwapU` // ชื่อแท็บ
    return () => {
      document.title = previous // ออกจากหน้า: คืนชื่อเดิม
    }
  }, [heading])

  // แก้ไขประกาศของคนอื่น (ไม่ใช่แอดมิน): ไม่มีสิทธิ์
  if (editing && product.owner.id !== user.id && user.role !== 'admin') {
    return (
      <div className="empty">
        <p className="empty-title">คุณไม่มีสิทธิ์แก้ไขประกาศนี้</p>
        <Link to={`/products/${product.id}`} className="btn btn-primary">กลับไปดูสินค้า</Link>
      </div>
    )
  }

  // แก้ช่องไหน ล้างข้อความ error ของช่องนั้นทันที
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((current) => (current[key] ? { ...current, [key]: '' } : current))
  }

  // ช่องเงิน (ราคา/ค่าเช่า/มัดจำ): รับเฉพาะตัวเลข ตัดเครื่องหมายลบ จุด และตัว e ทิ้งตั้งแต่พิมพ์
  const setMoney = (key) => (e) => {
    const digits = e.target.value.replace(/\D/g, '') // เอาเฉพาะตัวเลข
    setForm((f) => ({ ...f, [key]: digits }))
    setErrors((current) => (current[key] ? { ...current, [key]: '' } : current))
  }
  // กันการกดตัวอักษรที่ไม่ใช่ตัวเลขในช่องเงิน
  const blockNonDigit = (e) => {
    if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) e.preventDefault()
  }

  // เลือกรูปเพิ่ม
  function addFiles(e) {
    const picked = Array.from(e.target.files || []) // รูปที่เลือก
    e.target.value = '' // ล้างค่า ให้เลือกไฟล์เดิมซ้ำได้
    const problems = [] // ปัญหาที่เจอ
    // กรองเฉพาะไฟล์ที่ผ่าน
    const accepted = picked.filter((file) => {
      if (!IMAGE_TYPES.includes(file.type)) {
        problems.push(`${file.name}: ใช้ได้เฉพาะ JPG, PNG, WebP`) // ชนิดไม่ถูก
        return false
      }
      if (file.size > MAX_BYTES) {
        problems.push(`${file.name}: ไฟล์ใหญ่เกิน 5 MB`) // ใหญ่เกิน
        return false
      }
      return true
    })
    if (accepted.length > slotsLeft) problems.push(`แนบรูปได้สูงสุด ${MAX_IMAGES} รูป`) // เกินจำนวน
    setFiles((current) => [...current, ...accepted.slice(0, Math.max(slotsLeft, 0))]) // เพิ่มเท่าที่เหลือที่
    setErrors((current) => ({ ...current, images: problems[0] || '' })) // แสดงปัญหาแรก
  }

  // หลังเซิร์ฟเวอร์ตอบ error: เลื่อนไปหา error แรกในฟอร์มแล้ว focus ช่องนั้น (รอให้ React วาดข้อความก่อน)
  function focusFirstError() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const msg = document.querySelector('form.form .notice-error, form.form .msg.error') // error แรก
      if (!msg) return
      const field = msg.closest('.form-field')?.querySelector('input:not([type=file]), select, textarea') // ช่องของ error นั้น
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches // ลดภาพเคลื่อนไหว
      ;(field || msg).scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }) // เลื่อนไป
      field?.focus({ preventScroll: true }) // โฟกัสช่อง
    }))
  }

  // กดบันทึก/ลงประกาศ
  async function onSubmit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')

    // ข้อมูลที่จะส่ง
    const body = {
      title: form.title.trim(), // ชื่อ
      description: form.description.trim() || null, // รายละเอียด
      condition: form.condition || null, // สภาพ
      pickup_point: form.pickup_point.trim() || null, // จุดนัดรับ
      category_id: form.category_id || null, // หมวด
      type: form.type, // ประเภท
    }
    if (form.type === 'sale') {
      body.price = form.price === '' ? null : Number(form.price) // ขาย: ราคา
    } else {
      body.rent_price_per_day = form.rent_price_per_day === '' ? null : Number(form.rent_price_per_day) // เช่า: ค่าเช่าต่อวัน
      body.deposit = form.deposit === '' ? 0 : Number(form.deposit) // เช่า: มัดจำ
      body.item_value = form.item_value === '' ? null : Number(form.item_value) // เช่า: มูลค่าสินค้า
    }

    // มัดจำต้องอยู่ในช่วงตามมูลค่าสินค้า (หลังบ้านตรวจซ้ำอีกชั้น)
    if (isRent && range && (body.deposit < range.min || body.deposit > range.max)) {
      setErrors({ deposit: `มัดจำต้องอยู่ระหว่าง ${baht(range.min)} – ${baht(range.max)} ตามมูลค่าสินค้า` })
      setBusy(false)
      focusFirstError()
      return
    }

    let saved // สินค้าที่บันทึกแล้ว
    try {
      const res = editing
        ? await api.patch(`/products/${product.id}`, body) // แก้ไข
        : await api.post('/products', body) // ลงใหม่
      saved = res.data.data
    } catch (err) {
      // 402 = เครดิตไม่พอ
      if (err.response?.status === 402) {
        setShortage({ required: err.response.data.required, balance: err.response.data.balance })
        setMessage(err.response.data.message)
        setBusy(false)
        focusFirstError()
        return
      }
      // error อื่น (เช่น กรอกไม่ครบ)
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
      setBusy(false)
      focusFirstError()
      return
    }

    // บันทึกประกาศสำเร็จแล้ว ค่อยจัดการรูป (ถ้ารูปพลาดต้องไม่ทำให้เสียประกาศที่สร้างแล้ว)
    try {
      // ลบรูปเดิมที่กดลบ
      for (const imageId of removeIds) {
        await api.delete(`/products/${saved.id}/images/${imageId}`)
      }
      // อัปโหลดรูปใหม่
      if (files.length > 0) {
        const data = new FormData()
        files.forEach((file) => data.append('images[]', file))
        await api.post(`/products/${saved.id}/images`, data)
      }
    } catch (err) {
      // จัดการรูปพลาด: พาไปหน้าแก้ไขพร้อมข้อความ
      navigate(`/products/${saved.id}/edit`, {
        replace: true,
        state: { notice: `บันทึกประกาศแล้ว แต่จัดการรูปไม่สำเร็จ: ${errorMessage(err)}` },
      })
      return
    }

    navigate(`/products/${saved.id}`, { replace: true }) // สำเร็จ: ไปหน้าสินค้า
  }

  const isRent = form.type === 'rent' // ให้เช่าไหม

  // การ์ดตัวอย่างฝั่งขวา: หน้าตาเดียวกับที่คนอื่นจะเห็นในตลาด
  const previewImage = keptImages[0]?.url || previews[0] // รูปแรก
  const previewProduct = {
    id: product?.id ?? 0,
    title: form.title.trim() || 'ชื่อสินค้าของคุณ',
    type: form.type,
    price: money(form.price),
    rent_price_per_day: money(form.rent_price_per_day),
    deposit: money(form.deposit),
    condition: form.condition,
    pickup_point: form.pickup_point.trim(),
    status: 'available',
    created_at: product?.created_at ?? new Date().toISOString(),
    images: previewImage ? [{ id: 0, url: previewImage }] : [],
  }

  return (
    <>
      {/* ลิงก์ยกเลิก */}
      <Link to={editing ? `/products/${product.id}` : '/'} className="crumb">← ยกเลิก</Link>
      {/* หัวหน้า */}
      <div className="ui-head">
        <span className="ui-head-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5L21 12l-8.5 8.5-9-8zM8 8h.01" /></svg>
        </span>
        <div>
          <h1 className="page-title">{heading}</h1>
          <p className="page-sub">{editing ? 'แก้ข้อมูลแล้วกดบันทึก ดูตัวอย่างได้ทางขวา' : 'กรอกข้อมูลไม่กี่ช่อง ดูตัวอย่างการ์ดได้ทันที'}</p>
        </div>
      </div>

      {/* ฟอร์ม (ซ้าย) + ตัวอย่าง (ขวา) */}
      <div className="form-layout">
      <form className="form" onSubmit={onSubmit} noValidate>
        {/* error ทั่วไป */}
        {message && <p className="notice notice-error" role="alert">{message}</p>}

        {/* เลือกขาย / ให้เช่า */}
        <fieldset className="seg" aria-label="ประเภทประกาศ">
          {[['sale', 'ขาย'], ['rent', 'ให้เช่า']].map(([value, label]) => (
            <label key={value} className={form.type === value ? 'is-active' : ''}>
              <input
                type="radio" // ปุ่มเลือก
                name="type" // กลุ่มเดียวกัน
                value={value} // ค่า
                checked={form.type === value} // เลือกอยู่ไหม
                onChange={set('type')} // เปลี่ยนประเภท
              />
              {label}
            </label>
          ))}
        </fieldset>
        {errors.type && <p className="msg error">{errors.type}</p>}

        {/* ชื่อสินค้า */}
        <Field label="ชื่อสินค้า" id="title" error={errors.title}>
          <input id="title" className="field" maxLength={150} value={form.title} onChange={set('title')} placeholder="เช่น หนังสือแคลคูลัส 1" />
        </Field>

        {/* หมวดหมู่ */}
        <Field label="หมวดหมู่" id="category" error={errors.category_id}>
          <select id="category" className="field" value={form.category_id} onChange={set('category_id')}>
            <option value="">เลือกหมวดหมู่</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>

        {!isRent ? (
          // ขาย: ราคาขาย
          <Field label="ราคาขาย (บาท)" id="price" error={errors.price}>
            <input id="price" className="field" type="number" inputMode="numeric" min="0" step="1" value={form.price} onKeyDown={blockNonDigit} onChange={setMoney('price')} placeholder="เช่น 150" />
          </Field>
        ) : (
          // ให้เช่า: ค่าเช่าต่อวัน + มูลค่าสินค้า แล้วมัดจำ (ต้องอยู่ในช่วงตามมูลค่า)
          <>
            <div className="form-row">
              <Field label="ค่าเช่าต่อวัน (บาท)" id="rent" error={errors.rent_price_per_day}>
                <input id="rent" className="field" type="number" inputMode="numeric" min="1" step="1" value={form.rent_price_per_day} onKeyDown={blockNonDigit} onChange={setMoney('rent_price_per_day')} placeholder="เช่น 50" />
              </Field>
              <Field label="มูลค่าสินค้า (ราคาของจริง บาท)" id="item_value" error={errors.item_value}>
                <input id="item_value" className="field" type="number" inputMode="numeric" min="1" step="1" value={form.item_value} onKeyDown={blockNonDigit} onChange={setMoney('item_value')} placeholder="เช่น 15000" />
              </Field>
            </div>
            <Field label="เงินมัดจำ (บาท)" id="deposit" error={errors.deposit}>
              <input id="deposit" className={`field${depositOut ? ' is-invalid' : ''}`} type="number" inputMode="numeric" min="0" step="1" value={form.deposit} onKeyDown={blockNonDigit} onChange={setMoney('deposit')} placeholder={range ? `${range.min}–${range.max}` : 'กรอกมูลค่าสินค้าก่อน'} aria-describedby="deposit-hint" />
              {/* ช่วงที่ใส่ได้ + ปุ่มใช้ค่าแนะนำ */}
              <p id="deposit-hint" className={`card-meta hint${depositOut && !errors.deposit ? ' deposit-out' : ''}`}>
                {range
                  ? <>มัดจำได้ {baht(range.min)} – {baht(range.max)} ({range.minPercent}–{range.maxPercent}% ของมูลค่าสินค้า){' '}
                    <button type="button" className="link" onClick={() => { setForm((f) => ({ ...f, deposit: String(range.suggested) })); setErrors((c) => ({ ...c, deposit: '' })) }}>
                      ใช้ค่าแนะนำ {baht(range.suggested)}
                    </button></>
                  : 'กรอกมูลค่าสินค้าก่อน ระบบจะบอกช่วงมัดจำที่ใส่ได้'}
              </p>
            </Field>
          </>
        )}

        {/* มือ 1 / มือ 2 (เก็บในช่อง condition: มือ 1 = new, มือ 2 = ระดับสภาพ) */}
        <div className="form-field">
          <span className="field-label" id="hand-label">มือ 1 หรือ มือ 2 (ไม่บังคับ)</span>
          <fieldset className="seg" aria-labelledby="hand-label">
            {[['1', 'มือ 1 (ของใหม่)'], ['2', 'มือ 2 (ผ่านการใช้งาน)']].map(([value, label]) => (
              <label key={value} className={hand === value ? 'is-active' : ''}>
                <input type="radio" name="hand" value={value} checked={hand === value} onChange={() => pickHand(value)} />
                {label}
              </label>
            ))}
          </fieldset>
          {/* มือ 2: เลือกระดับสภาพ */}
          {hand === '2' && (
            <>
              <label className="field-label" htmlFor="condition">สภาพของมือ 2</label>
              <select id="condition" className="field" value={form.condition} onChange={set('condition')}>
                {USED_CONDITIONS.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </>
          )}
          {errors.condition && <p className="msg error" role="alert">{errors.condition}</p>}
        </div>

        {/* จุดนัดรับ */}
        <Field label="จุดนัดรับ (ไม่บังคับ)" id="pickup_point" error={errors.pickup_point}>
          <input id="pickup_point" className="field" maxLength={100} value={form.pickup_point} onChange={set('pickup_point')} placeholder="เช่น โรงอาหารคณะวิศวะ" />
        </Field>

        {/* รายละเอียด */}
        <Field label="รายละเอียด" id="description" error={errors.description}>
          <textarea id="description" className="field" rows={5} maxLength={5000} value={form.description} onChange={set('description')} placeholder="ข้อควรรู้เพิ่มเติมเกี่ยวกับสินค้า" />
        </Field>

        {/* รูปสินค้า */}
        <div className="form-field">
          <span className="field-label">รูปสินค้า (สูงสุด {MAX_IMAGES} รูป, ไม่เกิน 5 MB ต่อรูป)</span>
          <div className="uploads">
            {/* รูปเดิม (กด × เพื่อลบ) */}
            {keptImages.map((image) => (
              <figure key={image.id} className="upload">
                <img src={image.url} alt="รูปสินค้าเดิม" />
                <button type="button" aria-label="ลบรูปนี้" onClick={() => setRemoveIds((ids) => [...ids, image.id])}>×</button>
              </figure>
            ))}
            {/* รูปใหม่ที่เลือก (กด × เพื่อเอาออก) */}
            {previews.map((url, i) => (
              <figure key={url} className="upload">
                <img src={url} alt={`รูปใหม่ ${i + 1}`} />
                <button type="button" aria-label="เอารูปนี้ออก" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>×</button>
              </figure>
            ))}
            {/* ช่องเพิ่มรูป (ยังเหลือที่) */}
            {slotsLeft > 0 && (
              <label className="upload upload-add">
                <input type="file" accept={IMAGE_TYPES.join(',')} multiple onChange={addFiles} />
                <span>+ เพิ่มรูป</span>
              </label>
            )}
          </div>
          {errors.images && <p className="msg error">{errors.images}</p>}
        </div>

        {/* บอกว่าใช้กี่เครดิต (ลงใหม่) */}
        {!editing && cost !== undefined && (
          <p className={`cost-box ${balance !== undefined && cost > balance ? 'cost-short' : ''}`} role="status">
            {cost === 0 ? 'ลงประกาศนี้ฟรี (ผู้ดูแลระบบ)' : <>ลงประกาศนี้ใช้ <strong>{cost} เครดิต</strong> (คุณมี {balance} เครดิต) ประกาศมีอายุ 30 วัน</>}
            {balance !== undefined && cost > balance && <> · เครดิตไม่พอ <Link to="/credits">ซื้อเครดิตเพิ่ม</Link></>}
          </p>
        )}
        {/* หมายเหตุการแก้ราคา (แก้ไข) */}
        {editing && <p className="card-meta">ถ้าแก้ราคาจนมูลค่าสูงขึ้นถึงอัตราเครดิตที่แพงกว่า จะเก็บส่วนต่างของเครดิตเพิ่ม (แก้ให้ถูกลงไม่คืนเครดิต)</p>}
        {/* เครดิตไม่พอ (หลังกดบันทึก) */}
        {shortage && (
          <p className="notice notice-error" role="alert">
            เครดิตไม่พอ (ต้องใช้ {shortage.required} คุณมี {shortage.balance}) <Link to="/credits">ซื้อเครดิตเพิ่ม</Link>
          </p>
        )}

        {/* ปุ่มบันทึก */}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'กำลังบันทึก…' : editing ? 'บันทึกการแก้ไข' : 'ลงประกาศ'}
        </button>
      </form>

      {/* ตัวอย่างการ์ด + คำแนะนำ */}
      <aside className="form-preview" aria-label="ตัวอย่างการ์ดสินค้า">
        <p className="form-preview-label">ตัวอย่างในตลาด</p>
        <ProductCard product={previewProduct} preview />
        <ul className="form-tips">
          <li>รูปแรกจะเป็นรูปหน้าปก ถ่ายในที่สว่างจะขายง่ายขึ้น</li>
          <li>ใส่สภาพสินค้าและจุดนัดรับ ช่วยให้คนตัดสินใจเร็วขึ้น</li>
          <li>ห้ามโพสต์รูปที่มีข้อมูลส่วนตัว เช่น เลขบัญชีหรือบัตรประชาชน</li>
        </ul>
      </aside>
      </div>
    </>
  )
}

// กรอบช่องกรอก: ป้าย + ช่อง + error
function Field({ label, id, error, children }) {
  return (
    <div className="form-field">
      {/* ป้าย */}
      <label className="field-label" htmlFor={id}>{label}</label>
      {/* ช่องกรอกที่ส่งเข้ามา */}
      {children}
      {/* error */}
      {error && <p className="msg error" role="alert">{error}</p>}
    </div>
  )
}
