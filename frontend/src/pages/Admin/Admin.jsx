import { useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import Overview from './Overview'
import { Banners, Brands, Categories, Coupons, Products } from './Catalog'
import { Customers, Orders, Reviews, Subscribers } from './Operations'

const PAGES = [['', 'Overview', Overview], ['orders', 'Orders', Orders], ['products', 'Products', Products], ['categories', 'Categories', Categories], ['brands', 'Brands', Brands], ['customers', 'Customers', Customers], ['coupons', 'Coupons', Coupons], ['banners', 'Banners', Banners], ['reviews', 'Reviews', Reviews], ['subscribers', 'Subscribers', Subscribers]]

export default function Admin() {
  const { user } = useApp()
  const [open, setOpen] = useState(false)
  if (!user.is_staff) return <p className="wrap mt-10">This area is for store staff. <Link className="underline" to="/">Back to the store</Link></p>
  return <div className="min-h-screen md:flex">
    <aside className="bg-ink p-4 text-white md:w-56">
      <button className="md:hidden" aria-expanded={open} onClick={() => setOpen(!open)}><Menu aria-label="Menu" /></button>
      <nav className={`${open ? 'flex' : 'hidden'} flex-col gap-1 md:flex`}>
        {PAGES.map(([path, label]) => <NavLink key={path} to={`/dashboard/${path}`} end onClick={() => setOpen(false)} className={({ isActive }) => `rounded-lg px-3 py-2 ${isActive ? 'bg-cobalt' : ''}`}>{label}</NavLink>)}
        <Link className="px-3 py-2" to="/account">My settings</Link><Link className="px-3 py-2" to="/">View store</Link>
      </nav>
    </aside>
    <main className="min-w-0 flex-1 p-4 sm:p-8"><Routes>{PAGES.map(([path, , Page]) => <Route key={path} path={path} element={<Page />} />)}</Routes></main>
  </div>
}
