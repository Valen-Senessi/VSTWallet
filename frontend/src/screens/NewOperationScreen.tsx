// /inversiones/nueva — cargar una compra o una venta.

import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CURRENCY_LABELS, listAccounts, type Account, type Currency } from '../api/accounts.ts'
import { errorText } from '../api/client.ts'
import {
  ASSET_TYPE_LABELS,
  createOperation,
  listPositions,
  unitsPerPrice,
  type Asset,
  type AssetType,
  type OperationData,
  type OperationType,
  type Position,
} from '../api/investments.ts'
import { AssetPicker } from '../components/AssetPicker.tsx'
import { today } from '../utils/dates.ts'
import {
  formatMoney,
  formatQuantity,
  grossAmount,
  isNegative,
  parseAmount,
  parseQuantity,
  subtractAmounts,
  sumAmounts,
  toCents,
} from '../utils/money.ts'
import { useFetch } from '../utils/useFetch.ts'

// Lo que manda la pantalla de un activo al tocar "Comprar" o "Vender"
type Preset = { type?: OperationType; asset?: Asset } | null

export function NewOperationScreen() {
  const preset = useLocation().state as Preset
  const accounts = useFetch(listAccounts)
  const positions = useFetch(listPositions)
  const error = accounts.error ?? positions.error

  return (
    <>
      <Link to={preset?.asset ? `/inversiones/${preset.asset.id}` : '/inversiones'} className="link-button">
        ‹ {preset?.asset?.symbol ?? 'Inversiones'}
      </Link>
      <header className="app-header screen-header">
        <h1>Nueva operación</h1>
      </header>
      {error && <p className="notice status-error" role="alert">{error}</p>}
      {!error && (!accounts.data || !positions.data) && <p className="status">Cargando…</p>}
      {accounts.data && positions.data && (
        <OperationForm
          preset={preset}
          accounts={accounts.data.filter((account) => !account.archived)}
          positions={positions.data.filter((position) => position.quantity !== '0')}
        />
      )}
    </>
  )
}

type FormProps = {
  preset: Preset
  accounts: Account[]
  positions: Position[] // solo las que tienen unidades para vender
}

