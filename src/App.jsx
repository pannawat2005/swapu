import ScrollToTop from './components/ScrollToTop'
import { Navigate, Route, Routes } from 'react-router-dom'
import AdminRoute from './auth/AdminRoute'
import ProtectedRoute from './auth/ProtectedRoute'
import InfoShell from './components/InfoShell'
import Layout from './components/Layout'
import AdminAnnouncements from './pages/admin/AdminAnnouncements'
import AdminCategories from './pages/admin/AdminCategories'
import AdminConversation from './pages/admin/AdminConversation'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminLayout from './pages/admin/AdminLayout'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminOrders from './pages/admin/AdminOrders'
import AdminPricing from './pages/admin/AdminPricing'
import AdminProducts from './pages/admin/AdminProducts'
import AdminReports from './pages/admin/AdminReports'
import AdminUsers from './pages/admin/AdminUsers'
import ChatRoomPage from './pages/ChatRoomPage'
import ChatShell, { ChatPlaceholder } from './pages/ChatsPage'
import CreditOrderPage from './pages/CreditOrderPage'
import CreditsPage from './pages/CreditsPage'
import LoginPage from './pages/LoginPage'
import NotificationsPage from './pages/NotificationsPage'
import MyProductsPage from './pages/MyProductsPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProductFormPage from './pages/ProductFormPage'
import ProductsPage from './pages/ProductsPage'
import InfoPage from './pages/InfoPage'
import ProfilePage from './pages/ProfilePage'
import UserProfilePage from './pages/UserProfilePage'
import WishlistPage from './pages/WishlistPage'
import RentalsPage from './pages/RentalsPage'

export default function App() {
  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin-login" element={<Navigate to="/admin/login" replace />} />
      <Route element={<InfoShell />}>
        <Route path="/info/:topic" element={<InfoPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id" element={<ProductDetailPage />} />
          <Route path="products/:id/edit" element={<ProductFormPage />} />
          <Route path="my-products" element={<MyProductsPage />} />
          <Route path="rentals" element={<RentalsPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="credits" element={<CreditsPage />} />
          <Route path="credits/orders/:id" element={<CreditOrderPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="chats" element={<ChatShell />}>
            <Route index element={<ChatPlaceholder />} />
            <Route path=":id" element={<ChatRoomPage />} />
          </Route>
          <Route path="profile" element={<ProfilePage />} />
          <Route path="users/:id" element={<UserProfilePage />} />

          <Route element={<AdminRoute />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="pricing" element={<AdminPricing />} />
              <Route path="announcements" element={<AdminAnnouncements />} />
              <Route path="conversations/:id" element={<AdminConversation />} />
              <Route path="categories" element={<AdminCategories />} />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
