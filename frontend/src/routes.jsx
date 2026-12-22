import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { PageLoader } from './components/common/Loading.jsx'
import Home from './pages/Home.jsx'

// The home page is part of the first download; every other page is its own file that loads when it is
// first opened (the page loader shows meanwhile). Visitors who only look at the start page load far less.
const AboutUs = lazy(() => import('./pages/AboutUs.jsx'))
const AccountOrders = lazy(() => import('./pages/account/Orders.jsx'))
const Addresses = lazy(() => import('./pages/account/Addresses.jsx'))
const Cart = lazy(() => import('./pages/Cart.jsx'))
const Catalog = lazy(() => import('./pages/Catalog.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const JobDetail = lazy(() => import('./pages/JobDetail.jsx'))
const Jobs = lazy(() => import('./pages/Jobs.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Material = lazy(() => import('./pages/Material.jsx'))
const News = lazy(() => import('./pages/News.jsx'))
const NewsArticle = lazy(() => import('./pages/NewsArticle.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const ProductDetail = lazy(() => import('./pages/ProductDetail.jsx'))
const Products = lazy(() => import('./pages/Products.jsx'))
const Contact = lazy(() => import('./pages/Contact.jsx'))
const Search = lazy(() => import('./pages/Search.jsx'))
const Services = lazy(() => import('./pages/Services.jsx'))
const Settings = lazy(() => import('./pages/account/Settings.jsx'))
const SetPassword = lazy(() => import('./pages/SetPassword.jsx'))
const Terms = lazy(() => import('./pages/Terms.jsx'))
const Imprint = lazy(() => import('./pages/Imprint.jsx'))
const Privacy = lazy(() => import('./pages/Privacy.jsx'))

// All page routes. /products also handles ?category=… (filters), /products/:id is one product, /search handles ?q=…
export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/material" element={<Material />} />
        <Route path="/services" element={<Services />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/news" element={<News />} />
        <Route path="/news/:id" element={<NewsArticle />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetail />} />
        <Route path="/search" element={<Search />} />
        <Route path="/login" element={<Login />} />
        <Route path="/set-password" element={<SetPassword />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/account/addresses" element={<Addresses />} />
        <Route path="/account/orders" element={<AccountOrders />} />
        <Route path="/account/settings" element={<Settings />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/imprint" element={<Imprint />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
