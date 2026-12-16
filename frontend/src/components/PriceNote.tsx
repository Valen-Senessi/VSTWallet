// Pie con la hora y la fuente de los precios. Citar a CoinGecko es condición de uso.

import type { Position } from '../api/investments.ts'
import { formatDateTime } from '../utils/dates.ts'

const SOURCES = {
  data912: { name: 'data912', url: 'https://data912.com' },
  coingecko: { name: 'CoinGecko', url: 'https://www.coingecko.com' },
}

export function PriceNote({ positions }: { positions: Position[] }) {
  const priced = positions.filter((position) => position.valuation !== null)
  if (priced.length === 0) return null

  // Si se consultaron en distintos momentos, se informa el más viejo
  const oldest = priced.map((p) => p.valuation!.price_at).sort((a, b) => Date.parse(a) - Date.parse(b))[0]
  // Set elimina los repetidos, como HashSet en C# o set en Python
  const sources = [...new Set(priced.map((p) => (p.asset.type === 'cripto' ? SOURCES.coingecko : SOURCES.data912)))]

  return (
    <div className="price-note">
      {priced.some((p) => p.valuation!.outdated) && (
        <p className="form-error">No se pudieron actualizar todos los precios: se usan los últimos conocidos.</p>
      )}
      <small>
        Precios consultados el {formatDateTime(oldest)}. Valores de referencia, sin comisiones de venta, en dólares al MEP.
        Fuente:{' '}
        {sources.map((source, index) => (
          <span key={source.name}>
            {index > 0 && ' y '}
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.name}
            </a>
          </span>
        ))}
      </small>
    </div>
  )
}
