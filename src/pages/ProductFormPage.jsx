import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api'
import { useAuth } from '../auth/authContext'
import { useApi } from '../useApi'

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

  async function onSubmit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErrors({})
    setMessage('')

    const body = {
      title: form.title.trim(),
      description: form.description.trim() || null,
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
        return
      }
      const fields = fieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setMessage(errorMessage(err))
      setBusy(false)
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

  return (
    <>
      <Link to={editing ? `/products/${product.id}` : '/'} className="crumb">← ยกเลิก</Link>
      <h1 className="page-title">{editing ? 'แก้ไขประกาศ' : 'ลงขายสินค้า'}</h1>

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

        <Field label="รายละเอียด" id="description" error={errors.description}>
          <textarea id="description" className="field" rows={5} maxLength={5000} value={form.description} onChange={set('description')} placeholder="สภาพสินค้า จุดนัดรับ ข้อควรรู้" />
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
