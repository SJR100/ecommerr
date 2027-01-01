import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api, message } from '../../services/api'
import { useApp } from '../../context/AppContext'

const LABELS = { full_name: 'Full name', email: 'Email', password: 'Password' }
const MODES = {
  login: { title: 'Sign in', fields: ['email', 'password'] },
  register: { title: 'Create account', fields: ['full_name', 'email', 'password'], url: '/auth/register/', done: 'Check your email to verify your account.' },
  forgot: { title: 'Reset your password', fields: ['email'], url: '/auth/password-reset/', done: 'If the account exists, we sent a reset link.' },
  reset: { title: 'Choose a new password', fields: ['password'], url: '/auth/password-reset/confirm/', done: 'Password changed. You can sign in now.' },
  verify: { title: 'Verify your email', fields: [], url: '/auth/verify-email/', done: 'Email verified. You can sign in now.' },
}

export default function Auth({ mode }) {
  const { title, fields, url, done } = MODES[mode]
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm()
  const [note, setNote] = useState('')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state?.from || '/'
  const { login } = useApp()

  async function submit(values) {
    setNote('')
    try {
      if (mode === 'login') { await login(values); navigate(from, { replace: true }) }
      else { await api.post(url, { ...values, ...Object.fromEntries(params) }); setNote(done) }
    } catch (e) { setNote(message(e)) }
  }
  async function resend() {
    try { setNote((await api.post('/auth/resend-verification/', { email: getValues('email') })).data.detail) }
    catch (e) { setNote(message(e)) }
  }
  return (
    <form onSubmit={handleSubmit(submit)} className="wrap mt-16 !max-w-md space-y-4">
      <h1 className="text-4xl">{title}</h1>
      {fields.map((f) => <label key={f} className="block">{LABELS[f]}
        <input className="field" type={f === 'full_name' ? 'text' : f} {...register(f, { required: `Enter your ${LABELS[f].toLowerCase()}` })} />
        {errors[f] && <span className="text-sm text-red-700">{errors[f].message}</span>}
      </label>)}
      <button className="btn w-full" disabled={isSubmitting}>{title}</button>
      {note && <p role="status">{note}</p>}
      {mode === 'login' && <div className="flex flex-col items-start gap-2 underline">
        <Link to="/register">Create account</Link><Link to="/forgot-password">Forgot password?</Link>
        <button type="button" className="underline" onClick={resend}>Resend verification email</button>
      </div>}
      {mode !== 'login' && <Link className="block underline" to="/login">Back to sign in</Link>}
    </form>
  )
}
