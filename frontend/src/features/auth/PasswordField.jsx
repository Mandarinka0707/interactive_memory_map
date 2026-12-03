import React, { useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'

export default function PasswordField({ confirm = false, register }) {
  const [visible, setVisible] = useState(false)
  const name = confirm ? 'confirm_password' : 'password'
  return (
    <div>
      <label htmlFor={name}>{confirm ? 'Подтверждение пароля' : 'Пароль'}</label>
      <span>
        <Lock />
        <input
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          required
          autoComplete={register ? 'new-password' : 'current-password'}
          placeholder={
            confirm ? 'Повторите пароль' : register ? 'От 8 до 128 символов' : 'Введите пароль'
          }
        />
        <button
          type="button"
          aria-label={
            (visible ? 'Скрыть ' : 'Показать ') + (confirm ? 'подтверждение пароля' : 'пароль')
          }
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </div>
  )
}
