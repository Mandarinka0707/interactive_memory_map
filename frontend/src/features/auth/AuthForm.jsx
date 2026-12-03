import React from 'react'
import { Mail, MapPin, User } from 'lucide-react'
import Brand from '../../components/Brand'
import PasswordField from './PasswordField'

export default function AuthForm({
  register,
  created,
  busy,
  error,
  switchMode,
  setError,
  onSubmit,
}) {
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    function invalid(field, message) {
      form.elements[field].focus()
      setError(message)
    }
    if (
      register &&
      (!form.elements.email.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
    )
      return invalid('email', 'Укажите корректную почту, например name@example.com.')
    if (!form.elements.login.validity.valid)
      return invalid('login', 'Логин должен содержать от 3 до 32 букв, цифр или знаков _.')
    const length = Array.from(data.password).length
    if (length < 8 || length > 128)
      return invalid('password', 'Длина пароля должна быть от 8 до 128 символов.')
    if (register && !data.password.trim())
      return invalid('password', 'Пароль не может состоять только из пробелов.')
    if (register && data.password !== data.confirm_password)
      return invalid('confirm_password', 'Пароли не совпадают. Повторите пароль.')
    if (!busy) onSubmit(data)
  }

  return (
    <main className="auth">
      <aside>
        <Brand />
        <div>
          <h2>
            У каждого места
            <br />
            своя история.
          </h2>
          <p>
            <MapPin size={18} /> Исландия
          </p>
        </div>
      </aside>
      <section>
        <div className="box">
          <nav>
            {['Вход', 'Регистрация'].map((label, i) => (
              <button
                key={label}
                disabled={busy}
                aria-pressed={Boolean(i) === register}
                onClick={() => switchMode(Boolean(i))}
              >
                {label}
              </button>
            ))}
          </nav>
          <h1>{register ? 'Создать аккаунт' : 'С возвращением!'}</h1>
          <p>
            {register
              ? 'Начните свой дневник путешествий.'
              : 'Войдите, чтобы открыть карту воспоминаний.'}
          </p>
          {created && <p role="status">Аккаунт создан. Введите пароль, чтобы войти.</p>}
          <form noValidate onInput={() => setError('')} key={String(register)} onSubmit={submit}>
            {register && (
              <label>
                Электронная почта
                <span>
                  <Mail />
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                  />
                </span>
              </label>
            )}
            <label>
              Логин
              <span>
                <User />
                <input
                  name="login"
                  defaultValue={created}
                  required
                  autoComplete="username"
                  pattern="[a-zA-Zа-яА-ЯёЁ0-9_]{3,32}"
                  title="От 3 до 32 букв, цифр или знаков _"
                  placeholder="Ваш логин"
                />
              </span>
              {register && <small>От 3 до 32 букв, цифр или знаков _</small>}
            </label>
            <PasswordField register={register} />
            {register && <PasswordField confirm register />}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy ? 'Подождите…' : register ? 'Зарегистрироваться' : 'Войти'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}
