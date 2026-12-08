// ============================================================================
// ไฟล์: swapu-web/src/main.jsx
// หน้าที่: จุดเริ่มต้นของเว็บทั้งหมด (entry point) — Vite โหลดไฟล์นี้เป็นไฟล์แรกจาก index.html
//         ทำหน้าที่ import CSS ทุกไฟล์ตามลำดับ แล้ว "เสียบ" แอป React ลงใน <div id="root">
// ใช้ที่หน้า: ทุกหน้า (ไม่ใช่หน้าใดหน้าหนึ่ง)
// ============================================================================

import { StrictMode } from 'react' // StrictMode = โหมดตรวจโค้ดของ React (เตือนปัญหาตอน dev เท่านั้น)
import { createRoot } from 'react-dom/client' // ฟังก์ชันสร้างจุดวาด React ลงบน DOM จริง
import { BrowserRouter } from 'react-router-dom' // ตัวจัดการ URL ของเว็บ (ทำให้เปลี่ยนหน้าได้โดยไม่โหลดใหม่)
// ---- CSS: ลำดับสำคัญมาก ไฟล์ที่ import ทีหลังจะ "ชนะ" ไฟล์ก่อนหน้าถ้าชื่อ class ซ้ำกัน ----
import './index.css' // CSS พื้นฐานของทั้งเว็บ (reset, font)
import './App.css' // ตัวแปรสีธีม (โหมดสว่าง/มืด) และสไตล์ปุ่มหลัก
import './market.css' // สไตล์ฐานเดิมของตลาด (ห้ามแก้ไฟล์นี้ ตามที่เจ้าของโปรเจกต์ขอ)
import './notifications.css' // สไตล์หน้าการแจ้งเตือน
import './navbar.css' // สไตล์แถบเมนูด้านบน
import './home.css' // สไตล์หน้าแรก (รายการสินค้า)
import './product-detail.css' // สไตล์หน้ารายละเอียดสินค้า
import './colors.css' // กำหนดบทบาทสี (ป้ายขาย/เช่า, ราคา ฯลฯ)
import './login.css' // สไตล์หน้าเข้าสู่ระบบ
import './chat.css' // สไตล์หน้าแชท
import './admin.css' // สไตล์หน้าแอดมิน
import './unslop.css' // ชุดปรับดีไซน์ใหม่ (ส่วนที่ 1)
import './unslop-grid.css' // ชุดปรับดีไซน์ใหม่: ระบบกริด
import './unslop-scale.css' // ชุดปรับดีไซน์ใหม่: ขนาดตัวอักษร/ระยะห่าง
import './unslop-details.css' // ชุดปรับดีไซน์ใหม่: รายละเอียดเล็กๆ
import './unslop-login.css' // ชุดปรับดีไซน์ใหม่: หน้า login
import './credits.css' // สไตล์หน้าเครดิต / ซื้อเครดิต
import './shop.css' // สไตล์ร้าน/การ์ดสินค้า
import './ui.css' // สไตล์คอมโพเนนต์ทั่วไป
import './admin-ux.css' // ปรับ UX หน้าแอดมินเพิ่มเติม
import './my-products.css' // สไตล์หน้า "ประกาศของฉัน"
import './ui-kit.css' // ชุด UI กลาง (โหลดท้ายสุด จึงชนะทุกไฟล์)
import App from './App.jsx' // คอมโพเนนต์หลักที่เก็บตารางเส้นทาง (route) ของทุกหน้า
import AuthProvider from './auth/AuthProvider.jsx' // ตัวเก็บสถานะการล็อกอิน (ใครล็อกอินอยู่)
import FeedbackProvider from './components/FeedbackProvider.jsx' // ตัวให้บริการ toast และกล่องยืนยันทั้งเว็บ

// หา <div id="root"> ใน index.html แล้ววาดแอปลงไป
createRoot(document.getElementById('root')).render(
  // ครอบด้วย StrictMode เพื่อให้ React ช่วยเตือนปัญหาตอนพัฒนา
  <StrictMode>
    {/* BrowserRouter: เปิดใช้ระบบเปลี่ยนหน้าตาม URL */}
    <BrowserRouter>
      {/* AuthProvider: ทุกหน้าข้างในรู้ได้ว่าใครล็อกอินอยู่ */}
      <AuthProvider>
        {/* FeedbackProvider: ทุกหน้าข้างในเรียกใช้ toast / กล่องยืนยันได้ */}
        <FeedbackProvider>
          {/* App: ตัวเลือกว่าจะแสดงหน้าไหนตาม URL */}
          <App />
        </FeedbackProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
