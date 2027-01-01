import { createContext, useContext, useEffect, useState } from 'react'
import { api, message, refresh, setAccess } from '../services/api'

const Context = createContext(null)
export const useApp = () => useContext(Context)

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [cart, setCart] = useState(null)
  const [toast, setToast] = useState('')
  const loadCart = () => api.get('/cart/').then((r) => setCart(r.data))

  useEffect(() => {
    refresh().then(() => api.get('/auth/me/')).then((r) => { setUser(r.data); return loadCart() })
      .catch(() => {}).finally(() => setReady(true))
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  async function login(values) {
    const { data } = await api.post('/auth/login/', values)
    setAccess(data.access); setUser(data.user)
    await loadCart().catch(() => {})
  }
  async function logout() {
    try {
      await api.post('/auth/logout/')
      setAccess(null); setUser(null); setCart(null); setToast('Signed out')
    } catch (e) { setToast(message(e)) }
  }

  return (
    <Context.Provider value={{ user, ready, cart, setCart, login, logout, notify: setToast }}>
      {children}
      <div role="status" className="fixed inset-x-4 bottom-4 z-50 flex justify-center">
        {toast && <p className="rounded-full bg-ink px-5 py-3 text-white">{toast}</p>}
      </div>
    </Context.Provider>
  )
}
