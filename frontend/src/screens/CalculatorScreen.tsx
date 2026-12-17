// /inversiones/calculadora — cuánto se puede comprar de un activo con la plata que hay. No guarda nada.

import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { listAccounts, type Account, type Currency } from '../api/accounts.ts'
import {
  ASSET_TYPE_LABELS,
  getAssetPrice,
  priceSource,
  type Asset,
  type AssetPrice,
  type AssetType,
} from '../api/investments.ts'
import { getDollarQuotes, type DollarQuotes } from '../api/quotes.ts'
import { AssetPicker } from '../components/AssetPicker.tsx'
import { formatDateTime } from '../utils/dates.ts'
import {
  formatAmount,
  formatMoney,
  formatPrice,
  formatQuantity,
  isNegative,
  parseAmount,
  subtractAmounts,
  toCents,
  toDollars,
  toPesos,
} from '../utils/money.ts'
import { maxPurchase } from '../utils/purchase.ts'
import { useFetch, type FetchResult } from '../utils/useFetch.ts'

const OTHER = 'otro' // opción del selector para escribir un monto sin elegir cuenta

export function CalculatorScreen() {
  const { data: accounts, error } = useFetch(listAccounts)

  return (
    <>
      <Link to="/inversiones" className="link-button">
        ‹ Inversiones
      </Link>
      <header className="app-header screen-header">
        <h1>Calculadora</h1>
      </header>
      {error && <p className="notice status-error" role="alert">{error}</p>}
      {accounts === null && !error && <p className="status">Cargando…</p>}
      {/* Solo las cuentas con plata para invertir */}
      {accounts !== null && (
        <Calculator accounts={accounts.filter((a) => !a.archived && toCents(a.balance) > 0n)} />
      )}
    </>
  )
}

function Calculator({ accounts }: { accounts: Account[] }) {
  const quotes = useFetch(getDollarQuotes)
  const [assetType, setAssetType] = useState<AssetType>('cedear')
  const [asset, setAsset] = useState<Asset | null>(null)
  const [source, setSource] = useState(accounts[0]?.id ?? OTHER)
  const [otherCurrency, setOtherCurrency] = useState<Currency>('ARS')
  const [amountText, setAmountText] = useState(accounts[0] ? formatAmount(accounts[0].balance) : '')
  const [feeText, setFeeText] = useState('')

  const account = accounts.find((a) => a.id === source)
  const currency = account?.currency ?? otherCurrency
  const amount = parseAmount(amountText)
  const parsedFee = feeText.trim() === '' ? '0.00' : parseAmount(feeText)
  const fee = parsedFee !== null && toCents(parsedFee) <= 10000n ? parsedFee : null

  function handleSourceChange(id: string) {
    setSource(id)
    const chosen = accounts.find((a) => a.id === id)
    setAmountText(chosen ? formatAmount(chosen.balance) : '')
  }

  return (
    <section className="card form">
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
      <AssetPicker key={assetType} type={assetType} value={asset} onChange={setAsset} />

      <label className="field">
        <span>Plata disponible</span>
        <select value={source} onChange={(e) => handleSourceChange(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({formatMoney(a.balance, a.currency)})
            </option>
          ))}
          <option value={OTHER}>Otro monto</option>
        </select>
      </label>

      {!account && (
        <div className="segmented" role="group" aria-label="Moneda del monto">
          <button type="button" aria-pressed={currency === 'ARS'} onClick={() => setOtherCurrency('ARS')}>
            Pesos
          </button>
          <button type="button" aria-pressed={currency === 'USD'} onClick={() => setOtherCurrency('USD')}>
            Dólares
          </button>
        </div>
      )}

      <label className="field">
        <span>Cuánto querés invertir ({currency})</span>
        <input
          className="amount-input"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
        />
        {account && amount !== null && isNegative(subtractAmounts(account.balance, amount)) && (
          <small>Es más de lo que hay en {account.name}.</small>
        )}
      </label>

      <label className="field">
        <span>
          Comisión e impuestos (%) <span className="optional">(opcional)</span>
        </span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="Ej.: 0,6"
          value={feeText}
          onChange={(e) => setFeeText(e.target.value)}
        />
      </label>

      {amountText.trim() !== '' && amount === null && (
        <p className="form-error">Escribí un monto válido. Ejemplo: 1.234,56</p>
      )}
      {fee === null && <p className="form-error">La comisión tiene que ser un porcentaje de 0 a 100, con hasta 2 decimales.</p>}

      {!asset && <small>Elegí un activo para ver cuánto podés comprar.</small>}
      {/* key: al cambiar de activo se descarta el precio anterior */}
      {asset && <Result key={asset.id} asset={asset} amount={amount} currency={currency} fee={fee} quotes={quotes} />}
    </section>
  )
}

