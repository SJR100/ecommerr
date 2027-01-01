import { Link } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import { STORE } from './Navbar'

export default function Footer() {
  const { notify } = useApp()
  async function subscribe(e) {
    e.preventDefault()
    const form = e.currentTarget
    try {
      await api.post('/newsletter/subscribe/', { email: form.email.value })
      form.reset(); notify('Subscribed')
    } catch (err) { notify(message(err)) }
  }
  return (
    <footer className="mt-20 bg-ink py-12 text-white">
      <div className="wrap flex flex-col justify-between gap-6 md:flex-row">
        <div className="space-y-3">
          <p className="font-display text-3xl font-extrabold">{STORE}</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-5">
            {[['/products', 'Shop all'], ['/products?on_sale=true', 'Sale'], ['/account/orders', 'Your orders'], ['/account/wishlist', 'Wishlist']].map(([to, t]) => <Link key={to} to={to} className="underline-offset-4 hover:underline">{t}</Link>)}
          </nav>
        </div>
        <form onSubmit={subscribe} className="flex flex-wrap gap-2">
          <input name="email" type="email" required aria-label="Email address" placeholder="Email address" className="field !w-64 text-ink" />
          <button className="btn hover:!bg-white hover:!text-ink">Get updates</button>
        </form>
      </div>
    </footer>
  )
}
