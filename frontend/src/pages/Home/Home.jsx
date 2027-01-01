import { Link } from 'react-router-dom'
import ProductGrid from '../../components/products/ProductGrid'
import { Picture } from '../../components/products/ProductCard'
import useGet, { money } from '../../utils/useGet'

function Row({ title, query, only }) {
  const state = useGet(`/products/?${query}`)
  const results = state.data?.results.filter(only || (() => true))
  if (results && !results.length) return null
  return (
    <section className="wrap mt-16">
      <div className="mb-6 flex items-end justify-between"><h2 className="text-3xl">{title}</h2><Link className="underline" to={`/products?${query}`}>View all</Link></div>
      <ProductGrid {...state} data={results && { results }} limit={4} />
    </section>
  )
}

export default function Home() {
  const categories = useGet('/categories/?page_size=100')
  const praise = useGet('/reviews/').data?.results.filter((r) => r.rating >= 4 && r.comment).slice(0, 3)
  const featured = useGet('/products/?ordering=-created_at').data?.results.slice(0, 2)
  const banner = useGet('/banners/').data?.results[0]
  return (
    <>
      <section className="bg-cobalt text-white">
        <div className="wrap grid items-center gap-8 py-12 md:grid-cols-2 md:py-16">
          <div>
            <h1 className="text-5xl leading-none md:text-7xl">{banner?.title || 'Good things for every day.'}</h1>
            <p className="mt-5 max-w-md text-lg">{banner?.subtitle || 'Clothing, footwear, bags and tech, chosen to be used.'}</p>
            <Link to={banner?.link?.startsWith('/') ? banner.link : '/products'} className="btn mt-8 !bg-marigold !text-ink">Shop now</Link>
          </div>
          {banner ? <img src={banner.image} alt="" className="aspect-[4/3] w-full rounded-3xl object-cover" /> : (
            <div className="grid grid-cols-2 gap-4 self-stretch">
              {featured?.map((p, i) => <Link key={p.id} to={`/products/${p.id}`} className={`overflow-hidden rounded-3xl bg-paper text-ink transition hover:-translate-y-1 ${i ? 'md:mt-12' : 'md:mb-12'}`}>
                <Picture product={p} />
                <p className="flex flex-wrap justify-between gap-1 p-3 text-sm font-semibold"><span>{p.name}</span><span>{money(p.final_price, p.currency)}</span></p>
              </Link>)}
            </div>)}
        </div>
      </section>
      <nav aria-label="Categories" className="wrap mt-10 flex gap-3 overflow-x-auto">
        {categories.data?.results.map((c) => <Link key={c.id} to={`/products?category=${c.id}`} className="shrink-0 rounded-2xl bg-mist px-8 py-6 font-display text-xl font-semibold hover:bg-marigold">{c.name}</Link>)}
      </nav>
      <Row title="New arrivals" query="ordering=-created_at" />
      <Row title="Best sellers" query="ordering=-sold_count" only={(p) => p.sold_count > 0} />
      <Row title="On sale" query="on_sale=true" />
      <Row title="Recommended for you" query="ordering=-rating_avg" only={(p) => Number(p.rating_avg) > 0} />
      {praise?.length > 0 && <section className="wrap mt-16"><h2 className="mb-6 text-3xl">What customers say</h2>
        <div className="grid gap-4 md:grid-cols-3">{praise.map((r) => <blockquote key={r.id} className="rounded-2xl bg-mist p-6"><p>{'★'.repeat(r.rating)}</p><p>{r.comment}</p><footer className="mt-2 font-semibold">{r.author}</footer></blockquote>)}</div>
      </section>}
    </>
  )
}
