const STUDENT_ID = /^s\d{13}/i

// วงกลมตัวอักษรแรกของชื่อ (ชื่อเป็นรหัสนักศึกษาดิบ = ใช้ไอคอนคนแทน) ยังไม่มีระบบรูปโปรไฟล์
export default function Avatar({ name, size = 44 }) {
  const raw = !name || STUDENT_ID.test(name)
  return (
    <span className="user-avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {raw ? (
        <svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></svg>
      ) : (
        name.trim().charAt(0).toUpperCase()
      )}
    </span>
  )
}
