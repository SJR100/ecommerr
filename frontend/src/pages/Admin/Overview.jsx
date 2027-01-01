import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import useGet from '../../utils/useGet'

export default function Overview() {
  const [days, setDays] = useState(30)
  const { data, error } = useGet('/dashboard/overview/')
  const sales = useGet(`/dashboard/sales/?days=${days}`).data?.map((r) => ({ ...r, revenue: Number(r.revenue) }))
  const recent = useGet('/dashboard/recent-orders/').data
  if (!data) return <p>{error || 'Loading…'}</p>
  const chart = (title, Chart, mark) => <div><h2 className="mb-2 text-xl">{title}</h2>
    {sales?.length ? <ResponsiveContainer width="100%" height={240}><Chart data={sales}><CartesianGrid vertical={false} /><XAxis dataKey="date" /><YAxis width={50} /><Tooltip />{mark}</Chart></ResponsiveContainer> : <p>No paid orders in this period.</p>}</div>
  return <section className="space-y-8">
    <h1 className="text-3xl font-extrabold">Overview</h1>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">{['revenue', 'orders', 'customers', 'products', 'pending', 'completed'].map((k) => <div key={k} className="rounded-2xl bg-mist p-4"><dt className="capitalize">{k}{['pending', 'completed'].includes(k) && ' orders'}</dt><dd className="font-display text-3xl">{data[k]}</dd></div>)}</dl>
    <select className="field !w-48" aria-label="Report period" value={days} onChange={(e) => setDays(e.target.value)}>{[7, 30, 90, 365].map((d) => <option key={d} value={d}>Last {d} days</option>)}</select>
    <div className="grid gap-6 xl:grid-cols-2">
      {chart('Revenue', LineChart, <Line dataKey="revenue" stroke="#2743e3" strokeWidth={2} />)}
      {chart('Paid orders', BarChart, <Bar dataKey="orders" fill="#14213d" />)}
    </div>
    <div className="grid gap-6 md:grid-cols-3">
      <div><h2 className="text-xl">Low stock</h2>{!data.low_stock.length && <p>Stock levels are fine.</p>}{data.low_stock.map((v) => <p key={v.sku}>{v.product__name} ({v.sku}): {v.stock}</p>)}</div>
      <div><h2 className="text-xl">Best sellers</h2>{!data.best_sellers.length && <p>No sales yet.</p>}{data.best_sellers.map((p) => <p key={p.id}>{p.name}: {p.sold_count} sold</p>)}</div>
      <div><h2 className="text-xl">Recent orders</h2>{recent?.map((o) => <p key={o.id}>#{o.id} {o.customer}, {o.status}</p>)}<Link className="underline" to="/dashboard/orders">All orders</Link></div>
    </div>
  </section>
}
