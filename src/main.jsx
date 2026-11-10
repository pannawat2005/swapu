import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './App.css'
import './market.css'
import './notifications.css'
import './navbar.css'
import './home.css'
import './product-detail.css'
import './colors.css'
import './login.css'
import './chat.css'
import './admin.css'
import './unslop.css'
import './unslop-grid.css'
import './unslop-scale.css'
import './unslop-details.css'
import './unslop-login.css'
import './credits.css'
import './shop.css'
import './ui.css'
import './admin-ux.css'
import App from './App.jsx'
import AuthProvider from './auth/AuthProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
