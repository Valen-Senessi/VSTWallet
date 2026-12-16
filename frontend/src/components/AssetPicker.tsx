// Buscador de activos: se escribe parte del símbolo o del nombre y se elige de la lista.

import { useCallback, useState } from 'react'
import { listAssets, type Asset, type AssetType } from '../api/investments.ts'
import { useFetch } from '../utils/useFetch.ts'

const MAX_RESULTS = 8

type Props = {
  type: AssetType
  value: Asset | null
  onChange: (asset: Asset | null) => void
}

export function AssetPicker({ type, value, onChange }: Props) {
  // useCallback devuelve la misma función mientras no cambie `type`: useFetch lo necesita
  const load = useCallback(() => listAssets(type), [type])
  const { data: assets, error } = useFetch(load)
  const [query, setQuery] = useState('')

  if (value) {
    return (
      <div className="field">
        <span>Activo</span>
        <div className="picked-asset">
          <strong>{value.symbol}</strong>
          {value.name && <small>{value.name}</small>}
          <button type="button" className="link-button" onClick={() => onChange(null)}>
            Cambiar
          </button>
        </div>
      </div>
    )
  }

  const results = assets ? search(assets, query) : []

  return (
    <div className="field">
      <label className="field">
        <span>Activo</span>
        <input
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder={type === 'cripto' ? 'Ej.: BTC o Bitcoin' : 'Símbolo. Ej.: ' + EXAMPLES[type]}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {error && <p className="form-error">{error}</p>}
      {assets === null && !error && <small>Cargando la lista…</small>}
      {results.length > 0 && (
        <ul className="asset-results">
          {results.map((asset) => (
            <li key={asset.id}>
              <button type="button" onClick={() => onChange(asset)}>
                <strong>{asset.symbol}</strong>
                {asset.name && <small>{asset.name}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {assets !== null && query.trim() !== '' && results.length === 0 && (
        <small>No encontramos ese activo. Revisá el símbolo y el tipo.</small>
      )}
    </div>
  )
}

const EXAMPLES: Record<Exclude<AssetType, 'cripto'>, string> = { accion: 'GGAL', cedear: 'AAPL', bono: 'AL30' }

/** Ordena por qué tan bien coincide: exacto ("bitcoin" → BTC antes que BCH), empieza con, o contiene. */
function search(assets: Asset[], query: string): Asset[] {
  const text = query.trim().toUpperCase()
  if (text === '') return []

  function rank({ symbol, name }: Asset): number {
    const upperName = name?.toUpperCase() ?? ''
    if (symbol === text || upperName === text) return 0
    if (symbol.startsWith(text)) return 1
    if (symbol.includes(text) || upperName.includes(text)) return 2
    return 3 // no coincide
  }
  return assets
    .filter((asset) => rank(asset) < 3)
    .sort((a, b) => rank(a) - rank(b)) // con igual puntaje se conserva el orden alfabético
    .slice(0, MAX_RESULTS)
}
