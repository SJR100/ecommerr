import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import { Table, useList } from '../../components/dashboard/Crud'
import { oneLine } from '../../components/checkout/Addresses'
import { money } from '../../utils/useGet'

const NEXT = { pending: 'confirmed', confirmed: 'processing', processing: 'shipped', shipped: 'delivered' }

export function Orders() {
  const [params] = useSearchParams()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(null)
  const list = useList(`/orders/?status=${status}&search=${encodeURIComponent(search)}&user=${params.get('user') || ''}`)
  const move = (o, to) => list.run(api.post(`/orders/${o.id}/set-status/`, { status: to }), 'Order updated')
  return <section>
    <h1 className="mb-4 text-3xl font-extrabold">Orders</h1>
    <div className="mb-4 flex flex-wrap gap-3">
      <input className="field !w-64" aria-label="Search orders" placeholder="Order number or email" onChange={(e) => { setSearch(e.target.value); list.reset() }} />
      <select className="field !w-48" aria-label="Status" onChange={(e) => { setStatus(e.target.value); list.reset() }}><option value="">All statuses</option>{[...Object.keys(NEXT), 'delivered', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
    </div>
    <Table head={['Order', 'Customer', 'Total', 'Status', 'Payment', 'Actions']} rows={list.rows} error={list.error}>
      {(o) => <tr key={o.id}><td><button className="underline" onClick={() => setOpen(o)}>#{o.id}</button></td><td>{o.customer}</td><td>{money(o.total, o.currency)}</td><td>{o.status}</td><td>{o.payment_method}, {o.payment_status}</td>
        <td className="space-x-3">{NEXT[o.status] && <button className="underline" onClick={() => move(o, NEXT[o.status])}>Mark {NEXT[o.status]}</button>}
          {['pending', 'confirmed', 'processing'].includes(o.status) && <button className="underline" onClick={() => move(o, 'cancelled')}>Cancel</button>}</td></tr>}
    </Table>
    {list.pager}
    {open && <div className="mt-6 rounded-2xl bg-mist p-4"><h2 className="text-xl">Order #{open.id}</h2>
      {open.items.map((i) => <p key={i.id}>{i.quantity} × {i.product_name} {i.size} {i.color} ({i.sku})</p>)}<p>Ship to: {oneLine(open.shipping_address)}</p><p>Bill to: {oneLine(open.billing_address)}</p></div>}
  </section>
}

export function Customers() {
  const list = useList('/dashboard/customers/')
  return <section><h1 className="mb-4 text-3xl font-extrabold">Customers</h1>
    <Table head={['Name', 'Email', 'Joined', 'Orders', 'Account']} rows={list.rows} error={list.error}>
      {(c) => <tr key={c.id}><td>{c.full_name}</td><td>{c.email}</td><td>{new Date(c.date_joined).toLocaleDateString()}</td><td><Link className="underline" to={`/dashboard/orders?user=${c.id}`}>{c.order_count} orders</Link></td>
        <td><button className="underline" onClick={() => list.run(api.patch(`/dashboard/customers/${c.id}/`, { is_active: !c.is_active }))}>{c.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>}
    </Table>{list.pager}</section>
}

export function Reviews() {
  const list = useList('/reviews/')
  return <section><h1 className="mb-4 text-3xl font-extrabold">Reviews</h1>
    <Table head={['Author', 'Rating', 'Comment', 'Actions']} rows={list.rows} error={list.error}>
      {(r) => <tr key={r.id}><td>{r.author}</td><td>{r.rating}</td><td>{r.comment}</td><td className="space-x-3">
        <button className="underline" onClick={() => list.run(api.patch(`/reviews/${r.id}/`, { is_approved: !r.is_approved }))}>{r.is_approved ? 'Hide' : 'Approve'}</button>
        <button className="underline" onClick={() => list.run(api.delete(`/reviews/${r.id}/`), 'Deleted')}>Delete</button></td></tr>}
    </Table>{list.pager}</section>
}

export function Subscribers() {
  const list = useList('/newsletter/subscribers/')
  return <section><h1 className="mb-4 text-3xl font-extrabold">Newsletter subscribers</h1>
    <Table head={['Email', 'Joined']} rows={list.rows} error={list.error}>{(s) => <tr key={s.id}><td>{s.email}</td><td>{new Date(s.created_at).toLocaleDateString()}</td></tr>}</Table>{list.pager}</section>
}
