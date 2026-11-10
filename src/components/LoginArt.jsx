// ภาพประกอบหน้า login: การ์ดสินค้า 2 ใบ (ขาย = ม่วงอ่อน, เช่า = อำพันอ่อน) กับฟองแชท
// สีมาจากตัวแปรธีมทั้งหมด จึงเปลี่ยนตามโหมดมืด/สว่างเอง
export default function LoginArt() {
  return (
    <svg className="login-art" viewBox="0 0 420 320" role="img" aria-label="ภาพประกอบ: การ์ดสินค้าขายและให้เช่า กับการแชทระหว่างนักศึกษา">
      <g className="art-card" transform="rotate(-6 120 150)">
        <rect x="30" y="50" width="190" height="220" rx="22" />
        <rect className="art-img-sale" x="44" y="64" width="162" height="104" rx="14" />
        <path className="art-glyph" d="M96 150V98l20 14 20-14v52M96 112h40" />
        <rect className="art-badge-sale" x="44" y="182" width="52" height="22" rx="11" />
        <rect className="art-line" x="44" y="216" width="130" height="10" rx="5" />
        <rect className="art-price" x="44" y="238" width="76" height="14" rx="7" />
      </g>
      <g className="art-card" transform="rotate(5 300 170)">
        <rect x="205" y="30" width="190" height="220" rx="22" />
        <rect className="art-img-rent" x="219" y="44" width="162" height="104" rx="14" />
        <circle className="art-glyph-fill" cx="300" cy="96" r="22" />
        <path className="art-glyph" d="M300 84v13l9 6" />
        <rect className="art-badge-rent" x="219" y="162" width="62" height="22" rx="11" />
        <rect className="art-line" x="219" y="196" width="130" height="10" rx="5" />
        <rect className="art-price" x="219" y="218" width="90" height="14" rx="7" />
      </g>
      <g className="art-chat">
        <rect x="130" y="238" width="170" height="52" rx="18" />
        <circle cx="160" cy="264" r="5" />
        <circle cx="180" cy="264" r="5" />
        <circle cx="200" cy="264" r="5" />
        <path d="M262 290l10 14 4-14z" />
      </g>
    </svg>
  )
}
