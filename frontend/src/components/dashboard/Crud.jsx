import { useState } from 'react'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import useGet from '../../utils/useGet'

export function useList(path) {
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const { data, error } = useGet(`${path}${path.includes('?') ? '&' : '?'}page=${page}&v=${version}`)
  const { notify } = useApp()
  const run = (request, done = 'Saved') => request.then(() => { notify(done); setVersion((v) => v + 1); return true })
    .catch((e) => { notify(message(e)); return false })
  const pager = <div className="mt-4 flex gap-3">
    <button className="btn !py-1" disabled={!data?.previous} onClick={() => setPage(page - 1)}>Previous</button>
    <button className="btn !py-1" disabled={!data?.next} onClick={() => setPage(page + 1)}>Next</button>
  </div>
  return { rows: data?.results, error, run, pager, reset: () => setPage(1) }
}

export function Table({ head, rows, error, children }) {
  if (error) return <p role="alert">{error}</p>
  if (!rows) return <p>Loading…</p>
  if (!rows.length) return <p>Nothing here yet.</p>
  return <div className="overflow-x-auto"><table className="w-full text-left [&_td]:border-t [&_td]:border-ink/10 [&_td]:p-2 [&_th]:p-2">
    <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(children)}</tbody></table></div>
}

const toLocal = (iso) => iso ? new Date(new Date(iso) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''

// fields: [name, label, type, options]
export default function Crud({ title, path, fields, extra }) {
  const list = useList(`/${path}/`)
  const [item, setItem] = useState(null)

  async function save(e) {
    e.preventDefault()
    const body = new FormData(e.currentTarget)
    for (const [name, , type] of fields) {
      if (type === 'checkbox') body.set(name, body.has(name))
      if (type === 'file' && !body.get(name).size) body.delete(name)
      if (type === 'datetime-local' && body.get(name)) body.set(name, new Date(body.get(name)).toISOString())
    }
    const ok = await list.run(item.id ? api.patch(`/${path}/${item.id}/`, body) : api.post(`/${path}/`, body))
    if (ok) setItem(null)
  }
  function input([name, label, type = 'text', options]) {
    const value = item[name]
    const props = { name, className: 'field', defaultValue: value ?? '' }
    let control = <input {...props} type={type} step="any" />
    if (type === 'select') control = <select {...props} required>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    if (type === 'textarea') control = <textarea {...props} defaultValue={typeof value === 'object' && value ? JSON.stringify(value) : value ?? (name === 'specifications' ? '{}' : '')} />
    if (type === 'checkbox') control = <input name={name} type="checkbox" className="ml-2" defaultChecked={value ?? name === 'is_active'} />
    if (type === 'file') control = <input name={name} type="file" accept="image/*" className="field" required={!item.id} />
    if (type === 'datetime-local') control = <input {...props} type={type} defaultValue={toLocal(value)} />
    return <label key={name} className="block">{label}{control}</label>
  }
  return (
    <section>
      <div className="mb-4 flex justify-between"><h1 className="text-3xl font-extrabold">{title}</h1><button className="btn !py-2" onClick={() => setItem({})}>Add new</button></div>
      {item && <form key={item.id || 'new'} onSubmit={save} className="mb-6 grid gap-3 rounded-2xl bg-mist p-4 sm:grid-cols-2">
        {fields.map(input)}
        <div className="flex gap-3 sm:col-span-2"><button className="btn">Save</button><button type="button" onClick={() => setItem(null)}>Close</button></div>
      </form>}
      {item?.id && extra?.(item, list, setItem)}
      <Table head={['Name', 'Actions']} rows={list.rows} error={list.error}>
        {(r) => <tr key={r.id}><td>{r.name || r.title || r.code}{r.is_published === false && ' (unpublished)'}</td><td className="space-x-4">
          <button className="underline" onClick={() => setItem(r)}>Edit</button>
          <button className="underline" onClick={(e) => e.currentTarget.dataset.sure ? list.run(api.delete(`/${path}/${r.id}/`), 'Deleted') : (e.currentTarget.dataset.sure = 1, e.currentTarget.textContent = 'Confirm delete')}>Delete</button>
        </td></tr>}
      </Table>
      {list.pager}
    </section>
  )
}
