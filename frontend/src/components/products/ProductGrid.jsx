import ProductCard from './ProductCard'

export default function ProductGrid({ data, loading, error, limit }) {
  if (error) return <p role="alert">{error}</p>
  if (loading) return <div className="grid-products">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-mist" />)}</div>
  if (!data.results.length) return <p>No products match. Try removing a filter.</p>
  return <div className="grid-products">{data.results.slice(0, limit).map((p) => <ProductCard key={p.id} product={p} />)}</div>
}
