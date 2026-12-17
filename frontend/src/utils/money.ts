// Plata: leer lo que escribe el usuario, mostrarla y sumarla, siempre sin pasar por float.
//
// En JavaScript los números comunes son float (0.1 + 0.2 = 0.30000000000000004). Por eso el
// backend manda la plata como texto ("1234.50") y acá se opera en centavos con BigInt,
// un entero exacto de cualquier tamaño.

import type { Currency } from '../api/accounts.ts'

const SYMBOLS: Record<Currency, string> = { ARS: '$', USD: 'US$' }

const MAX_INTEGER_DIGITS = 12 // igual que NUMERIC(14,2) en la base

/** "1234.50" → 123450n */
export function toCents(amount: string): bigint {
  const negative = amount.startsWith('-')
  const [integer, decimals = ''] = amount.replace('-', '').split('.')
  const cents = BigInt(integer + decimals.padEnd(2, '0'))
  return negative ? -cents : cents
}

/** 123450n → "1234.50" */
export function fromCents(cents: bigint): string {
  const digits = (cents < 0n ? -cents : cents).toString().padStart(3, '0')
  return `${cents < 0n ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`
}

export function sumAmounts(amounts: string[]): string {
  return fromCents(amounts.reduce((total, amount) => total + toCents(amount), 0n))
}

export function subtractAmounts(a: string, b: string): string {
  return fromCents(toCents(a) - toCents(b))
}

/** División entera redondeando al más cercano (BigInt por sí solo descarta los decimales). */
export function divideRounding(dividend: bigint, divisor: bigint): bigint {
  const half = divisor / 2n
  return (dividend < 0n ? dividend - half : dividend + half) / divisor
}

/** Dólares → pesos. `rate` son los pesos por dólar ("1649.20"). */
export function toPesos(dollars: string, rate: string): string {
  return fromCents(divideRounding(toCents(dollars) * toCents(rate), 100n))
}

/** Pesos → dólares. */
export function toDollars(pesos: string, rate: string): string {
  return fromCents(divideRounding(toCents(pesos) * 100n, toCents(rate)))
}

/** Proporción entre dos montos positivos (0 a 1). Es un float: solo para dibujar y mostrar porcentajes. */
export function ratio(part: string, whole: string): number {
  return Number(toCents(part)) / Number(toCents(whole))
}

/** Qué porcentaje de `whole` es `part`, con 2 decimales: percentOf("-5.00", "20.00") → "-25.00" */
export function percentOf(part: string, whole: string): string {
  return fromCents(divideRounding(toCents(part) * 10000n, toCents(whole)))
}

/** Aplica el signo elegido con "Tengo / Debo". El cero nunca lleva signo. */
export function withSign(amount: string, negative: boolean): string {
  return negative && toCents(amount) !== 0n ? `-${amount}` : amount
}

export function isNegative(amount: string): boolean {
  return toCents(amount) < 0n
}

/** "-1234.50" → "-1.234,50" */
export function formatAmount(amount: string): string {
  const [integer, decimals] = fromCents(toCents(amount)).split('.')
  // Pone un punto cada tres dígitos, contando desde la derecha
  return `${integer.replace(/\B(?=(\d{3})+$)/g, '.')},${decimals}`
}

/** "-1234.50" en ARS → "-$ 1.234,50" */
export function formatMoney(amount: string, currency: Currency): string {
  const text = formatAmount(amount)
  const sign = text.startsWith('-') ? '-' : ''
  //   es un espacio que no permite cortar la línea entre el símbolo y el número
  return `${sign}${SYMBOLS[currency]} ${text.replace('-', '')}`
}

/**
 * Lo que escribe el usuario → "1234.50". Devuelve null si no es un monto válido.
 * Acepta "1234", "1234,5", "1.234,56" y también "12.50".
 * Sin coma, un punto seguido de tres dígitos separa miles: "1.234" es mil doscientos treinta y cuatro.
 */
export function parseAmount(text: string): string | null {
  const clean = text.trim()

  // No puede empezar con cero: "0.005" no es cinco
  const withThousands = /^([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d{0,2}))?$/.exec(clean)
  const plain = /^(\d+)(?:[.,](\d{0,2}))?$/.exec(clean)
  const match = withThousands ?? plain
  if (match === null) return null

  const integer = match[1].replaceAll('.', '').replace(/^0+(?=\d)/, '')
  if (integer.length > MAX_INTEGER_DIGITS) return null
  return `${integer}.${(match[2] ?? '').padEnd(2, '0')}`
}

// --- Cantidades y precios de inversiones: hasta 8 decimales (cripto se compra en fracciones) ---

const PRECISE_DECIMALS = 8

/** "0.5" → 50000000n (unidades de 0,00000001) */
export function toPrecise(value: string): bigint {
  const [integer, decimals = ''] = value.split('.')
  return BigInt(integer + decimals.padEnd(PRECISE_DECIMALS, '0'))
}

/** 50000000n → "0.50000000" */
export function fromPrecise(value: bigint): string {
  const digits = value.toString().padStart(PRECISE_DECIMALS + 1, '0')
  return `${digits.slice(0, -PRECISE_DECIMALS)}.${digits.slice(-PRECISE_DECIMALS)}`
}

/**
 * Como parseAmount, pero con hasta 8 decimales y sin aceptar cero. "0,00012345" → "0.00012345".
 * "1.234" sigue siendo mil doscientos treinta y cuatro; "0.005" y "1.2345" se leen como decimales.
 */
export function parseQuantity(text: string): string | null {
  const clean = text.trim()
  const withThousands = /^([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d{0,8}))?$/.exec(clean)
  const plain = /^(\d+)(?:[.,](\d{0,8}))?$/.exec(clean)
  const match = withThousands ?? plain
  if (match === null) return null

  const integer = match[1].replaceAll('.', '').replace(/^0+(?=\d)/, '')
  const decimals = match[2] ?? ''
  if (integer.length > MAX_INTEGER_DIGITS) return null
  if (/^0*$/.test(integer + decimals)) return null
  return decimals === '' ? integer : `${integer}.${decimals}`
}

/** "1234.50000000" → "1.234,5" */
export function formatQuantity(value: string): string {
  const [integer, decimals = ''] = value.split('.')
  const trimmed = decimals.replace(/0+$/, '')
  const grouped = integer.replace(/\B(?=(\d{3})+$)/g, '.')
  return trimmed === '' ? grouped : `${grouped},${trimmed}`
}

/** Precio de un activo: con 2 decimales, salvo que valga menos de 1 (SHIB: "US$ 0,00000313"). */
export function formatPrice(value: string, currency: Currency): string {
  if (toPrecise(value) < 10n ** BigInt(PRECISE_DECIMALS)) {
    return `${SYMBOLS[currency]}\u00a0${formatQuantity(value)}`
  }
  return formatMoney(fromCents(divideRounding(toPrecise(value), 10n ** 6n)), currency)
}

/** Cantidad × precio, redondeado a centavos. `units` es a cuántas unidades corresponde el precio. */
export function grossAmount(quantity: string, price: string, units: bigint): string {
  // Cada factor tiene 8 decimales: el producto tiene 16, y para llegar a centavos sobran 14
  return fromCents(divideRounding(toPrecise(quantity) * toPrecise(price), 10n ** 14n * units))
}