type ResultProps = {
  asset: Asset
  amount: string | null // null si lo escrito no es válido
  currency: Currency
  fee: string | null
  quotes: FetchResult<DollarQuotes>
}

function Result({ asset, amount, currency, fee, quotes }: ResultProps) {
  const load = useCallback(() => getAssetPrice(asset.id), [asset.id])
  const { data: price, error, reload } = useFetch(load)

  if (error) {
    return (
      <>
        <p className="form-error" role="alert">{error}</p>
        <button type="button" className="button-secondary" onClick={reload}>
          Reintentar
        </button>
      </>
    )
  }
  if (price === null) return <small>Consultando el precio…</small>

  const source = priceSource(asset.type)
  return (
    <>
      {amount !== null && toCents(amount) > 0n && fee !== null && (
        <PurchaseSummary asset={asset} price={price} amount={amount} currency={currency} fee={fee} quotes={quotes} />
      )}
      {price.outdated && <p className="form-error">No se pudo actualizar el precio: es el último conocido.</p>}
      <small>
        {asset.symbol}: {formatPrice(price.price, price.currency)}
        {asset.type === 'bono' && ' cada 100 nominales'}, consultado el {formatDateTime(price.price_at)}. Es un valor de
        referencia: el de tu broker puede variar. Fuente:{' '}
        <a href={source.url} target="_blank" rel="noreferrer">
          {source.name}
        </a>
      </small>
    </>
  )
}

type SummaryProps = {
  asset: Asset
  price: AssetPrice
  amount: string
  currency: Currency // la del monto; puede no ser la del precio
  fee: string
  quotes: FetchResult<DollarQuotes>
}

function PurchaseSummary({ asset, price, amount, currency, fee, quotes }: SummaryProps) {
  const converts = currency !== price.currency
  const mep = quotes.data?.quotes.find((quote) => quote.type === 'mep')
  if (converts && !mep) {
    return quotes.data === null && !quotes.error ? (
      <small>Consultando el dólar…</small>
    ) : (
      <p className="form-error">No se puede calcular sin la cotización del dólar.</p>
    )
  }

  // Los dólares se venden (MEP compra) para pagar en pesos; con pesos se compran dólares (MEP venta)
  const rate = currency === 'USD' ? mep?.buy : mep?.sell
  const toPriceCurrency = (value: string) =>
    !converts || !rate ? value : currency === 'USD' ? toPesos(value, rate) : toDollars(value, rate)
  const toOwnCurrency = (value: string) =>
    !converts || !rate ? value : currency === 'USD' ? toDollars(value, rate) : toPesos(value, rate)

  const purchase = maxPurchase(toPriceCurrency(amount), price.price, fee, asset.type)
  const conversionNote = converts && rate && (
    <small>
      Al dólar MEP {currency === 'USD' ? 'compra' : 'venta'}: {formatMoney(rate, 'ARS')}.
      {quotes.data?.outdated && ' No se pudo actualizar: es el último valor conocido.'}
    </small>
  )

  if (toCents(purchase.total) === 0n) {
    return (
      <>
        <p className="form-error" aria-live="polite">
          {asset.type === 'cripto'
            ? 'Es muy poca plata para calcular una compra.'
            : `No te alcanza: ${asset.type === 'bono' ? 'un nominal' : 'una unidad'} cuesta ${formatMoney(purchase.unitCost, price.currency)}.`}
        </p>
        {conversionNote}
      </>
    )
  }

  // Al convertir ida y vuelta, el redondeo puede pasarse un centavo: nunca sobra menos que cero
  const left = subtractAmounts(amount, toOwnCurrency(purchase.total))
  return (
    <>
      <div className="operation-summary" aria-live="polite">
        <span>Podés comprar</span>
        <strong className="amount">
          {formatQuantity(purchase.quantity)} {asset.symbol}
        </strong>
      </div>
      <dl className="status-list conversion">
        <Row label="Costo" value={formatMoney(purchase.gross, price.currency)} />
        {toCents(purchase.fee) !== 0n && (
          <>
            <Row label="Comisión e impuestos" value={formatMoney(purchase.fee, price.currency)} />
            <Row label="Total" value={formatMoney(purchase.total, price.currency)} />
          </>
        )}
        {converts && <Row label="Usás" value={formatMoney(toOwnCurrency(purchase.total), currency)} />}
        <Row label="Te sobran" value={formatMoney(isNegative(left) ? '0.00' : left, currency)} />
      </dl>
      {conversionNote}
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="amount">{value}</dd>
    </div>
  )
}
