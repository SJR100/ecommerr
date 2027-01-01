import axios from 'axios'

const ajax = { 'X-Requested-With': 'XMLHttpRequest' }
export const api = axios.create({ baseURL: '/api', headers: ajax })
let access = null
let pending = null
export const setAccess = (token) => { access = token }

// One shared refresh: rotating tokens break if two requests refresh at once.
export function refresh() {
  pending ??= axios.post('/api/auth/token/refresh/', {}, { headers: ajax })
    .then((r) => (access = r.data.access))
    .finally(() => { pending = null })
  return pending
}

api.interceptors.request.use((config) => {
  if (access) config.headers.Authorization = `Bearer ${access}`
  return config
})
api.interceptors.response.use(null, async (error) => {
  const { config, response } = error
  if (response?.status === 401 && access && !config.retried) {
    config.retried = true
    try { await refresh() } catch { access = null; window.location.assign('/login'); throw error }
    return api(config)
  }
  throw error
})

export function message(error) {
  const data = error.response?.data
  if (!data || typeof data !== 'object') return 'Something went wrong. Check your connection and try again.'
  return Object.values(data).flat().join(' ')
}
