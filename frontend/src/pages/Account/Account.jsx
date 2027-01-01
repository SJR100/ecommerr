import { useState } from 'react'
import { NavLink, Outlet, useLocation, useParams, Link } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import useAddresses, { AddressForm, oneLine } from '../../components/checkout/Addresses'
import ProductCard from '../../components/products/ProductCard'
import useGet, { money } from '../../utils/useGet'

export default function AccountLayout() {
  const { user } = useApp()
  return (
    <div className="wrap mt-10">
      <nav className="mb-8 flex gap-5 overflow-x-auto border-b border-ink/10 pb-3">
        {[['/account', 'Profile'], ['/account/orders', 'Orders'], ['/account/wishlist', 'Wishlist'], ['/account/reviews', 'Reviews']].map(([to, t]) => <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'font-semibold text-cobalt' : '')}>{t}</NavLink>)}
        {user.is_staff && <NavLink to="/dashboard">Store dashboard</NavLink>}
      </nav>
      <Outlet />
    </div>
  )
}

export function Profile() {
  const { user, notify, logout } = useApp()
  const { list, reload } = useAddresses()
  const run = (request, done, then) => request.then(() => { notify(done); then?.() }).catch((e) => notify(message(e)))
  const submit = (fn) => (e) => { e.preventDefault(); fn(Object.fromEntries(new FormData(e.currentTarget))) }
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="space-y-8">
        <form className="space-y-3" onSubmit={submit((v) => run(api.patch('/auth/me/', v), 'Profile saved'))}>
          <h2 className="text-2xl">Personal information</h2><p>{user.email}</p>
          <input name="full_name" aria-label="Full name" className="field" defaultValue={user.full_name} required />
          <button className="btn">Save profile</button>
        </form>
        <form className="space-y-3" onSubmit={submit((v) => run(api.post('/auth/password-change/', v), 'Password changed. Sign in again.', () => window.location.assign('/login')))}>
          <h2 className="text-2xl">Change password</h2>
          <input name="old_password" type="password" aria-label="Current password" placeholder="Current password" className="field" required />
          <input name="password" type="password" aria-label="New password" placeholder="New password" className="field" required />
          <button className="btn">Change password</button>
        </form>
        <button className="underline" onClick={logout}>Sign out</button>
      </div>
      <div className="space-y-4">
        <h2 className="text-2xl">Saved addresses</h2>
        {list?.map((a) => <div key={a.id} className="border-b border-ink/10 pb-3"><p>{oneLine(a)}</p>
          {a.is_default_shipping ? <span className="text-sm">Default</span> : <button className="mr-4 underline" onClick={() => run(api.patch(`/addresses/${a.id}/`, { is_default_shipping: true }), 'Default updated', reload)}>Make default</button>}
          <button className="ml-3 underline" onClick={() => run(api.delete(`/addresses/${a.id}/`), 'Address removed', reload)}>Remove</button>
        </div>)}
        <AddressForm onSaved={reload} />
      </div>
    </div>
  )
}

