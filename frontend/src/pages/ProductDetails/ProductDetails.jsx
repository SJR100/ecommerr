import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import ProductGrid from '../../components/products/ProductGrid'
import { Picture } from '../../components/products/ProductCard'
import RecentlyViewed from '../../components/products/RecentlyViewed'
import useGet, { money } from '../../utils/useGet'

function Details({ product }) {
  const { user, setCart, notify } = useApp()
  const navigate = useNavigate()
  const [image, setImage] = useState(product.images[0]?.image)
  const [variant, setVariant] = useState(product.variants.find((v) => v.stock > 0))
  const [quantity, setQuantity] = useState(1)
  const [posted, setPosted] = useState(0)
  const reviews = useGet(`/reviews/?product=${product.id}&v=${posted}`)
  async function review(e) {
    e.preventDefault()
    const form = e.currentTarget
    try {
      await api.post('/reviews/create/', { ...Object.fromEntries(new FormData(form)), product: product.id })
      form.reset(); setPosted(posted + 1); notify('Review posted')
    } catch (err) { notify(message(err)) }
  }
  const related = useGet(`/products/?category=${product.category}`)

  async function send(url, body, done, then) {
    if (!user) return navigate('/login')
    try {
      const { data } = await api.post(url, body)
      if (url.startsWith('/cart')) setCart(data)
      notify(done); if (then) navigate(then)
    } catch (e) { notify(message(e)) }
  }
  const add = (then) => send('/cart/add/', { variant: variant.id, quantity }, 'Added to cart', then)

  return (
    <div className="wrap mt-8">
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <Picture product={product} src={image} className="rounded-3xl" />
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {product.images.length > 1 && product.images.map((i) => <button key={i.id} onClick={() => setImage(i.image)} className="w-20 shrink-0"><img src={i.image} alt={i.alt || product.name} className="aspect-square rounded-lg object-cover" /></button>)}
          </div>
        </div>
        <div className="space-y-5">
          <p>{product.brand_name}</p>
          <h1 className="text-4xl md:text-5xl">{product.name}</h1>
          <p className="text-2xl">{money(product.final_price, product.currency)} {product.discount_percent > 0 && <><s className="text-ink/50">{money(product.price, product.currency)}</s> <span className="rounded bg-marigold px-2 text-base">{product.discount_percent}% off</span></>}</p>
          <p>{product.description}</p>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => <button key={v.id} disabled={!v.stock} aria-pressed={variant?.id === v.id} onClick={() => { setVariant(v); setQuantity(1) }} className="rounded-lg border border-ink/20 px-4 py-2 aria-pressed:border-cobalt aria-pressed:bg-mist disabled:line-through disabled:opacity-40">{[v.size, v.color].filter(Boolean).join(', ') || 'Standard'}</button>)}
          </div>
          <p>{variant ? `${variant.stock} in stock` : 'Sold out'}</p>
          <label className="block">Quantity <input type="number" min="1" max={variant?.stock} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="field !w-24" /></label>
          <div className="flex flex-wrap gap-3">
            <button className="btn" disabled={!variant} onClick={() => add()}>Add to cart</button>
            <button className="btn !bg-ink" disabled={!variant} onClick={() => add('/cart')}>Buy now</button>
            <button className="underline" onClick={() => send('/wishlist/add/', { product: product.id }, 'Saved to wishlist')}>Save to wishlist</button>
          </div>
          <dl>{Object.entries(product.specifications).map(([k, v]) => <div key={k} className="flex justify-between border-b border-ink/10 py-2"><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
        </div>
      </div>
      <h2 id="review" className="mb-4 mt-16 text-3xl">Reviews</h2>
      {user && <form onSubmit={review} className="mb-6 max-w-xl space-y-2">
        <select name="rating" aria-label="Rating" className="field" required>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
        <textarea name="comment" aria-label="Your review" placeholder="Your review" className="field" />
        <button className="btn">Post review</button>
      </form>}
      {reviews.data?.results.length ? reviews.data.results.map((r) => <blockquote key={r.id} className="border-b border-ink/10 py-3"><p>{'★'.repeat(r.rating)} {r.author}</p><p>{r.comment}</p></blockquote>) : <p>No reviews yet.</p>}
      {related.data?.results.some((p) => p.id !== product.id) && <>
        <h2 className="mb-6 mt-16 text-3xl">Related products</h2>
        <ProductGrid data={{ results: related.data.results.filter((p) => p.id !== product.id) }} limit={4} />
      </>}
      <RecentlyViewed current={product.id} />
    </div>
  )
}

export default function ProductDetails() {
  const { id } = useParams()
  const { data, error, loading } = useGet(`/products/${id}/`)
  if (loading) return <p className="wrap mt-10">Loading product…</p>
  if (error) return <p className="wrap mt-10" role="alert">{error}</p>
  return <Details key={data.id} product={data} />
}
