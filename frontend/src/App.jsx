import React, { useState, useEffect } from 'react'
import { LogOut } from 'lucide-react'
import { api } from './api/auth'
import AuthForm from './features/auth/AuthForm'
import Brand from './components/Brand'
import Journal from './features/journal/Journal'

export default function App() {
  const [user, setUser] = useState(null)
  const [register, setRegister] = useState(false)
  const [created, setCreated] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  async function run(action, data) {
    setBusy(true)
    setError('')
    try {
      const result = await api(action, data)
      if (action === 'register') {
        setCreated(result.login)
        setRegister(false)
        return
      }
      setUser(action === 'logout' ? null : result)
      setCreated('')
      if (action === 'logout') setRegister(false)
    } catch (err) {
      setError(err instanceof TypeError ? 'Нет соединения с сервером.' : err.message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    run('me')
  }, [])

  function switchMode(mode) {
    setRegister(mode)
    setCreated('')
    setError('')
  }
  const alert = error && <p role="alert">{error}</p>
  if (user)
    return (
      <main className="account">
        <header>
          <Brand />
          <strong title={user.email}>{user.login}</strong>
          <button disabled={busy} onClick={() => run('logout', {})}>
            <LogOut /> Выйти
          </button>
        </header>
        {alert}
        <Journal />
      </main>
    )
  return (
    <AuthForm
      register={register}
      created={created}
      busy={busy}
      error={error}
      switchMode={switchMode}
      setError={setError}
      onSubmit={(data) => run(register ? 'register' : 'login', data)}
    />
  )
}