function OperationForm({ preset, accounts, positions }: FormProps) {
  const navigate = useNavigate()
  const [type, setType] = useState<OperationType>(preset?.type ?? 'compra')
  const [assetType, setAssetType] = useState<AssetType>(preset?.asset?.type ?? 'cedear')
  const [asset, setAsset] = useState<Asset | null>(preset?.asset ?? null)
  const [quantity, setQuantity] = useState('')
  const [price, setPrice] = useState('')
  const [fee, setFee] = useState('')
  const [alreadyOwned, setAlreadyOwned] = useState(accounts.length === 0)
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const [ownedCurrency, setOwnedCurrency] = useState<Currency>('USD')
  const [date, setDate] = useState(today())
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isSale = type === 'venta'
  const withoutAccount = !isSale && alreadyOwned
  const account = accounts.find((a) => a.id === accountId)
  const currency = withoutAccount ? ownedCurrency : (account?.currency ?? 'ARS')
  const position = positions.find((p) => p.asset.id === asset?.id)

  // Se recalcula en cada render, mientras el usuario escribe. null = falta algo o no es válido.
  const parsedQuantity = parseQuantity(quantity)
  const parsedPrice = parseQuantity(price)
  const parsedFee = fee.trim() === '' ? '0.00' : parseAmount(fee)
  const total = calculateTotal()

  function calculateTotal(): string | null {
    if (!asset || parsedQuantity === null || parsedPrice === null || parsedFee === null) return null
    const gross = grossAmount(parsedQuantity, parsedPrice, unitsPerPrice(asset.type))
    return isSale ? subtractAmounts(gross, parsedFee) : sumAmounts([gross, parsedFee])
  }

  function handleTypeChange(newType: OperationType) {
    setType(newType)
    setError(null)
    // Para vender hay que tener el activo
    if (newType === 'venta' && !position) setAsset(null)
  }

  /** Devuelve los datos listos para enviar, o un texto con lo que falta corregir. */
  function readForm(): OperationData | string {
    if (!asset) return 'Elegí el activo'
    if (parsedQuantity === null) return 'Escribí una cantidad válida (hasta 8 decimales)'
    if (parsedPrice === null) return 'Escribí un precio válido'
    if (parsedFee === null) return 'La comisión no es válida. Ejemplo: 1.234,56'
    if (!withoutAccount && !account) return 'Elegí la cuenta'
    if (!date) return 'Elegí la fecha'
    if (date > today()) return 'La fecha no puede ser futura'
    return {
      type,
      asset_id: asset.id,
      date,
      quantity: parsedQuantity,
      price: parsedPrice,
      fee: parsedFee,
      account_id: withoutAccount ? null : accountId,
      currency: withoutAccount ? ownedCurrency : null,
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = readForm()
    if (typeof data === 'string') {
      setError(data)
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await createOperation(data)
      navigate(`/inversiones/${data.asset_id}`, { replace: true })
    } catch (err) {
      setError(errorText(err))
      setSubmitting(false)
    }
  }

  const perUnit = asset ? asset.type === 'bono' : !isSale && assetType === 'bono'

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <div className="segmented" role="group" aria-label="Tipo de operación">
        <button type="button" aria-pressed={!isSale} onClick={() => handleTypeChange('compra')}>
          Compra
        </button>
        <button type="button" aria-pressed={isSale} onClick={() => handleTypeChange('venta')}>
          Venta
        </button>
      </div>

      {isSale ? (
        <label className="field">
          <span>Activo</span>
          <select
            value={asset?.id ?? ''}
            onChange={(e) => setAsset(positions.find((p) => p.asset.id === e.target.value)?.asset ?? null)}
          >
            <option value="" disabled>
              {positions.length > 0 ? 'Elegí qué vendés' : 'No tenés nada para vender'}
            </option>
            {positions.map((p) => (
              <option key={p.asset.id} value={p.asset.id}>
                {p.asset.symbol} ({ASSET_TYPE_LABELS[p.asset.type]})
              </option>
            ))}
          </select>
          {position && <small>Tenés {formatQuantity(position.quantity)}.</small>}
        </label>
      ) : (
        <>
          <label className="field">
            <span>Tipo</span>
            <select
              value={assetType}
              onChange={(e) => {
                setAssetType(e.target.value as AssetType)
                setAsset(null)
              }}
            >
              {Object.entries(ASSET_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {/* key: al cambiar de tipo, el buscador arranca vacío y con la lista nueva */}
          <AssetPicker
            key={assetType}
            type={assetType}
            value={asset}
            onChange={(newAsset) => {
              setAsset(newAsset)
              if (newAsset) setAssetType(newAsset.type)
            }}
          />
        </>
      )}

      <label className="field">
        <span>{perUnit ? 'Cantidad de nominales' : 'Cantidad'}</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
      </label>

      {!isSale && accounts.length > 0 && (
        <label className="checkbox">
          <input type="checkbox" checked={alreadyOwned} onChange={(e) => setAlreadyOwned(e.target.checked)} />
          <span>
            Ya la tenía de antes
            <small>No descuenta la plata de ninguna cuenta.</small>
          </span>
        </label>
      )}

      {withoutAccount ? (
        <label className="field">
          <span>Moneda en que la pagaste</span>
          <select value={ownedCurrency} onChange={(e) => setOwnedCurrency(e.target.value as Currency)}>
            {Object.entries(CURRENCY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label} ({value})
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label className="field">
          <span>{isSale ? 'Cuenta donde entra la plata' : 'Cuenta con la que pagás'}</span>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="field">
        <span>
          {perUnit ? 'Precio cada 100 nominales' : 'Precio por unidad'} ({currency})
        </span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>

      <label className="field">
        <span>
          Comisión e impuestos ({currency}) <span className="optional">(opcional)</span>
        </span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        />
      </label>

      <label className="field">
        <span>Fecha</span>
        <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        {currency === 'ARS' && <small>Los pesos se pasan a dólares al MEP de ese día.</small>}
      </label>

      {total !== null && (
        <div className="operation-summary" aria-live="polite">
          <span>{isSale ? 'Vas a recibir' : withoutAccount ? 'Costo total' : 'Se descuentan'}</span>
          <strong className="amount">{formatMoney(total, currency)}</strong>
        </div>
      )}
      {total !== null && !isSale && !withoutAccount && account && exceeds(total, account.balance) && (
        <small>
          {account.name} tiene {formatMoney(account.balance, currency)}: va a quedar en negativo.
        </small>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Guardando…' : isSale ? 'Registrar venta' : 'Registrar compra'}
      </button>
    </form>
  )
}

function exceeds(total: string, balance: string): boolean {
  return toCents(total) !== 0n && isNegative(subtractAmounts(balance, total))
}
