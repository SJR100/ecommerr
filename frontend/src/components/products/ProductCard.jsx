import { Link, useNavigate } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import { money } from '../../utils/useGet'

const TINTS = ['bg-mist', 'bg-[#fde8b0]', 'bg-[#d5ddfb]', 'bg-[#d9ebe2]', 'bg-[#f6ded6]']

export function Picture({ product, src = product.images[0]?.image, className = '' }) {
  return src
    ? <img src={src} alt={product.name} loading="lazy" className={`aspect-[4/5] w-full object-cover ${className}`} />
    : <div aria-hidden className={`@container flex aspect-[4/5] w-full items-end p-[8%] ${TINTS[product.category % TINTS.length]} ${className}`}>
        <span className="font-display text-[14cqw] font-extrabold leading-none text-ink/80">{product.name}</span>
      </div>
}

export default function ProductCard({ product }) {
  const { user, setCart, notify } = useApp()
  const navigate = useNavigate()
  const stocked = product.variants.filter((v) => v.stock > 0)

  async function add() {
    if (product.variants.length > 1) return navigate(`/products/${product.id}`)
    if (!user) return navigate('/login')
    try {
      const { data } = await api.post('/cart/add/', { variant: stocked[0].id })
      setCart(data); notify('Added to cart')
    } catch (e) { notify(message(e)) }
  }

  return (
    <article className="flex flex-col gap-2">
      <Link to={`/products/${product.id}`} className="relative block overflow-hidden rounded-2xl">
        <Picture product={product} className="transition hover:scale-105" />
        {product.discount_percent > 0 && <span className="absolute left-0 top-3 rounded-r-full bg-marigold px-3 py-1 text-sm font-semibold">{product.discount_percent}% off</span>}
      </Link>
      <p className="text-sm text-ink/60">{product.brand_name}{Number(product.rating_avg) > 0 && <span className="ml-2">★ {Number(product.rating_avg).toFixed(1)}</span>}</p>
      <Link to={`/products/${product.id}`} className="font-semibold">{product.name}</Link>
      <p><span className="text-lg font-semibold">{money(product.final_price, product.currency)}</span> {product.discount_percent > 0 && <s className="ml-1 text-ink/50">{money(product.price, product.currency)}</s>}</p>
      <button className="btn mt-auto !py-2" disabled={!stocked.length} onClick={add}>
        {!stocked.length ? 'Sold out' : product.variants.length > 1 ? 'Choose options' : 'Add to cart'}
      </button>
    </article>
  )
}
