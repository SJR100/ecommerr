import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'
import useGet from '../../utils/useGet'

const FIELDS = [['full_name', 'Full name', true], ['phone', 'Phone', true], ['line1', 'Address', true], ['line2', 'Apartment, landmark'], ['city', 'City', true], ['state', 'State or province'], ['postal_code', 'Postal code'], ['country', 'Country', true]]
export const oneLine = (a) => [a.full_name, a.line1, a.line2, a.city, a.state, a.postal_code, a.country, a.phone].filter(Boolean).join(', ')

export default function useAddresses() {
  const [version, setVersion] = useState(0)
  const { data } = useGet(`/addresses/?v=${version}`)
  return { list: data?.results, reload: () => setVersion((v) => v + 1) }
}

export function AddressForm({ onSaved }) {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm()
  const { notify } = useApp()
  async function save(values) {
    try {
      const { data } = await api.post('/addresses/', values)
      reset(); notify('Address saved'); onSaved(data)
    } catch (e) { notify(message(e)) }
  }
  return (
    <form onSubmit={handleSubmit(save)} className="grid gap-3 sm:grid-cols-2">
      {FIELDS.map(([name, label, required]) => <label key={name}>{label}{!required && ' (optional)'}
        <input className="field" {...register(name, { required })} />
        {errors[name] && <span className="text-sm text-red-700">Enter your {label.toLowerCase()}</span>}
      </label>)}
      <label className="sm:col-span-2"><input type="checkbox" {...register('is_default_shipping')} /> Use as my default shipping address</label>
      <button className="btn sm:col-span-2" disabled={isSubmitting}>Save address</button>
    </form>
  )
}
