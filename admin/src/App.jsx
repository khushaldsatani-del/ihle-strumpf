import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AdminLayout from './components/layout/AdminLayout.jsx'
import AuthProvider from './context/AuthProvider.jsx'
import DataProvider from './context/DataProvider.jsx'
import LoadingScreen from './components/LoadingScreen.jsx'
import { useAuth } from './context/contexts.js'
import CustomerDetail from './pages/CustomerDetail.jsx'
import Customers from './pages/Customers.jsx'
import Import from './pages/Import.jsx'
import JobEdit from './pages/JobEdit.jsx'
import Jobs from './pages/Jobs.jsx'
import Login from './pages/Login.jsx'
import News from './pages/News.jsx'
import NewsEdit from './pages/NewsEdit.jsx'
import NotFound from './pages/NotFound.jsx'
import OrderDetail from './pages/OrderDetail.jsx'
import Orders from './pages/Orders.jsx'
import ProductDetail from './pages/ProductDetail.jsx'
import Products from './pages/Products.jsx'
import ResetPassword from './pages/ResetPassword.jsx'

// Every admin page needs a login; after logging in, the admin lands on the page they asked for.
// The data is only loaded once someone is logged in; until then the start screen shows the progress.
function RequireAuth({ children }) {
  const { user, checking, boot } = useAuth()
  const location = useLocation()
  if (checking) return <LoadingScreen {...boot} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <DataProvider>{children}</DataProvider>
}

// Phase 1 scope (Ihle's brief): check imported articles, customers and orders, with search and filters
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/orders" replace />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:orderNo" element={<OrderDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:number" element={<CustomerDetail />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductDetail />} />
          <Route path="import" element={<Import />} />
          <Route path="news" element={<News />} />
          <Route path="news/:id" element={<NewsEdit />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/:id" element={<JobEdit />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
