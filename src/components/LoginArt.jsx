// ============================================================================
// ไฟล์: swapu-web/src/components/LoginArt.jsx
// หน้าที่: ภาพประกอบตกแต่งด้านข้างหน้า login (การ์ดสินค้า 2 ใบ + ฟองแชท)
// ใช้ที่หน้า: /login (LoginPage.jsx)
// ============================================================================
// ภาพประกอบหน้า login: การ์ดสินค้า 2 ใบ (ขาย = ม่วงอ่อน, เช่า = อำพันอ่อน) กับฟองแชท
// สีมาจากตัวแปรธีมทั้งหมด จึงเปลี่ยนตามโหมดมืด/สว่างเอง
export default function LoginArt() {
  return (
    // กรอบภาพทั้งหมด
    <svg className="login-art" viewBox="18 18 392 290" role="img" aria-label="ภาพประกอบ: การ์ดสินค้าขายและให้เช่า กับการแชทระหว่างนักศึกษา">
      {/* การ์ดใบซ้าย (สินค้าขาย) เอียง -6 องศา */}
      <g className="art-card" transform="rotate(-6 120 150)">
        {/* พื้นการ์ด */}
        <rect x="30" y="50" width="190" height="220" rx="22" />
        {/* ช่องรูปสินค้า */}
        <rect className="art-img-sale" x="44" y="64" width="162" height="104" rx="14" />
        {/* ถุงช้อปปิ้ง (ของขาย) */}
        <path className="art-glyph" d="M101 100h48l-4 46h-40z" />
        {/* หูถุง */}
        <path className="art-glyph" d="M113 100v-6a12 12 0 0 1 24 0v6" />
        {/* ป้าย "ขาย" */}
        <rect className="art-badge-sale" x="44" y="182" width="52" height="22" rx="11" />
        {/* เส้นแทนชื่อสินค้า */}
        <rect className="art-line" x="44" y="216" width="130" height="10" rx="5" />
        {/* แถบแทนราคา */}
        <rect className="art-price" x="44" y="238" width="76" height="14" rx="7" />
      </g>
      {/* การ์ดใบขวา (สินค้าเช่า) เอียง 5 องศา */}
      <g className="art-card" transform="rotate(5 300 170)">
        {/* พื้นการ์ด */}
        <rect x="205" y="30" width="190" height="220" rx="22" />
        {/* ช่องรูปสินค้า */}
        <rect className="art-img-rent" x="219" y="44" width="162" height="104" rx="14" />
        {/* หน้าปัดนาฬิกา (สื่อว่าเช่าตามเวลา) */}
        <circle className="art-glyph-fill" cx="300" cy="96" r="22" />
        {/* เข็มนาฬิกา */}
        <path className="art-glyph" d="M300 84v13l9 6" />
        {/* ป้าย "เช่า" */}
        <rect className="art-badge-rent" x="219" y="162" width="62" height="22" rx="11" />
        {/* เส้นแทนชื่อสินค้า */}
        <rect className="art-line" x="219" y="196" width="130" height="10" rx="5" />
        {/* แถบแทนราคา */}
        <rect className="art-price" x="219" y="218" width="90" height="14" rx="7" />
      </g>
      {/* ฟองแชทด้านล่าง */}
      <g className="art-chat">
        {/* ตัวฟอง */}
        <rect x="130" y="238" width="170" height="52" rx="18" />
        {/* จุดที่ 1 (กำลังพิมพ์...) */}
        <circle cx="160" cy="264" r="5" />
        {/* จุดที่ 2 */}
        <circle cx="180" cy="264" r="5" />
        {/* จุดที่ 3 */}
        <circle cx="200" cy="264" r="5" />
        {/* หางฟองแชท */}
        <path d="M262 290l10 14 4-14z" />
      </g>
    </svg>
  )
}
