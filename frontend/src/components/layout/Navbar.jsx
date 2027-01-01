import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, Menu, Search, ShoppingBag, User } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import useGet from '../../utils/useGet'

export const STORE = import.meta.env.VITE_STORE_NAME || 'Marlow'

export default function Navbar() {
  const { user, cart } = useApp()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const hints = useGet(term.length > 1 ? `/products/?search=${encodeURIComponent(term)}` : null)
  const go = (path) => { setTerm(''); setOpen(false); navigate(path) }
  const links = (
    <>
      <Link to="/products" onClick={() => setOpen(false)}>Shop all</Link>
      <Link to="/products?ordering=-created_at" onClick={() => setOpen(false)}>New in</Link>
      <Link to="/products?on_sale=true" onClick={() => setOpen(false)}>Sale</Link>
    </>
  )
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper">
      <div className="wrap flex flex-wrap items-center gap-4 py-3">
        <button className="md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Menu /></button>
        <Link to="/" className="font-display text-2xl font-extrabold">{STORE}</Link>
        <nav className="hidden gap-5 md:flex">{links}</nav>
        <form className="relative order-last w-full md:order-none md:ml-auto md:w-72" onSubmit={(e) => { e.preventDefault(); go(`/products?search=${encodeURIComponent(term)}`) }}>
          <Search size={18} className="absolute left-3 top-3 text-ink/50" />
          <input className="field !pl-10" aria-label="Search products" placeholder="Search products" value={term} onChange={(e) => setTerm(e.target.value)} />
          {hints.data && <ul className="absolute inset-x-0 top-full rounded-lg border border-ink/10 bg-white">
            {hints.data.results.slice(0, 5).map((p) => <li key={p.id}><button type="button" className="w-full px-3 py-2 text-left hover:bg-mist" onClick={() => go(`/products/${p.id}`)}>{p.name}</button></li>)}
          </ul>}
        </form>
        <div className="ml-auto flex items-center gap-4 md:ml-0">
          <Link to="/account/wishlist" aria-label="Wishlist"><Heart /></Link>
          <Link to={user ? '/account' : '/login'} aria-label={user ? 'Account' : 'Sign in'}><User /></Link>
          <Link to="/cart" aria-label="Cart" className="relative"><ShoppingBag />
            {cart?.count > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-marigold px-1.5 text-xs font-semibold">{cart.count}</span>}
          </Link>
        </div>
        {open && <nav className="order-last flex w-full flex-col gap-3 py-2 md:hidden">{links}</nav>}
      </div>
    </header>
  )
}