export function Orders() {
  const { user } = useApp()
  const [page, setPage] = useState(1)
  const { data, error, loading } = useGet(`/orders/?page=${page}&user=${user.id}`)
  if (loading || error) return <p>{error || 'Loading orders…'}</p>
  if (!data.results.length) return <p>No orders yet. <Link className="underline" to="/products">Start shopping</Link></p>
  return <>
    {data.results.map((o) => <Link key={o.id} to={`/account/orders/${o.id}`} className="flex flex-wrap justify-between gap-2 border-b border-ink/10 py-4"><span>Order #{o.id}, {new Date(o.created_at).toLocaleDateString()}</span><span className="capitalize">{o.status}</span><span>{money(o.total, o.currency)}</span></Link>)}
    <div className="mt-6 flex gap-3"><button className="btn" disabled={!data.previous} onClick={() => setPage(page - 1)}>Previous</button><button className="btn" disabled={!data.next} onClick={() => setPage(page + 1)}>Next</button></div>
  </>
}

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered']

export function OrderDetail() {
  const { id } = useParams()
  const { state } = useLocation()
  const { notify } = useApp()
  const [version, setVersion] = useState(0)
  const { data: o, error, loading } = useGet(`/orders/${id}/?v=${version}`)
  if (loading || error) return <p>{error || 'Loading order…'}</p>
  const cancel = () => api.post(`/orders/${id}/cancel/`).then(() => { notify('Order cancelled'); setVersion(version + 1) }).catch((e) => notify(message(e)))
  return (
    <div className="max-w-3xl space-y-6">
      {state?.placed && <p className="rounded-lg bg-marigold p-4 font-semibold">Order placed. Thank you!</p>}
      <h1 className="text-3xl">Order #{o.id}</h1>
      {o.status === 'cancelled' ? <p>This order was cancelled.</p> : <ol aria-label="Order tracking" className="grid grid-cols-5 gap-1 text-xs sm:text-sm">{STEPS.map((s, i) => <li key={s} aria-current={s === o.status ? 'step' : undefined} className={`border-t-4 pt-2 capitalize ${i <= STEPS.indexOf(o.status) ? 'border-cobalt font-semibold' : 'border-mist'}`}>{s}</li>)}</ol>}
      {o.items.map((i) => <div key={i.id} className="flex flex-wrap justify-between gap-2 border-b border-ink/10 py-2"><span>{i.quantity} × {i.product_name} {i.size} {i.color}</span><span>{money(i.unit_price * i.quantity, o.currency)}</span>
        {o.status === 'delivered' && i.product && <Link className="underline" to={`/products/${i.product}#review`}>Write a review</Link>}</div>)}
      <p>Discount {money(o.discount, o.currency)}, shipping {money(o.shipping, o.currency)}, tax {money(o.tax, o.currency)}</p>
      <p className="text-xl font-semibold">Total {money(o.total, o.currency)}</p>
      <p>Ship to: {oneLine(o.shipping_address)}</p><p>Bill to: {oneLine(o.billing_address)}</p>
      <p>Payment: {o.payment_method === 'cod' ? 'Cash on Delivery' : 'Stripe'}, {o.payment_status?.replace('_', ' ')}</p>
      {o.payment_method === 'stripe' && o.payment_status === 'pending' && o.status === 'pending' && <a className="btn" href={o.checkout_url}>Complete payment</a>}
      {['pending', 'confirmed'].includes(o.status) && <button className="underline" onClick={cancel}>Cancel order</button>}
    </div>
  )
}

export function Wishlist() {
  const { notify } = useApp()
  const [version, setVersion] = useState(0)
  const { data, error, loading } = useGet(`/wishlist/?v=${version}`)
  if (loading || error) return <p>{error || 'Loading wishlist…'}</p>
  if (!data.length) return <p>Your wishlist is empty. <Link className="underline" to="/products">Find something to save</Link></p>
  return <div className="grid-products">{data.map((w) => <div key={w.id} className="flex flex-col gap-2"><ProductCard product={w.product} />
    <button className="underline" onClick={() => api.delete(`/wishlist/remove/${w.id}/`).then(() => setVersion(version + 1)).catch((e) => notify(message(e)))}>Remove</button></div>)}</div>
}

export function Reviews() {
  const { notify } = useApp()
  const [version, setVersion] = useState(0)
  const { data } = useGet(`/reviews/?mine=true&v=${version}`)
  if (data && !data.results.length) return <p>You haven’t reviewed anything yet. Delivered orders have a review link.</p>
  return data?.results.map((r) => <div key={r.id} className="border-b border-ink/10 py-3">
    <Link className="underline" to={`/products/${r.product}`}>{'★'.repeat(r.rating)} View product</Link><p>{r.comment}</p>
    <button className="underline" onClick={() => api.delete(`/reviews/${r.id}/`).then(() => setVersion(version + 1)).catch((e) => notify(message(e)))}>Delete review</button>
  </div>) || <p>Loading reviews…</p>
}
