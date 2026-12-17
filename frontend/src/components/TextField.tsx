// Campo de texto con ícono. Si es de contraseña, agrega el botón para mostrarla.

import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'

// Acepta todo lo que acepta un <input> (value, onChange, autoComplete…) más label e icon
type Props = ComponentProps<'input'> & {
  label: ReactNode
  icon?: IconName
}

export function TextField({ label, icon, type, ...inputProps }: Props) {
  const id = useId() // un id único para unir la etiqueta con su campo
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className={`input-box${icon ? ' with-icon' : ''}${isPassword ? ' with-toggle' : ''}`}>
        {icon && <Icon name={icon} />}
        <input id={id} type={isPassword && visible ? 'text' : type} {...inputProps} />
        {isPassword && (
          <button
            type="button"
            className="input-toggle"
            aria-label={visible ? 'Ocultar' : 'Mostrar'}
            onClick={() => setVisible(!visible)}
          >
            <Icon name={visible ? 'hide' : 'show'} />
          </button>
        )}
      </div>
    </div>
  )
}
