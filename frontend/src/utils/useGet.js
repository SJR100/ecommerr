import { useEffect, useState } from 'react'
import { api, message } from '../services/api'

export default function useGet(url) {
  const [state, setState] = useState({ url: null })
  useEffect(() => {
    let live = true
    if (url) api.get(url)
      .then((r) => live && setState({ url, data: r.data }))
      .catch((e) => live && setState({ url, error: message(e) }))
    return () => { live = false }
  }, [url])
  return state.url === url ? { ...state, loading: false } : { loading: true }
}
export const money = (value, currency) =>
  currency ? new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value) : Number(value).toFixed(2)
