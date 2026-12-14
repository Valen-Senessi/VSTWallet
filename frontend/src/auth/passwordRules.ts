// Mismas reglas que valida el backend (app/schemas/auth.py). El backend es el que manda:
// acá solo sirven para mostrarle al usuario qué le falta mientras escribe.

export type PasswordRule = {
  label: string
  test: (password: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
  { label: 'Al menos 8 caracteres', test: (p) => p.length >= 8 },
  { label: 'Una mayúscula', test: (p) => /\p{Lu}/u.test(p) },
  // Cualquier carácter que no sea letra, número ni espacio
  { label: 'Un símbolo (! @ # $ % . etc.)', test: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
]

export function isPasswordValid(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password))
}
