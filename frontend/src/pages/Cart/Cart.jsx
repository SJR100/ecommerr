import { Link } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import { money } from '../../utils/useGet'

export default function Cart() {
  const { user, ready, cart, setCart, notify } = useApp()
  if (!ready) return <p className="wrap mt-10">Loading cart…</p>
  if (!user) return <p className="wrap mt-10"><Link className="underline" to="/login">Sign in</Link> to see your cart.</p>
  const run = (request) => request.then((r) => setCart(r.data)).catch((e) => notify(message(e)))
  return (
    <div className="wrap mt-10 max-w-3xl">
      <h1 className="mb-6 text-4xl">Your cart</h1>
      {!cart?.items.length ? <p>Your cart is empty. <Link className="underline" to="/products">Browse products</Link></p> : <>
        {cart.items.map((i) => <div key={i.id} className="flex flex-wrap items-center gap-4 border-b border-ink/10 py-4">
          {i.image ? <img src={i.image} alt="" className="h-20 w-16 rounded-lg object-cover" /> : <div aria-hidden className="h-20 w-16 rounded-lg bg-mist" />}
          <Link className="mr-auto font-semibold" to={`/products/${i.product}`}>{i.name} {i.size} {i.color}</Link>
          <input key={i.quantity} type="number" min="1" max={i.stock} defaultValue={i.quantity} aria-label={`Quantity of ${i.name}`} className="field !w-20" onBlur={(e) => Number(e.target.value) !== i.quantity && run(api.patch('/cart/update/', { item: i.id, quantity: e.target.value }))} />
          <span>{money(i.unit_price * i.quantity, cart.currency)}</span>
          <button className="underline" onClick={() => run(api.delete(`/cart/remove/${i.id}/`))}>Remove</button>
        </div>)}
        <dl className="mt-6 space-y-1">{['subtotal', 'discount', 'shipping', 'tax', 'total'].map((k) => <div key={k} className="flex justify-between capitalize last:text-xl last:font-semibold"><dt>{k}</dt><dd>{money(cart[k], cart.currency)}</dd></div>)}</dl>
        <Link to="/checkout" className="btn mt-6 w-full">Proceed to checkout</Link>
        <p className="mt-2 text-sm">Add coupons and choose delivery at checkout.</p>
      </>}
    </div>
  )
}
