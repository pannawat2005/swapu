import { useEffect, useRef } from 'react'

// ดูรูปเต็มจอ: Esc ปิด, ลูกศรซ้าย/ขวาเปลี่ยนรูป, คลิกพื้นหลังปิด
export default function ImageLightbox({ images, index, title, onClose, onChange }) {
  const closeRef = useRef(null)
  const many = images.length > 1

  useEffect(() => {
    closeRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (many && e.key === 'ArrowLeft') onChange((index - 1 + images.length) % images.length)
      else if (many && e.key === 'ArrowRight') onChange((index + 1) % images.length)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [index, images.length, many, onClose, onChange])

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={`รูปสินค้า ${title}`} onClick={onClose}>
      <button ref={closeRef} type="button" className="lightbox-close" aria-label="ปิด" onClick={onClose}>✕</button>
      {many && (
        <button type="button" className="lightbox-nav lightbox-prev" aria-label="รูปก่อนหน้า" onClick={(e) => { e.stopPropagation(); onChange((index - 1 + images.length) % images.length) }}>‹</button>
      )}
      <img className="lightbox-img" src={images[index].url} alt={title} onClick={(e) => e.stopPropagation()} />
      {many && (
        <button type="button" className="lightbox-nav lightbox-next" aria-label="รูปถัดไป" onClick={(e) => { e.stopPropagation(); onChange((index + 1) % images.length) }}>›</button>
      )}
      {many && <p className="lightbox-count" aria-live="polite">{index + 1} / {images.length}</p>}
    </div>
  )
}
