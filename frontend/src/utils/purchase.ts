// La cuenta de la calculadora: cuánto se puede comprar con un monto. No pide datos ni dibuja nada.

import { unitsPerPrice, type AssetType } from '../api/investments.ts'
import { divideRounding, fromCents, fromPrecise, toCents, toPrecise } from './money.ts'

const ONE_UNIT = 10n ** 8n // las cantidades se operan en unidades de 0,00000001

export type Purchase = {
  quantity: string // "0.00000000" si no alcanza
  gross: string
  fee: string
  total: string // gross + fee: nunca más que el presupuesto
  unitCost: string // lo que cuesta una unidad entera, con comisión
}

/**
 * `budget` tiene que estar en la moneda del precio. `feePercent` es un porcentaje con 2 decimales: "0.60".
 * Las criptomonedas se compran en fracciones; lo demás, de a una unidad entera.
 */
export function maxPurchase(budget: string, price: string, feePercent: string, type: AssetType): Purchase {
  const priceUnits = toPrecise(price)
  const feeRate = toCents(feePercent) // 0,60 % → 60 diezmilésimos
  // Cantidad y precio tienen 8 decimales cada uno: al multiplicarlos, para llegar a centavos sobran 14
  const scale = 10n ** 14n * unitsPerPrice(type)

  const grossOf = (quantity: bigint) => divideRounding(quantity * priceUnits, scale)
  const feeOf = (gross: bigint) => divideRounding(gross * feeRate, 10000n)

  const cents = toCents(budget)
  // BigInt divide descartando los decimales: justo lo que hace falta para no pasarse
  const exact = (cents * scale * 10000n) / (priceUnits * (10000n + feeRate))
  const quantity = type === 'cripto' ? exact : (exact / ONE_UNIT) * ONE_UNIT

  const gross = grossOf(quantity)
  // Al redondear el bruto y la comisión por separado, la suma podría pasarse un centavo
  const room = cents - gross
  const fee = feeOf(gross) < room ? feeOf(gross) : room
  const unitGross = grossOf(ONE_UNIT)

  return {
    quantity: fromPrecise(quantity),
    gross: fromCents(gross),
    fee: fromCents(fee),
    total: fromCents(gross + fee),
    unitCost: fromCents(unitGross + feeOf(unitGross)),
  }
}
