import { useEffect, useState } from 'react'
import { api } from '../../services/api'
import ProductCard from './ProductCard'

export default function RecentlyViewed({ current }) {
  const [items, setItems] = useState([])
  useEffect(() => {
    let ids = []
    try {
      ids = JSON.parse(localStorage.getItem('recent')) || []
      if (current) localStorage.setItem('recent', JSON.stringify([current, ...ids.filter((i) => i !== current)].slice(0, 5)))
    } catch { /* storage unavailable */ }
    Promise.allSettled(ids.filter((i) => i !== current).slice(0, 4).map((i) => api.get(`/products/${i}/`)))
      .then((all) => setItems(all.filter((r) => r.status === 'fulfilled').map((r) => r.value.data)))
  }, [current])
  if (!items.length) return null
  return <section className="wrap mt-16"><h2 className="mb-6 text-3xl">Recently viewed</h2><div className="grid-products">{items.map((p) => <ProductCard key={p.id} product={p} />)}</div></section>
}
