import { api } from '../../services/api'
import Crud from '../../components/dashboard/Crud'
import useGet from '../../utils/useGet'

export const Categories = () => <Crud title="Categories" path="categories" fields={[['name', 'Name']]} />
export const Brands = () => <Crud title="Brands" path="brands" fields={[['name', 'Name']]} />
export const Banners = () => <Crud title="Banners" path="banners" fields={[['title', 'Title'], ['subtitle', 'Subtitle'], ['link', 'Link, e.g. /products'], ['position', 'Position', 'number'], ['image', 'Image', 'file'], ['is_active', 'Active', 'checkbox']]} />
export const Coupons = () => <Crud title="Coupons" path="coupons" fields={[['code', 'Code'], ['kind', 'Type', 'select', [['percent', 'Percent'], ['fixed', 'Fixed amount']]], ['value', 'Value', 'number'], ['min_subtotal', 'Minimum spend (0 for none)', 'number'], ['usage_limit', 'Total uses (blank for unlimited)', 'number'], ['per_user_limit', 'Uses per customer', 'number'], ['starts_at', 'Starts', 'datetime-local'], ['ends_at', 'Ends', 'datetime-local'], ['is_active', 'Active', 'checkbox']]} />

function Media({ product, list, setItem }) {
  const base = `/products/${product.id}`
  // Reload the product so the panel shows the change.
  const run = async (request) => { if (await list.run(request)) setItem((await api.get(`${base}/`)).data) }
  const submit = (path) => (e) => { e.preventDefault(); const form = e.currentTarget; run(api.post(`${base}/${path}/`, new FormData(form))).then(() => form.reset()) }
  return (
    <div className="mb-6 space-y-3 rounded-2xl border border-ink/10 p-4">
      <div className="flex flex-wrap gap-3">{product.images.map((i) => <figure key={i.id}><img src={i.image} alt={i.alt} className="h-20 w-20 object-cover" /><button className="underline" onClick={() => run(api.delete(`${base}/images/${i.id}/`))}>Remove</button></figure>)}</div>
      <form onSubmit={submit('images')} className="flex flex-wrap gap-2"><input type="file" name="image" accept="image/*" aria-label="Product image" required /><button className="btn !py-1">Upload image</button></form>
      {product.variants.map((v) => <div key={v.id} className="flex flex-wrap items-center gap-3"><span>{v.sku} {v.size} {v.color}</span>
        <input type="number" min="0" aria-label={`Stock for ${v.sku}`} key={v.stock} defaultValue={v.stock} className="field !w-24" onBlur={(e) => Number(e.target.value) !== v.stock && run(api.patch(`${base}/variants/${v.id}/`, { stock: e.target.value }))} />
        <button className="underline" onClick={() => run(api.delete(`${base}/variants/${v.id}/`))}>Remove</button></div>)}
      <form onSubmit={submit('variants')} className="grid gap-2 sm:grid-cols-5">
        {['sku', 'size', 'color', 'stock'].map((n) => <input key={n} name={n} aria-label={n} placeholder={n.toUpperCase()} type={n === 'stock' ? 'number' : 'text'} required={n === 'sku' || n === 'stock'} className="field" />)}
        <button className="btn !py-1">Add variant</button>
      </form>
    </div>
  )
}

export function Products() {
  const options = (path) => useGet(`/${path}/?page_size=100`).data?.results.map((x) => [x.id, x.name])
  const categories = options('categories')
  const brands = options('brands')
  if (!categories || !brands) return <p>Loading…</p>
  return <Crud title="Products and stock" path="products" extra={(p, list, setItem) => <Media product={p} list={list} setItem={setItem} />}
    fields={[['name', 'Name'], ['category', 'Category', 'select', categories], ['brand', 'Brand', 'select', brands], ['price', 'Price', 'number'], ['discount_percent', 'Discount % (0 for none)', 'number'], ['description', 'Description', 'textarea'], ['specifications', 'Specifications (JSON)', 'textarea'], ['is_published', 'Published', 'checkbox']]} />
}
