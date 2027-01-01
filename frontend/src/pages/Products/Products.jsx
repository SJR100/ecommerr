import { useSearchParams } from 'react-router-dom'
import ProductGrid from '../../components/products/ProductGrid'
import useGet from '../../utils/useGet'

export default function Products() {
  const [params, setParams] = useSearchParams()
  const products = useGet(`/products/?${params}`)
  const categories = useGet('/categories/?page_size=100').data?.results || []
  const brands = useGet('/brands/?page_size=100').data?.results || []
  const page = Number(params.get('page') || 1)
  function set(key, value) {
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  const select = (key, label, options) => (
    <select className="field" aria-label={label} value={params.get(key) || ''} onChange={(e) => set(key, e.target.value)}>
      <option value="">{label}</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  )
  return (
    <div className="wrap mt-10">
      <h1 className="mb-6 text-4xl">{params.get('search') ? `Results for “${params.get('search')}”` : 'Shop'}</h1>
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {select('category', 'All categories', categories.map((c) => [c.id, c.name]))}
        {select('brand', 'All brands', brands.map((b) => [b.id, b.name]))}
        {select('min_rating', 'Any rating', [[4, '4 stars and up'], [3, '3 stars and up']])}
        {select('ordering', 'Sort: newest', [['final_price', 'Price: low to high'], ['-final_price', 'Price: high to low'], ['-sold_count', 'Most popular'], ['-rating_avg', 'Top rated']])}
        {['min_price', 'max_price'].map((k) => <input key={k + params.get(k)} type="number" min="0" className="field" aria-label={k.replace('_', ' ')} placeholder={k === 'min_price' ? 'Min price' : 'Max price'} defaultValue={params.get(k) || ''} onBlur={(e) => set(k, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set(k, e.target.value)} />)}
        {select('in_stock', 'Any availability', [['true', 'In stock']])}
        {select('on_sale', 'Any price type', [['true', 'On sale']])}
      </div>
      <ProductGrid {...products} />
      <div hidden={!products.data?.next && page === 1} className="mt-10 flex items-center justify-center gap-4 [&[hidden]]:hidden">
        <button className="btn" disabled={!products.data?.previous} onClick={() => set('page', String(page - 1))}>Previous</button>
        <span>Page {page}</span>
        <button className="btn" disabled={!products.data?.next} onClick={() => set('page', String(page + 1))}>Next</button>
      </div>
    </div>
  )
}
