import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import RequireAuth from './routes/RequireAuth'
import Home from './pages/Home/Home'
const Products = lazy(() => import('./pages/Products/Products'))
const ProductDetails = lazy(() => import('./pages/ProductDetails/ProductDetails'))
const Cart = lazy(() => import('./pages/Cart/Cart'))
const Auth = lazy(() => import('./pages/Auth/Auth'))
const Checkout = lazy(() => import('./pages/Checkout/Checkout'))
const Admin = lazy(() => import('./pages/Admin/Admin'))
const account = (name) => lazy(() => import('./pages/Account/Account').then((m) => ({ default: m[name] })))
const [Layout, Profile, Orders, OrderDetail, Wishlist, Reviews] = ['default', 'Profile', 'Orders', 'OrderDetail', 'Wishlist', 'Reviews'].map(account)

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const auth = { login: 'login', register: 'register', 'forgot-password': 'forgot', 'reset-password': 'reset', 'verify-email': 'verify' }
  if (pathname.startsWith('/dashboard')) return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <Routes><Route element={<RequireAuth />}><Route path="/dashboard/*" element={<Admin />} /></Route></Routes>
    </Suspense>
  )
  return (
    <>
      <Navbar />
      <main className="min-h-[60vh]">
        <Suspense fallback={<p className="wrap mt-10">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/products/:id" element={<ProductDetails />} />
            <Route path="/cart" element={<Cart />} />
            {Object.entries(auth).map(([path, mode]) => <Route key={path} path={`/${path}`} element={<Auth key={mode} mode={mode} />} />)}
            <Route element={<RequireAuth />}>
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/account" element={<Layout />}>
                <Route index element={<Profile />} />
                <Route path="orders" element={<Orders />} />
                <Route path="orders/:id" element={<OrderDetail />} />
                <Route path="wishlist" element={<Wishlist />} />
                <Route path="reviews" element={<Reviews />} />
              </Route>
            </Route>
            <Route path="*" element={<p className="wrap mt-10">Page not found.</p>} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  )
}
