import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useAuth } from '../auth/authContext'
import ProductCard from '../components/ProductCard'
import { useApi } from '../useApi'
import { CONDITIONS } from '../utils'

const MAX_IMAGES = 5
const MAX_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// ค่าที่หน่วงไว้ (ใช้กับช่องราคา เพื่อไม่ถามเซิร์ฟเวอร์ทุกตัวอักษรที่พิมพ์)
function useDebounced(value, ms = 400) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export default function ProductFormPage() {
  const { id } = useParams()
  const categories = useApi('/categories')
  const product = useApi(id ? `/products/${id}` : null)

  if (categories.loading || product.loading) return <p className="page-sub">กำลังโหลด…</p>
  if (categories.error) return <p className="notice notice-error" role="alert">{categories.error}</p>
  if (id && product.status === 404) {
    return (
      <div className="empty">
        <p className="empty-title">ไม่พบสินค้านี้</p>
        <Link to="/my-products" className="btn btn-primary">กลับไปประกาศของฉัน</Link>
      </div>
    )
  }
  if (id && !product.data) return <p className="notice notice-error" role="alert">{product.error}</p>

  return <ProductForm categories={categories.data || []} product={product.data?.data} />
}

function ProductForm({ categories, product }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const editing = Boolean(product)

  const [form, setForm] = useState({
    title: product?.title ?? '',
    description: product?.description ?? '',
    condition: product?.condition ?? '',
    pickup_point: product?.pickup_point ?? '',
    category_id: product ? String(product.category.id) : '',
    type: product?.type ?? 'sale',
    price: product?.price ?? '',
    rent_price_per_day: product?.rent_price_per_day ?? '',
    deposit: product?.deposit ?? '',
  })
  const [files, setFiles] = useState([])
  const [removeIds, setRemoveIds] = useState([])
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(location.state?.notice || '')
  const [busy, setBusy] = useState(false)
  const [shortage, setShortage] = useState(null) // { required, balance } เมื่อเครดิตไม่พอ

  // ลงประกาศแบบนี้ใช้กี่เครดิต (เซิร์ฟเวอร์คำนวณตามตารางอัตราปัจจุบัน)
  const quoteQuery = new URLSearchParams({
    type: form.type,
    ...(form.type === 'sale' ? { price: form.price || 0 } : { rent_price_per_day: form.rent_price_per_day || 0, deposit: form.deposit || 0 }),
  }).toString()
  const quote = useApi(`/pricing/quote?${useDebounced(quoteQuery)}`, { keepPrevious: true })
  const cost = quote.data?.credits
  const balance = quote.data?.balance

  const keptImages = (product?.images || []).filter((image) => !removeIds.includes(image.id))
  const slotsLeft = MAX_IMAGES - keptImages.length - files.length

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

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

  function addFiles(e) {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    const problems = []
    const accepted = picked.filter((file) => {
      if (!IMAGE_TYPES.includes(file.type)) {
        problems.push(`${file.name}: ใช้ได้เฉพาะ JPG, PNG, WebP`)
        return false
      }
      if (file.size > MAX_BYTES) {
        problems.push(`${file.name}: ไฟล์ใหญ่เกิน 5 MB`)
        return false
      }
      return true
    })
    if (accepted.length > slotsLeft) problems.push(`แนบรูปได้สูงสุด ${MAX_IMAGES} รูป`)
    setFiles((current) => [...current, ...accepted.slice(0, Math.max(slotsLeft, 0))])
    setErrors((current) => ({ ...current, images: problems[0] || '' }))
  }

  // หลังเซิร์ฟเวอร์ตอบ error: เลื่อนไปหา error แรกในฟอร์มแล้ว focus ช่องนั้น (รอให้ React วาดข้อความก่อน)
  function focusFirstError() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const msg = document.querySelector('form.form .notice-error, form.form .msg.error')
      if (!msg) return
      const field = msg.closest('.form-field')?.querySelector('input:not([type=file]), select, textarea')
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ;(field || msg).scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      field?.focus({ preventScroll: true })
    }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')

    const body = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      condition: form.condition || null,
      pickup_point: form.pickup_point.trim() || null,
      category_id: form.category_id || null,
      type: form.type,
    }
    if (form.type === 'sale') {
      body.price = form.price === '' ? null : Number(form.price)
    } else {
      body.rent_price_per_day = form.rent_price_per_day === '' ? null : Number(form.rent_price_per_day)
      body.deposit = form.deposit === '' ? 0 : Number(form.deposit)
    }

    let saved
    try {
      const res = editing
        ? await api.patch(`/products/${product.id}`, body)
        : await api.post('/products', body)
      saved = res.data.data
    } catch (err) {
      if (err.response?.status === 402) {
        setShortage({ required: err.response.data.required, balance: err.response.data.balance })
        setMessage(err.response.data.message)
        setBusy(false)
        focusFirstError()
        return
      }
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
      setBusy(false)
      focusFirstError()
      return
    }

    // บันทึกประกาศสำเร็จแล้ว ค่อยจัดการรูป (ถ้ารูปพลาดต้องไม่ทำให้เสียประกาศที่สร้างแล้ว)
    try {
      for (const imageId of removeIds) {
        await api.delete(`/products/${saved.id}/images/${imageId}`)
      }
      if (files.length > 0) {
        const data = new FormData()
        files.forEach((file) => data.append('images[]', file))
        await api.post(`/products/${saved.id}/images`, data)
      }
    } catch (err) {
      navigate(`/products/${saved.id}/edit`, {
        replace: true,
        state: { notice: `บันทึกประกาศแล้ว แต่จัดการรูปไม่สำเร็จ: ${errorMessage(err)}` },
      })
      return
    }

    navigate(`/products/${saved.id}`, { replace: true })
  }

  const isRent = form.type === 'rent'

  // การ์ดตัวอย่างฝั่งขวา: หน้าตาเดียวกับที่คนอื่นจะเห็นในตลาด
  const previewImage = keptImages[0]?.url || previews[0]
  const previewProduct = {
    id: product?.id ?? 0,
    title: form.title.trim() || 'ชื่อสินค้าของคุณ',
    type: form.type,
    price: Number(form.price) || 0,
    rent_price_per_day: Number(form.rent_price_per_day) || 0,
    deposit: Number(form.deposit) || 0,
    condition: form.condition,
    pickup_point: form.pickup_point.trim(),
    status: 'available',
    created_at: product?.created_at ?? new Date().toISOString(),
    images: previewImage ? [{ id: 0, url: previewImage }] : [],
  }

  return (
    <>
      <Link to={editing ? `/products/${product.id}` : '/'} className="crumb">← ยกเลิก</Link>
      <div className="ui-head">
        <span className="ui-head-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5L21 12l-8.5 8.5-9-8zM8 8h.01" /></svg>
        </span>
        <div>
          <h1 className="page-title">{editing ? 'แก้ไขประกาศ' : 'ลงขายสินค้า'}</h1>
          <p className="page-sub">{editing ? 'แก้ข้อมูลแล้วกดบันทึก ดูตัวอย่างได้ทางขวา' : 'กรอกข้อมูลไม่กี่ช่อง ดูตัวอย่างการ์ดได้ทันที'}</p>
        </div>
      </div>

      <div className="form-layout">
      <form className="form" onSubmit={onSubmit} noValidate>
        {message && <p className="notice notice-error" role="alert">{message}</p>}

        <fieldset className="seg" aria-label="ประเภทประกาศ">
          {[['sale', 'ขาย'], ['rent', 'ให้เช่า']].map(([value, label]) => (
            <label key={value} className={form.type === value ? 'is-active' : ''}>
              <input
                type="radio"
                name="type"
                value={value}
                checked={form.type === value}
                onChange={set('type')}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {errors.type && <p className="msg error">{errors.type}</p>}

        <Field label="ชื่อสินค้า" id="title" error={errors.title}>
          <input id="title" className="field" maxLength={150} value={form.title} onChange={set('title')} placeholder="เช่น หนังสือแคลคูลัส 1" />
        </Field>

        <Field label="หมวดหมู่" id="category" error={errors.category_id}>
          <select id="category" className="field" value={form.category_id} onChange={set('category_id')}>
            <option value="">เลือกหมวดหมู่</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>

        {!isRent ? (
          <Field label="ราคาขาย (บาท)" id="price" error={errors.price}>
            <input id="price" className="field" type="number" inputMode="numeric" min="0" value={form.price} onChange={set('price')} placeholder="เช่น 150" />
          </Field>
        ) : (
          <div className="form-row">
            <Field label="ค่าเช่าต่อวัน (บาท)" id="rent" error={errors.rent_price_per_day}>
              <input id="rent" className="field" type="number" inputMode="numeric" min="1" value={form.rent_price_per_day} onChange={set('rent_price_per_day')} placeholder="เช่น 50" />
            </Field>
            <Field label="เงินมัดจำ (บาท)" id="deposit" error={errors.deposit}>
              <input id="deposit" className="field" type="number" inputMode="numeric" min="0" value={form.deposit} onChange={set('deposit')} placeholder="เช่น 300" />
            </Field>
          </div>
        )}

        <div className="form-row">
          <Field label="สภาพสินค้า (ไม่บังคับ)" id="condition" error={errors.condition}>
            <select id="condition" className="field" value={form.condition} onChange={set('condition')}>
              <option value="">ไม่ระบุ</option>
              {CONDITIONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="จุดนัดรับ (ไม่บังคับ)" id="pickup_point" error={errors.pickup_point}>
            <input id="pickup_point" className="field" maxLength={100} value={form.pickup_point} onChange={set('pickup_point')} placeholder="เช่น โรงอาหารคณะวิศวะ" />
          </Field>
        </div>

        <Field label="รายละเอียด" id="description" error={errors.description}>
          <textarea id="description" className="field" rows={5} maxLength={5000} value={form.description} onChange={set('description')} placeholder="ข้อควรรู้เพิ่มเติมเกี่ยวกับสินค้า" />
        </Field>

        <div className="form-field">
          <span className="field-label">รูปสินค้า (สูงสุด {MAX_IMAGES} รูป, ไม่เกิน 5 MB ต่อรูป)</span>
          <div className="uploads">
            {keptImages.map((image) => (
              <figure key={image.id} className="upload">
                <img src={image.url} alt="รูปสินค้าเดิม" />
                <button type="button" aria-label="ลบรูปนี้" onClick={() => setRemoveIds((ids) => [...ids, image.id])}>×</button>
              </figure>
            ))}
            {previews.map((url, i) => (
              <figure key={url} className="upload">
                <img src={url} alt={`รูปใหม่ ${i + 1}`} />
                <button type="button" aria-label="เอารูปนี้ออก" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>×</button>
              </figure>
            ))}
            {slotsLeft > 0 && (
              <label className="upload upload-add">
                <input type="file" accept={IMAGE_TYPES.join(',')} multiple onChange={addFiles} />
                <span>+ เพิ่มรูป</span>
              </label>
            )}
          </div>
          {errors.images && <p className="msg error">{errors.images}</p>}
        </div>

        {!editing && cost !== undefined && (
          <p className={`cost-box ${balance !== undefined && cost > balance ? 'cost-short' : ''}`} role="status">
            {cost === 0 ? 'ลงประกาศนี้ฟรี (ผู้ดูแลระบบ)' : <>ลงประกาศนี้ใช้ <strong>{cost} เครดิต</strong> (คุณมี {balance} เครดิต) ประกาศมีอายุ 30 วัน</>}
            {balance !== undefined && cost > balance && <> · เครดิตไม่พอ <Link to="/credits">ซื้อเครดิตเพิ่ม</Link></>}
          </p>
        )}
        {editing && <p className="card-meta">ถ้าแก้ราคาจนมูลค่าสูงขึ้นถึงอัตราเครดิตที่แพงกว่า จะเก็บส่วนต่างของเครดิตเพิ่ม (แก้ให้ถูกลงไม่คืนเครดิต)</p>}
        {shortage && (
          <p className="notice notice-error" role="alert">
            เครดิตไม่พอ (ต้องใช้ {shortage.required} คุณมี {shortage.balance}) <Link to="/credits">ซื้อเครดิตเพิ่ม</Link>
          </p>
        )}

        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'กำลังบันทึก…' : editing ? 'บันทึกการแก้ไข' : 'ลงประกาศ'}
        </button>
      </form>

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

function Field({ label, id, error, children }) {
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>{label}</label>
      {children}
      {error && <p className="msg error" role="alert">{error}</p>}
    </div>
  )
}
