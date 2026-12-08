// ============================================================================
// ไฟล์: swapu-web/src/App.jsx
// หน้าที่: "ตารางเส้นทาง" ของเว็บ — บอกว่า URL ไหนเปิดหน้า (ไฟล์) ไหน
//         อยากรู้ว่าหน้าที่เห็นบนจออยู่ไฟล์อะไร ให้ดู URL แล้วมาหาในไฟล์นี้
// ใช้ที่หน้า: ทุกหน้า
// ============================================================================
import ScrollToTop from './components/ScrollToTop' // เลื่อนขึ้นบนสุดเมื่อเปลี่ยนหน้า
import { Navigate, Route, Routes } from 'react-router-dom' // เครื่องมือกำหนดเส้นทาง
import AdminRoute from './auth/AdminRoute' // ประตูกั้นหน้าแอดมิน
import ProtectedRoute from './auth/ProtectedRoute' // ประตูกั้นหน้าที่ต้องล็อกอิน
import InfoShell from './components/InfoShell' // โครงหน้าข้อมูลสาธารณะ
import Layout from './components/Layout' // โครงหน้าหลัก (เมนูบน/ล่าง)
import AdminAnnouncements from './pages/admin/AdminAnnouncements' // /admin/announcements
import AdminCategories from './pages/admin/AdminCategories' // /admin/categories
import AdminConversation from './pages/admin/AdminConversation' // /admin/conversations/:id
import AdminDashboard from './pages/admin/AdminDashboard' // /admin
import AdminLayout from './pages/admin/AdminLayout' // โครงหน้าแอดมิน (เมนูด้านข้าง)
import AdminLoginPage from './pages/AdminLoginPage' // /admin/login
import AdminOrders from './pages/admin/AdminOrders' // /admin/orders
import AdminPricing from './pages/admin/AdminPricing' // /admin/pricing
import AdminProducts from './pages/admin/AdminProducts' // /admin/products
import AdminReports from './pages/admin/AdminReports' // /admin/reports
import AdminUsers from './pages/admin/AdminUsers' // /admin/users
import ChatRoomPage from './pages/ChatRoomPage' // /chats/:id
import ChatShell, { ChatPlaceholder } from './pages/ChatsPage' // /chats
import CreditOrderPage from './pages/CreditOrderPage' // /credits/orders/:id
import CreditsPage from './pages/CreditsPage' // /credits
import LoginPage from './pages/LoginPage' // /login
import NotificationsPage from './pages/NotificationsPage' // /notifications
import OrdersPage from './pages/OrdersPage' // /orders
import MyProductsPage from './pages/MyProductsPage' // /my-products
import ProductDetailPage from './pages/ProductDetailPage' // /products/:id
import ProductFormPage from './pages/ProductFormPage' // /products/new, /products/:id/edit
import ProductsPage from './pages/ProductsPage' // / (หน้าแรก)
import InfoPage from './pages/InfoPage' // /info/:topic
import ProfilePage from './pages/ProfilePage' // /profile
import UserProfilePage from './pages/UserProfilePage' // /users/:id
import WishlistPage from './pages/WishlistPage' // /wishlist
import RentalsPage from './pages/RentalsPage' // /rentals

export default function App() {
  return (
    <>
    {/* เลื่อนขึ้นบนสุดทุกครั้งที่เปลี่ยนหน้า */}
    <ScrollToTop />
    {/* รายการเส้นทางทั้งหมด */}
    <Routes>
      {/* ---------- หน้าที่ไม่ต้องล็อกอิน ---------- */}
      {/* หน้าเข้าสู่ระบบนักศึกษา */}
      <Route path="/login" element={<LoginPage />} />
      {/* หน้าเข้าสู่ระบบแอดมิน */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      {/* ลิงก์เก่า ส่งต่อไป /admin/login */}
      <Route path="/admin-login" element={<Navigate to="/admin/login" replace />} />
      {/* หน้าข้อมูล ช่วยเหลือ/กฎ/ติดต่อ */}
      <Route element={<InfoShell />}>
        <Route path="/info/:topic" element={<InfoPage />} />
      </Route>

      {/* ---------- หน้าที่ต้องล็อกอิน ---------- */}
      <Route element={<ProtectedRoute />}>
        {/* ทุกหน้าด้านล่างมีเมนูบนจาก Layout */}
        <Route element={<Layout />}>
          {/* หน้าแรก: ตลาด */}
          <Route index element={<ProductsPage />} />
          {/* ลงขายใหม่ */}
          <Route path="products/new" element={<ProductFormPage />} />
          {/* รายละเอียดสินค้า */}
          <Route path="products/:id" element={<ProductDetailPage />} />
          {/* แก้ไขสินค้า */}
          <Route path="products/:id/edit" element={<ProductFormPage />} />
          {/* ประกาศของฉัน */}
          <Route path="my-products" element={<MyProductsPage />} />
          {/* การเช่า */}
          <Route path="rentals" element={<RentalsPage />} />
          {/* ที่บันทึกไว้ */}
          <Route path="wishlist" element={<WishlistPage />} />
          {/* เติมเครดิต */}
          <Route path="credits" element={<CreditsPage />} />
          {/* ออเดอร์เครดิต */}
          <Route path="credits/orders/:id" element={<CreditOrderPage />} />
          {/* ประวัติการซื้อขาย */}
          <Route path="orders" element={<OrdersPage />} />
          {/* การแจ้งเตือน */}
          <Route path="notifications" element={<NotificationsPage />} />
          {/* แชท: รายการห้อง + ห้องที่เลือก */}
          <Route path="chats" element={<ChatShell />}>
            <Route index element={<ChatPlaceholder />} />
            <Route path=":id" element={<ChatRoomPage />} />
          </Route>
          {/* โปรไฟล์ของฉัน */}
          <Route path="profile" element={<ProfilePage />} />
          {/* โปรไฟล์สาธารณะของผู้ใช้ */}
          <Route path="users/:id" element={<UserProfilePage />} />

          {/* ---------- หน้าแอดมิน (ต้องเป็นแอดมิน) ---------- */}
          <Route element={<AdminRoute />}>
            <Route path="admin" element={<AdminLayout />}>
              {/* ภาพรวม */}
              <Route index element={<AdminDashboard />} />
              {/* ผู้ใช้ */}
              <Route path="users" element={<AdminUsers />} />
              {/* ประกาศ */}
              <Route path="products" element={<AdminProducts />} />
              {/* รายงาน */}
              <Route path="reports" element={<AdminReports />} />
              {/* ออเดอร์เครดิต */}
              <Route path="orders" element={<AdminOrders />} />
              {/* ราคา/แพ็กเกจ */}
              <Route path="pricing" element={<AdminPricing />} />
              {/* โปรโมชัน */}
              <Route path="announcements" element={<AdminAnnouncements />} />
              {/* อ่านแชทที่ถูกรายงาน */}
              <Route path="conversations/:id" element={<AdminConversation />} />
              {/* หมวดหมู่ */}
              <Route path="categories" element={<AdminCategories />} />
            </Route>
          </Route>
        </Route>
      </Route>

      {/* URL อื่นที่ไม่รู้จัก: กลับหน้าแรก */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
