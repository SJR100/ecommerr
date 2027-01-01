import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import useAddresses, { AddressForm, oneLine } from '../../components/checkout/Addresses'
import useGet, { money } from '../../utils/useGet'

export default function Checkout() {
  const { user, cart, setCart, notify } = useApp()
  const [params] = useSearchParams()
  const [coupon, setCoupon] = useState(params.get('coupon') || '')
  const [code, setCode] = useState(coupon)
  const [delivery, setDelivery] = useState('standard')
  const [method, setMethod] = useState('cod')
  const [shipping, setShipping] = useState('')
  const [billing, setBilling] = useState('')
  const [busy, setBusy] = useState(false)
  const { list, reload } = useAddresses()
  const quote = useGet(`/cart/?delivery=${delivery}&coupon=${encodeURIComponent(coupon)}`)
  const navigate = useNavigate()
  const shipTo = shipping || list?.find((a) => a.is_default_shipping)?.id || list?.[0]?.id

  if (cart && !cart.items.length) return <p className="wrap mt-10">Your cart is empty. <Link className="underline" to="/products">Browse products</Link></p>

  async function place() {
    setBusy(true)
    try {
      const { data } = await api.post('/orders/create/', { shipping_address: shipTo, ...(billing && { billing_address: billing }), coupon, delivery, payment_method: method })
      api.get('/cart/').then((r) => setCart(r.data)).catch(() => {})
      if (method === 'stripe') window.location.assign(data.checkout_url)
      else navigate(`/account/orders/${data.id}`, { state: { placed: true } })
    } catch (e) { notify(message(e)); setBusy(false) }
  }
  const radio = (name, value, current, set, label) => <label className="block rounded-lg border border-ink/20 p-3"><input type="radio" name={name} checked={current === value} onChange={() => set(value)} /> {label}</label>
  const picker = (value, set, empty, label) => <select className="field" aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{empty && <option value="">{empty}</option>}{list?.map((a) => <option key={a.id} value={a.id}>{oneLine(a)}</option>)}</select>

  return (
    <div className="wrap mt-10 grid gap-10 lg:grid-cols-[2fr_1fr]">
      <div className="space-y-8">
        <h1 className="text-4xl">Checkout</h1>
        <p>Ordering as {user.full_name ? `${user.full_name}, ` : ''}{user.email}</p>
        <section className="space-y-3"><h2 className="text-2xl">Shipping address</h2>
          {list?.length > 0 && picker(shipTo, setShipping, null, 'Shipping address')}
          <details open={list?.length === 0}><summary className="cursor-pointer underline">Add a new address</summary><AddressForm onSaved={(a) => { setShipping(a.id); reload() }} /></details>
        </section>
        <section className="space-y-3"><h2 className="text-2xl">Billing address</h2>{picker(billing, setBilling, 'Same as shipping', 'Billing address')}</section>
        <section className="space-y-2"><h2 className="text-2xl">Delivery</h2>
          {radio('delivery', 'standard', delivery, setDelivery, 'Standard')}{radio('delivery', 'express', delivery, setDelivery, 'Express')}
        </section>
        <section className="space-y-2"><h2 className="text-2xl">Payment</h2>
          {radio('pay', 'cod', method, setMethod, 'Cash on Delivery')}
          {import.meta.env.VITE_ENABLE_STRIPE === 'true' && radio('pay', 'stripe', method, setMethod, 'Card, via Stripe')}
        </section>
      </div>
      <aside className="h-fit space-y-4 rounded-2xl bg-mist p-6">
        <h2 className="text-2xl">Order summary</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setCoupon(code.trim()) }}>
          <input className="field" aria-label="Coupon code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn !px-4">Apply</button>
        </form>
        {quote.error && <p role="alert">{quote.error}</p>}
        {quote.data && <>
          {quote.data.items.map((i) => <p key={i.id} className="flex justify-between gap-3"><span>{i.quantity} × {i.name}</span><span>{money(i.unit_price * i.quantity, quote.data.currency)}</span></p>)}
          <dl className="border-t border-ink/20 pt-3">{['subtotal', 'discount', 'shipping', 'tax', 'total'].map((k) => <div key={k} className="flex justify-between capitalize last:font-semibold"><dt>{k}</dt><dd>{money(quote.data[k], quote.data.currency)}</dd></div>)}</dl>
        </>}
        <button className="btn w-full" disabled={busy || !shipTo || !quote.data} onClick={place}>Place order</button>
      </aside>
    </div>
  )
}
