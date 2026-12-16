// Monto con signo: un selector "Tengo / Debo" y el número.
// El teclado numérico del iPhone no tiene signo menos, por eso el signo se elige aparte.

type Props = {
  legend: string
  hint: string
  owes: boolean
  amount: string
  onOwesChange: (owes: boolean) => void
  onAmountChange: (amount: string) => void
}

export function SignedAmountInput({ legend, hint, owes, amount, onOwesChange, onAmountChange }: Props) {
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="segmented">
        <button type="button" aria-pressed={!owes} onClick={() => onOwesChange(false)}>
          Tengo
        </button>
        <button type="button" aria-pressed={owes} onClick={() => onOwesChange(true)}>
          Debo
        </button>
      </div>
      {/* inputMode="decimal" abre el teclado numérico con coma */}
      <input
        inputMode="decimal"
        autoComplete="off"
        aria-label={`Monto: ${legend.toLowerCase()}`}
        placeholder="0,00"
        value={amount}
        onChange={(e) => onAmountChange(e.target.value)}
      />
      <small>{hint}</small>
    </fieldset>
  )
}
